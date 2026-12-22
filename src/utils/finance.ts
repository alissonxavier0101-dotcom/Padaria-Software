import type { ReceitaRecord, VendaRecord, MovimentacaoFinanceiraRecord, DespesaFixaRecord } from '../services/firestoreModules';
import { obterCustosInsumosProduto } from './adapters';
import { round2 } from './format';

export interface FluxoItem {
  id: string;
  origem: 'venda' | 'manual';
  tipo: 'entrada' | 'saida';
  categoria: string;
  descricao: string;
  valor: number;
  data: string;
}

export interface RankingItem {
  nome: string;
  valor: number;
}

export function vendaEstaPaga(venda: Pick<VendaRecord, 'status'>): boolean {
  return (venda.status || 'pago') === 'pago';
}

export function despesasFixasAtivasNoMes(
  despesas: DespesaFixaRecord[],
  mes: string,
  mesAtual: string
): DespesaFixaRecord[] {
  return despesas.filter((despesa) => {
    const criadoEm = despesa.createdAt;
    if (!criadoEm || Number.isNaN(criadoEm.getTime())) {
      return mes >= mesAtual;
    }
    const mesInicial = `${criadoEm.getFullYear()}-${String(criadoEm.getMonth() + 1).padStart(2, '0')}`;
    return mes >= mesInicial;
  });
}

export function calcularResumoFinanceiro(params: {
  mes: string;
  mesAtual: string;
  vendas: VendaRecord[];
  movimentacoes: MovimentacaoFinanceiraRecord[];
  receitas: ReceitaRecord[];
  despesasFixas: DespesaFixaRecord[];
}) {
  const { mes, mesAtual, vendas, movimentacoes, receitas, despesasFixas } = params;

  const vendasDoMes = vendas.filter(
    (venda) => venda.status !== 'cancelado' && String(venda.data || '').startsWith(mes)
  );
  const vendasPagas = vendasDoMes.filter(vendaEstaPaga);
  const movimentacoesDoMes = movimentacoes.filter((mov) => String(mov.data || '').startsWith(mes));

  const fluxo: FluxoItem[] = [
    ...movimentacoesDoMes.map((mov) => ({
      id: mov.id,
      origem: 'manual' as const,
      tipo: mov.tipo,
      categoria: mov.categoria,
      descricao: mov.descricao,
      valor: Number(mov.valor) || 0,
      data: mov.data,
    })),
    ...vendasPagas.map((venda) => ({
      id: `venda-${venda.id}`,
      origem: 'venda' as const,
      tipo: 'entrada' as const,
      categoria: 'venda',
      descricao: `Venda: ${venda.produtoNome || 'Produto'}`,
      valor: Number(venda.valorTotal) || 0,
      data: venda.data,
    })),
  ].sort((a, b) => String(b.data || '').localeCompare(String(a.data || '')));

  const despesasFixasMes = despesasFixasAtivasNoMes(despesasFixas, mes, mesAtual);
  const fixasMensais = round2(despesasFixasMes.reduce((soma, d) => soma + Number(d.valorMensal || 0), 0));
  const receitaTotal = round2(vendasPagas.reduce((soma, v) => soma + Number(v.valorTotal || 0), 0));

  const custoUnitarioVenda = (venda: VendaRecord) => {
    const receita = receitas.find((r) => r.id === venda.produtoId);
    return Number(venda.custoUnitario ?? receita?.custoUnitario ?? 0);
  };

  const custoProdutos = round2(
    vendasPagas.reduce((soma, v) => soma + Math.max(custoUnitarioVenda(v), 0) * Number(v.quantidade || 0), 0)
  );
  const despesasOperacionais = round2(
    fluxo
      .filter(
        (mov) =>
          mov.tipo === 'saida' &&
          mov.categoria !== 'despesa_fixa' &&
          mov.categoria !== 'retirada'
      )
      .reduce((soma, mov) => soma + Number(mov.valor || 0), 0)
  );
  const entradasFluxo = round2(
    fluxo.filter((mov) => mov.tipo === 'entrada').reduce((soma, mov) => soma + Number(mov.valor || 0), 0)
  );
  const saidasFluxo = round2(
    fluxo.filter((mov) => mov.tipo === 'saida').reduce((soma, mov) => soma + Number(mov.valor || 0), 0)
  );
  const lucro = round2(receitaTotal - custoProdutos - despesasOperacionais - fixasMensais);

  const margemReceitasCadastradas = receitas.reduce(
    (total, receita) => {
      const preco = Number(receita.precoVendaPraticado || receita.precoVendaSugerido || 0);
      if (preco <= 0) return total;
      return {
        receita: total.receita + preco,
        contribuicao: total.contribuicao + preco - Math.max(Number(receita.custoUnitario || 0), 0),
      };
    },
    { receita: 0, contribuicao: 0 }
  );

  const margemContribuicao =
    receitaTotal > 0
      ? Math.max((receitaTotal - custoProdutos) / receitaTotal, 0)
      : margemReceitasCadastradas.receita > 0
        ? Math.max(margemReceitasCadastradas.contribuicao / margemReceitasCadastradas.receita, 0)
        : 0;
  const pontoEquilibrio = margemContribuicao > 0 ? round2(fixasMensais / margemContribuicao) : null;

  // Rankings
  const rentabilidade = new Map<string, RankingItem>();
  const volume = new Map<string, RankingItem>();
  const custosInsumos = new Map<string, number>();

  vendasPagas.forEach((venda) => {
    const quantidade = Number(venda.quantidade || 0);
    const receita = receitas.find((item) => item.id === venda.produtoId);
    const custoUnit = custoUnitarioVenda(venda);
    const valorVenda = Number(venda.valorTotal || 0);
    const lucroProduto = valorVenda - custoUnit * quantidade;
    const atual = rentabilidade.get(venda.produtoId) || { nome: venda.produtoNome || 'Produto', valor: 0 };
    atual.valor += lucroProduto;
    rentabilidade.set(venda.produtoId, atual);

    const insumosVenda =
      Array.isArray(venda.custosInsumos) && venda.custosInsumos.length > 0
        ? venda.custosInsumos
        : obterCustosInsumosProduto(receita);
    insumosVenda.forEach((insumo) => {
      const nome = String(insumo.nome || 'Insumo');
      custosInsumos.set(nome, (custosInsumos.get(nome) || 0) + Number(insumo.custoUnitario || 0) * quantidade);
    });
  });

  vendasDoMes.forEach((venda) => {
    const quantidade = Number(venda.quantidade || 0);
    const atual = volume.get(venda.produtoId) || { nome: venda.produtoNome || 'Produto', valor: 0 };
    atual.valor += quantidade;
    volume.set(venda.produtoId, atual);
  });

  const topLucrativos = [...rentabilidade.values()]
    .sort((a, b) => b.valor - a.valor)
    .slice(0, 5);
  const topVendidos = [...volume.values()]
    .sort((a, b) => b.valor - a.valor)
    .slice(0, 5);
  const topInsumos = [...custosInsumos.entries()]
    .map(([nome, valor]) => ({ nome, valor: round2(valor) }))
    .sort((a, b) => b.valor - a.valor)
    .slice(0, 5);

  return {
    vendasDoMes,
    vendasPagas,
    fluxo,
    despesasFixasMes,
    receitaTotal,
    custoProdutos,
    despesasOperacionais,
    fixasMensais,
    lucro,
    entradasFluxo,
    saidasFluxo,
    saldoFluxo: round2(entradasFluxo - saidasFluxo),
    margemContribuicao,
    pontoEquilibrio,
    topLucrativos,
    topVendidos,
    topInsumos,
  };
}
