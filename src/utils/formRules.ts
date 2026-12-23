import type { Rule } from 'antd/es/form';
import { paraNumeroBR, validarInteiroNoIntervalo } from './validation';

interface RegraNumeroOptions {
  /** Artigo para montar mensagens em pt-BR: "o" ou "a". */
  artigo?: 'o' | 'a';
  /** Quando verdadeiro, zero é aceito (apenas negativos são bloqueados). */
  permitirZero?: boolean;
  /** Exige número inteiro. */
  inteiro?: boolean;
}

export function regraNumero(rotulo: string, opcoes: RegraNumeroOptions = {}): Rule {
  const artigo = opcoes.artigo || 'o';
  const artigoCap = artigo === 'a' ? 'A' : 'O';
  const sufixo = artigo === 'a' ? 'a' : 'o';

  return {
    validator: (_, value) => {
      if (value === undefined || value === null || value === '') {
        return Promise.resolve();
      }
      const numero = paraNumeroBR(value);
      if (!Number.isFinite(numero)) {
        return Promise.reject(new Error(`Informe ${artigo} ${rotulo} válid${sufixo}.`));
      }
      if (opcoes.inteiro && !Number.isInteger(numero)) {
        return Promise.reject(new Error(`${artigoCap} ${rotulo} deve ser um número inteiro.`));
      }
      if (numero < 0) {
        return Promise.reject(new Error(`${artigoCap} ${rotulo} não pode ser negativo.`));
      }
      if (!opcoes.permitirZero && numero === 0) {
        return Promise.reject(new Error(`${artigoCap} ${rotulo} deve ser maior que zero.`));
      }
      return Promise.resolve();
    },
  };
}

export function regraInteiroNoIntervalo(
  rotulo: string,
  minimo: number,
  maximo: number
): Rule {
  return {
    validator: (_, value) => {
      if (value === undefined || value === null || value === '') {
        return Promise.resolve();
      }
      const erro = validarInteiroNoIntervalo(value, minimo, maximo, rotulo);
      return erro ? Promise.reject(new Error(erro)) : Promise.resolve();
    },
  };
}
