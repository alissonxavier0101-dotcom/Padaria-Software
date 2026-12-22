import { initializeApp, FirebaseApp } from 'firebase/app';
import {
  getAuth,
  Auth,
  User,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signInWithEmailAndPassword,
  signOut,
  getRedirectResult,
  sendPasswordResetEmail,
} from 'firebase/auth';
import {
  getFirestore,
  Firestore,
  collection,
  onSnapshot,
  doc,
  getDoc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  limit,
  serverTimestamp,
  Unsubscribe,
  DocumentData,
} from 'firebase/firestore';

// ---------------------------------------------------------------------------
// Configuração
// ---------------------------------------------------------------------------

const LEGACY_CONFIG_KEY = 'paniscustos_firebase_config';

// Banco nomeado criado pelo AI Studio para este projeto. O app legado usa
// "(default)", mas o projeto também possui este banco nomeado — detectamos
// automaticamente qual deles responde quando nada for configurado.
const AI_STUDIO_DATABASE_ID = 'ai-studio-3a0c838d-302f-48f2-8f24-858afcdc81e1';
const CANDIDATE_DATABASE_IDS = ['(default)', AI_STUDIO_DATABASE_ID];

const DEFAULT_FIREBASE_CONFIG = {
  apiKey: 'AIzaSyBCoNYJK6tz2T_NBUoLlK0wZ_1VXk5pk9M',
  authDomain: 'padaria-sistema-6a6b4.firebaseapp.com',
  projectId: 'padaria-sistema-6a6b4',
  storageBucket: 'padaria-sistema-6a6b4.firebasestorage.app',
  messagingSenderId: '533035979944',
  appId: '1:533035979944:web:6cf527cfc1a604dc559e9d',
  measurementId: 'G-8N97KKVB2X',
};

