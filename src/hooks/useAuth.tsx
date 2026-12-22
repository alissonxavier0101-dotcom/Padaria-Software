import { useState, useEffect, useCallback, createContext, useContext, ReactNode } from 'react';
import { firebaseAuth, ensureFirestoreDatabase } from '../services/firebase';

export interface User {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  loginWithGoogle: (forceRedirect?: boolean) => Promise<void>;
  loginWithEmail: (identifier: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  sendPasswordResetEmail: (email: string) => Promise<void>;
  isTestMode: boolean;
  setTestMode: (test: boolean) => void;
}

// Trata erros de login Google
function handleGoogleAuthError(error: any) {
  const errCode = error?.code || '';
  const errMsg = error?.message || '';

  if (errCode === 'auth/unauthorized-domain' || errMsg.includes('unauthorized-domain')) {
    throw new Error(
      'Este domínio precisa ser autorizado no Firebase Console > Authentication > Settings > Authorized domains.'
    );
  } else if (errCode === 'auth/popup-closed-by-user') {
    throw new Error('A janela de login foi fechada antes de concluir.');
  } else if (errCode === 'auth/operation-not-allowed') {
    throw new Error(
      'O login Google está desativado. Ative o provedor Google no Firebase Console > Authentication > Sign-in method.'
    );
  } else if (errCode === 'auth/popup-blocked') {
    throw new Error(
      'O navegador bloqueou a janela de login. Permita pop-ups ou use "Continuar com Google".'
    );
  } else if (errCode === 'auth/network-request-failed') {
    throw new Error('Falha de rede ao conectar ao Google. Verifique sua conexão.');
  } else if (errCode === 'auth/account-exists-with-different-credential') {
    throw new Error('Este e-mail já está cadastrado com outro método. Entre pelo método original.');
  } else {
    throw new Error(
      `Não foi possível entrar com Google${errCode ? ` (${errCode})` : ''}: ${errMsg || 'tente novamente.'}`
    );
  }
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isTestMode, setIsTestMode] = useState(false);

  // Inicializar listener de auth (SDK modular — o mesmo usado pelo Firestore)
  useEffect(() => {
    let mounted = true;
    let unsubscribe: (() => void) | null = null;

    // Conclui um eventual login por redirect.
    firebaseAuth.handleRedirectResult().catch(() => {});

    try {
      unsubscribe = firebaseAuth.onAuthStateChanged(async (fbUser) => {
        if (!mounted) return;

        try {
          if (!fbUser) {
            setUser(null);
            setLoading(false);
            return;
          }

          // Verificar se é provedor suportado
          const supportedProvider = fbUser.providerData.some(
            (p) => p.providerId === 'google.com' || p.providerId === 'password'
          );

          if (!supportedProvider) {
            await firebaseAuth.signOut();
            if (mounted) {
              setUser(null);
              setLoading(false);
            }
            return;
          }

          const currentUser = fbUser;

          // Descobre qual banco Firestore responde antes de liberar a UI.
          await ensureFirestoreDatabase();
          if (!mounted) return;

          setUser({
            uid: currentUser.uid,
            displayName: currentUser.displayName || currentUser.email?.split('@')[0] || 'Padeiro(a)',
            email: currentUser.email || '',
            photoURL: currentUser.photoURL || null,
          });
        } catch (error) {
          console.error('Erro ao preparar sessão do usuário:', error);
          if (mounted && fbUser) {
            setUser({
              uid: fbUser.uid,
              displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Padeiro(a)',
              email: fbUser.email || '',
              photoURL: fbUser.photoURL || null,
            });
          }
        } finally {
          if (mounted) setLoading(false);
        }
      });
    } catch (error) {
      console.error('Erro ao inicializar auth:', error);
      setLoading(false);
    }

    return () => {
      mounted = false;
      if (unsubscribe) unsubscribe();
    };
  }, []);

  // Login com Google
  const loginWithGoogle = useCallback(async (forceRedirect = false) => {
    try {
      await firebaseAuth.signInWithGoogle(forceRedirect);
    } catch (error: any) {
      handleGoogleAuthError(error);
    }
  }, []);

  // Login com email/senha
  const loginWithEmail = useCallback(async (identifier: string, password: string) => {
    try {
      const result = await firebaseAuth.signInWithEmail(identifier, password);
      console.log('Login email bem-sucedido:', result?.email);
    } catch (error: any) {
      console.error('Erro no login com email:', error);

      if (
        error?.code === 'auth/invalid-credential' ||
        error?.code === 'auth/user-not-found' ||
        error?.code === 'auth/wrong-password'
      ) {
        throw new Error('Usuário/e-mail ou senha inválidos.');
      } else if (error?.code === 'auth/operation-not-allowed') {
        throw new Error(
          'Ative o provedor E-mail/senha no Firebase Console > Authentication > Sign-in method.'
        );
      } else if (error?.code === 'auth/invalid-email') {
        throw new Error('Informe um usuário ou e-mail válido.');
      } else if (error?.code === 'auth/network-request-failed') {
        throw new Error('Falha de rede ao conectar. Verifique sua conexão e tente novamente.');
      } else {
        throw new Error(
          `Não foi possível entrar${error?.code ? ` (${error.code})` : ''}. Tente novamente.`
        );
      }
    }
  }, []);

  // Logout
  const logout = useCallback(async () => {
    try {
      await firebaseAuth.signOut();
    } catch (e) {
      console.error('Erro ao sair:', e);
    }
    setUser(null);
  }, []);

  // Password reset
  const sendPasswordResetEmail = useCallback(async (email: string) => {
    await firebaseAuth.sendPasswordResetEmail(email);
  }, []);

  // Toggle modo teste
  const setTestMode = useCallback((test: boolean) => {
    setIsTestMode(test);
    localStorage.setItem('padaria_test_mode', JSON.stringify(test));
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        loginWithGoogle,
        loginWithEmail,
        logout,
        sendPasswordResetEmail,
        isTestMode,
        setTestMode,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth deve ser usado dentro de AuthProvider');
  }
  return context;
}