function readLegacyConfig(): Record<string, any> {
  try {
    if (typeof window === 'undefined') return {};
    const raw = window.localStorage.getItem(LEGACY_CONFIG_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    // Só aceita configuração do mesmo projeto para não conectar em outro banco.
    if (parsed.projectId && parsed.projectId !== DEFAULT_FIREBASE_CONFIG.projectId) {
      return {};
    }
    return parsed;
  } catch {
    return {};
  }
}

function resolveFirebaseConfig() {
  const env = import.meta.env as Record<string, string | undefined>;
  const legacy = readLegacyConfig();

  return {
    apiKey: env.VITE_FIREBASE_API_KEY || legacy.apiKey || DEFAULT_FIREBASE_CONFIG.apiKey,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || legacy.authDomain || DEFAULT_FIREBASE_CONFIG.authDomain,
    projectId: env.VITE_FIREBASE_PROJECT_ID || legacy.projectId || DEFAULT_FIREBASE_CONFIG.projectId,
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || legacy.storageBucket || DEFAULT_FIREBASE_CONFIG.storageBucket,
    messagingSenderId:
      env.VITE_FIREBASE_MESSAGING_SENDER_ID || legacy.messagingSenderId || DEFAULT_FIREBASE_CONFIG.messagingSenderId,
    appId: env.VITE_FIREBASE_APP_ID || legacy.appId || DEFAULT_FIREBASE_CONFIG.appId,
    measurementId:
      env.VITE_FIREBASE_MEASUREMENT_ID || legacy.measurementId || DEFAULT_FIREBASE_CONFIG.measurementId,
  };
}

export function getConfiguredDatabaseId(): string | null {
  const env = import.meta.env as Record<string, string | undefined>;
  if (env.VITE_FIREBASE_DATABASE_ID) return env.VITE_FIREBASE_DATABASE_ID;

  const legacy = readLegacyConfig();
  if (legacy.firestoreDatabaseId) return String(legacy.firestoreDatabaseId);

  return null;
}

// ---------------------------------------------------------------------------
// Inicialização (um único app/auth/firestore para todo o sistema)
// ---------------------------------------------------------------------------

let firebaseApp: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let dbIdInUse: string | null = null;

export function getFirebaseApp(): FirebaseApp {
  if (!firebaseApp) {
    firebaseApp = initializeApp(resolveFirebaseConfig());
  }
  return firebaseApp;
}

export function getAuthInstance(): Auth {
  if (!auth) {
    auth = getAuth(getFirebaseApp());
  }
  return auth;
}

function getFirestoreForDatabase(databaseId: string): Firestore {
  const app = getFirebaseApp();
  if (databaseId === '(default)') return getFirestore(app);
  return getFirestore(app, databaseId);
}

export function getFirestoreInstance(): Firestore {
  const databaseId = resolvedDatabaseId || getConfiguredDatabaseId() || '(default)';

  if (!db || dbIdInUse !== databaseId) {
    // Garante que o Auth está inicializado no MESMO app antes do Firestore.
    // Sem isso o SDK envia as requisições sem o ID token e as regras
    // (request.auth != null) negam a leitura.
    getAuthInstance();
    db = getFirestoreForDatabase(databaseId);
    dbIdInUse = databaseId;
  }

  return db;
}

// ---------------------------------------------------------------------------
// Detecção automática do banco (default vs. banco nomeado do AI Studio)
// ---------------------------------------------------------------------------

let resolvedDatabaseId: string | null = null;
let databasePromise: Promise<string> | null = null;

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timeout:${label}`)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

interface DatabaseProbe {
  id: string;
  ok: boolean;
  size: number;
  error?: string;
}

async function probeDatabase(databaseId: string, timeoutMs = 7000): Promise<DatabaseProbe> {
  try {
    const instance = getFirestoreForDatabase(databaseId);
    const snapshot = await withTimeout(
      getDocs(query(collection(instance, 'insumos'), limit(1))),
      timeoutMs,
      databaseId
    );
    return { id: databaseId, ok: true, size: snapshot.size };
  } catch (error: any) {
    return {
      id: databaseId,
      ok: false,
      size: 0,
      error: `${error?.code || ''} ${error?.message || String(error)}`.trim(),
    };
  }
}

/**
 * Descobre qual banco Firestore contém os dados e o memoriza.
 * Deve ser chamado depois do login (as regras exigem request.auth != null).
 */
export async function ensureFirestoreDatabase(): Promise<string> {
  if (resolvedDatabaseId) return resolvedDatabaseId;
  if (databasePromise) return databasePromise;

  databasePromise = (async () => {
    const configured = getConfiguredDatabaseId();
    if (configured) {
      resolvedDatabaseId = configured;
      console.log('[Firebase] Banco configurado:', configured);
      return configured;
    }

    // Garante token de autenticação nas requisições de diagnóstico.
    getAuthInstance();

    const probes: DatabaseProbe[] = [];
    for (const databaseId of CANDIDATE_DATABASE_IDS) {
      const result = await probeDatabase(databaseId);
      probes.push(result);
      console.log(
        `[Firebase] Diagnóstico banco "${result.id}":`,
        result.ok ? `OK (${result.size} insumo(s) na amostra)` : `FALHOU (${result.error})`
      );
    }

    const withData = probes.find((p) => p.ok && p.size > 0);
    const accessible = probes.find((p) => p.ok);
    resolvedDatabaseId = (withData || accessible || { id: '(default)' }).id;

    console.log('[Firebase] Banco selecionado:', resolvedDatabaseId);
    return resolvedDatabaseId;
  })();

  return databasePromise;
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

export const firebaseAuth = {
  async signInWithGoogle(forceRedirect = false): Promise<User | null> {
    const authInstance = getAuthInstance();
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    try {
      if (forceRedirect) {
        await signInWithRedirect(authInstance, provider);
        return null;
      }
      const result = await signInWithPopup(authInstance, provider);
      return result.user;
    } catch (error: any) {
      const popupFallbackCodes = [
        'auth/popup-blocked',
        'auth/operation-not-supported-in-this-environment',
        'auth/cancelled-popup-request',
      ];
      if (popupFallbackCodes.includes(error?.code) && !forceRedirect) {
        await signInWithRedirect(authInstance, provider);
        return null;
      }
      throw error;
    }
  },

  async signInWithEmail(email: string, password: string): Promise<User | null> {
    const authInstance = getAuthInstance();
    const identifier =
      email.trim().toLowerCase() === 'robakery' ? 'robakery@adm.com' : email.trim().toLowerCase();

    const result = await signInWithEmailAndPassword(authInstance, identifier, password);
    return result.user;
  },

  async signOut(): Promise<void> {
    await signOut(getAuthInstance());
  },

  onAuthStateChanged(callback: (user: User | null) => void): Unsubscribe {
    return onAuthStateChanged(getAuthInstance(), callback);
  },

  async handleRedirectResult(): Promise<User | null> {
    try {
      const result = await getRedirectResult(getAuthInstance());
      return result?.user || null;
    } catch (error) {
      console.error('Erro no redirect result:', error);
      return null;
    }
  },

  getCurrentUser(): User | null {
    return getAuthInstance().currentUser;
  },

  async sendPasswordResetEmail(email: string): Promise<void> {
    const authInstance = getAuthInstance();
    await sendPasswordResetEmail(authInstance, email);
  },
};

// ---------------------------------------------------------------------------
// Normalização dos documentos (Firestore em português <-> UI em inglês)
// ---------------------------------------------------------------------------

const UNITS = ['kg', 'g', 'L', 'ml', 'un'] as const;
type Unit = (typeof UNITS)[number];

const CATEGORIES = ['ingrediente', 'embalagem', 'outro'] as const;
type Category = (typeof CATEGORIES)[number];

function toNumber(value: unknown, fallback = 0): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function toText(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value);
}

function toDate(value: unknown): Date | undefined {
  if (!value) return undefined;
  const maybeTimestamp = value as { toDate?: () => Date };
  if (typeof maybeTimestamp.toDate === 'function') {
    try {
      return maybeTimestamp.toDate();
    } catch {
      return undefined;
    }
  }
  const parsed = new Date(value as string);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

function normalizeUnit(value: unknown): Unit {
  const raw = toText(value).trim();
  return (UNITS as readonly string[]).includes(raw) ? (raw as Unit) : 'kg';
}

function normalizeCategory(value: unknown): Category {
  const raw = toText(value).trim().toLowerCase();
  return (CATEGORIES as readonly string[]).includes(raw) ? (raw as Category) : 'ingrediente';
}

export interface InsumoRecord {
  id: string;
  name: string;
  category: Category;
  supplier: string;
  supplierId: string;
  unit: Unit;
  packageQty: number;
  stock: number;
  minStock: number;
  price: number;
  unitCost: number;
  brand: string;
  equivalentName: string;
  conversionBaseUnit?: 'g' | 'ml';
  conversionXicara?: number;
  conversionColherSopa?: number;
  conversionColherCha?: number;
  conversionUn?: number;
  createdAt?: Date;
  updatedAt?: Date;
  createdByName?: string;
  raw: DocumentData;
}

export function mapInsumoFromFirestore(id: string, data: DocumentData): InsumoRecord {
  const packageQty = toNumber(data.quantidade ?? data.packageQty, 1);
  const price = toNumber(data.preco ?? data.price, 0);
  const unitCost =
    data.custoUnitario !== undefined
      ? toNumber(data.custoUnitario, 0)
      : data.unitCost !== undefined
        ? toNumber(data.unitCost, 0)
        : packageQty > 0
          ? price / packageQty
          : 0;

  const conversoes = (data.conversoes || {}) as Record<string, unknown>;

  return {
    id,
    name: toText(data.nome ?? data.name),
    category: normalizeCategory(data.categoria ?? data.category),
    supplier: toText(data.fornecedor ?? data.supplier),
    supplierId: toText(data.fornecedorId ?? data.supplierId),
    unit: normalizeUnit(data.unidade ?? data.unit),
    packageQty: packageQty > 0 ? packageQty : 1,
    stock: Math.max(0, toNumber(data.estoqueAtual ?? data.stock, 0)),
    minStock: Math.max(0, toNumber(data.estoqueMinimo ?? data.minStock, 0)),
    price: Math.max(0, price),
    unitCost: Math.max(0, unitCost),
    brand: toText(data.marca ?? data.brand),
    equivalentName: toText(data.grupoComparacao ?? data.equivalentName),
    conversionBaseUnit:
      (conversoes.baseUnit as 'g' | 'ml' | undefined) ??
      (data.conversionBaseUnit as 'g' | 'ml' | undefined),
    conversionXicara: conversoes.xicara !== undefined ? toNumber(conversoes.xicara) : toNumber(data.conversionXicara, NaN) || undefined,
    conversionColherSopa:
      conversoes.colher_sopa !== undefined
        ? toNumber(conversoes.colher_sopa)
        : toNumber(data.conversionColherSopa, NaN) || undefined,
    conversionColherCha:
      conversoes.colher_cha !== undefined
        ? toNumber(conversoes.colher_cha)
        : toNumber(data.conversionColherCha, NaN) || undefined,
    conversionUn:
      conversoes.un !== undefined ? toNumber(conversoes.un) : toNumber(data.conversionUn, NaN) || undefined,
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
    createdByName: toText(data.createdByName ?? data.createdBy) || undefined,
    raw: data,
  };
}

export function buildInsumoPayload(input: Record<string, any>): Record<string, any> {
  const packageQtyRaw = toNumber(input.packageQty ?? input.quantidade, 1);
  const packageQty = packageQtyRaw > 0 ? packageQtyRaw : 1;
  const price = Math.max(0, toNumber(input.price ?? input.preco, 0));
  const unitCost =
    input.unitCost !== undefined
      ? Math.max(0, toNumber(input.unitCost, 0))
      : Math.max(0, price / packageQty);

  const payload: Record<string, any> = {
    nome: toText(input.name ?? input.nome).trim() || 'Sem nome',
    fornecedor: toText(input.supplier ?? input.fornecedor).trim() || 'Não informado',
    quantidade: packageQty,
    unidade: normalizeUnit(input.unit ?? input.unidade),
    preco: price,
    custoUnitario: unitCost,
    categoria: normalizeCategory(input.category ?? input.categoria),
    estoqueAtual: Math.max(0, toNumber(input.stock ?? input.estoqueAtual, 0)),
    estoqueMinimo: Math.max(0, toNumber(input.minStock ?? input.estoqueMinimo, 0)),
  };

  const supplierId = toText(input.supplierId ?? input.fornecedorId).trim();
  payload.fornecedorId = supplierId ? supplierId : null;

  const brand = toText(input.brand ?? input.marca).trim();
  if (brand) payload.marca = brand;

  const equivalentName = toText(input.equivalentName ?? input.grupoComparacao).trim();
  if (equivalentName) payload.grupoComparacao = equivalentName;

  const conversoes: Record<string, unknown> = {};
  if (input.conversionBaseUnit) conversoes.baseUnit = input.conversionBaseUnit;
  if (toNumber(input.conversionXicara, 0) > 0) conversoes.xicara = toNumber(input.conversionXicara);
  if (toNumber(input.conversionColherSopa, 0) > 0) conversoes.colher_sopa = toNumber(input.conversionColherSopa);
  if (toNumber(input.conversionColherCha, 0) > 0) conversoes.colher_cha = toNumber(input.conversionColherCha);
  if (toNumber(input.conversionUn, 0) > 0) conversoes.un = toNumber(input.conversionUn);
  if (Object.keys(conversoes).length > 0) payload.conversoes = conversoes;

  return payload;
}

export function mapFornecedorFromFirestore(id: string, data: DocumentData) {
  return {
    id,
    name: toText(data.nome ?? data.name),
    phone: toText(data.telefone ?? data.phone) || undefined,
    email: toText(data.email) || undefined,
    observation: toText(data.observacoes ?? data.observation) || undefined,
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
    raw: data,
  };
}

function buildFornecedorPayload(input: Record<string, any>): Record<string, any> {
  const payload: Record<string, any> = {
    nome: toText(input.name ?? input.nome).trim() || 'Sem nome',
  };

  const phone = toText(input.phone ?? input.telefone).trim();
  if (phone) payload.telefone = phone;

  const email = toText(input.email).trim();
  if (email) payload.email = email;

  const observation = toText(input.observation ?? input.observacoes).trim();
  if (observation) payload.observacoes = observation;

  return payload;
}

// ---------------------------------------------------------------------------
// Firestore (insumos / fornecedores)
// ---------------------------------------------------------------------------

function reportSnapshotError(label: string, error: any, onError?: (error: Error) => void) {
  console.error(`[Firebase] Erro no listener de ${label}:`, {
    code: error?.code,
    message: error?.message,
  });
  onError?.(error as Error);
}

export const firestore = {
  // Insumos
  subscribeInsumos(callback: (insumos: InsumoRecord[]) => void, onError?: (error: Error) => void): Unsubscribe {
    const instance = getFirestoreInstance();
    const insumosColl = collection(instance, 'insumos');

    console.log(`[Firebase] Listener de insumos iniciado (banco: ${dbIdInUse}).`);

    let receivedFirstSnapshot = false;
    const watchdog = setTimeout(() => {
      if (receivedFirstSnapshot) return;
      console.warn(
        '[Firebase] Nenhum snapshot de insumos após 12s. Testando leitura direta com getDocs...'
      );
      getDocs(query(insumosColl, limit(1)))
        .then((snapshot) => {
          console.log('[Firebase] getDocs insumos respondeu. Documentos na amostra:', snapshot.size);
        })
        .catch((error) => {
          console.error('[Firebase] getDocs insumos falhou:', {
            code: error?.code,
            message: error?.message,
          });
        });
    }, 12000);

    const unsubscribe = onSnapshot(
      insumosColl,
      (snapshot) => {
        receivedFirstSnapshot = true;
        clearTimeout(watchdog);

        const insumos = snapshot.docs.map((docSnap) =>
          mapInsumoFromFirestore(docSnap.id, docSnap.data())
        );

        insumos.sort((a, b) => {
          const dateA = a.createdAt ? a.createdAt.getTime() : 0;
          const dateB = b.createdAt ? b.createdAt.getTime() : 0;
          return dateB - dateA;
        });

        console.log('[Firebase] Insumos recebidos:', {
          total: insumos.length,
          doCache: snapshot.metadata.fromCache,
          primeiro: insumos[0]?.name,
        });

        callback(insumos);
      },
      (error) => {
        clearTimeout(watchdog);
        reportSnapshotError('insumos', error, onError);
      }
    );

    return () => {
      clearTimeout(watchdog);
      unsubscribe();
    };
  },

  async createInsumo(data: Record<string, any>): Promise<string> {
    const instance = getFirestoreInstance();
    const payload = buildInsumoPayload(data);
    const user = getAuthInstance().currentUser;
    const createdBy = user?.uid || 'anon';
    const createdByName = user?.displayName || user?.email?.split('@')[0] || 'Padeiro';

    const docRef = await addDoc(collection(instance, 'insumos'), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy,
      createdByName,
    });

    return docRef.id;
  },

  async updateInsumo(id: string, data: Partial<Record<string, any>>): Promise<void> {
    const instance = getFirestoreInstance();
    const docRef = doc(instance, 'insumos', id);

    // As regras exigem todos os campos obrigatórios também na atualização.
    const current = await getDoc(docRef);
    const currentData = current.exists() ? mapInsumoFromFirestore(current.id, current.data()) : null;
    const payload = buildInsumoPayload({ ...(currentData || {}), ...data });

    await updateDoc(docRef, { ...payload, updatedAt: serverTimestamp() });
  },

  async deleteInsumo(id: string): Promise<void> {
    const instance = getFirestoreInstance();
    await deleteDoc(doc(instance, 'insumos', id));
  },

  // Fornecedores
  subscribeFornecedores(
    callback: (fornecedores: any[]) => void,
    onError?: (error: Error) => void
  ): Unsubscribe {
    const instance = getFirestoreInstance();
    const fornecedoresColl = collection(instance, 'fornecedores');

    console.log(`[Firebase] Listener de fornecedores iniciado (banco: ${dbIdInUse}).`);

    let receivedFirstSnapshot = false;
    const watchdog = setTimeout(() => {
      if (receivedFirstSnapshot) return;
      console.warn(
        '[Firebase] Nenhum snapshot de fornecedores após 12s. Testando leitura direta com getDocs...'
      );
      getDocs(query(fornecedoresColl, limit(1)))
        .then((snapshot) => {
          console.log('[Firebase] getDocs fornecedores respondeu. Documentos na amostra:', snapshot.size);
        })
        .catch((error) => {
          console.error('[Firebase] getDocs fornecedores falhou:', {
            code: error?.code,
            message: error?.message,
          });
        });
    }, 12000);

    const unsubscribe = onSnapshot(
      fornecedoresColl,
      (snapshot) => {
        receivedFirstSnapshot = true;
        clearTimeout(watchdog);

        const fornecedores = snapshot.docs.map((docSnap) =>
          mapFornecedorFromFirestore(docSnap.id, docSnap.data())
        );

        fornecedores.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

        console.log('[Firebase] Fornecedores recebidos:', {
          total: fornecedores.length,
          doCache: snapshot.metadata.fromCache,
        });

        callback(fornecedores);
      },
      (error) => {
        clearTimeout(watchdog);
        reportSnapshotError('fornecedores', error, onError);
      }
    );

    return () => {
      clearTimeout(watchdog);
      unsubscribe();
    };
  },

  async createFornecedor(data: Record<string, any>): Promise<string> {
    const instance = getFirestoreInstance();
    const user = getAuthInstance().currentUser;
    const createdBy = user?.uid || 'anon';
    const createdByName = user?.displayName || user?.email?.split('@')[0] || 'Padeiro';

    const docRef = await addDoc(collection(instance, 'fornecedores'), {
      ...buildFornecedorPayload(data),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy,
      createdByName,
    });
    return docRef.id;
  },

  async updateFornecedor(id: string, data: Partial<Record<string, any>>): Promise<void> {
    const instance = getFirestoreInstance();
    const docRef = doc(instance, 'fornecedores', id);

    const current = await getDoc(docRef);
    const currentData = current.exists() ? mapFornecedorFromFirestore(current.id, current.data()) : null;
    const payload = buildFornecedorPayload({ ...(currentData || {}), ...data });

    await updateDoc(docRef, { ...payload, updatedAt: serverTimestamp() });
  },

  async deleteFornecedor(id: string): Promise<void> {
    const instance = getFirestoreInstance();
    await deleteDoc(doc(instance, 'fornecedores', id));
  },
};

export default firebaseAuth;
