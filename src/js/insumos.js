import { cachedInsumos, cachedReceitas, cachedFornecedores, editingInsumoId, stockFormUnit, isTestStockMode, firestoreDb, currentUser, activeGroupFilter, pendingDeleteId, LOCAL_DEMO_ITEMS_KEY, TEST_ITEMS_KEY, DEMO_SEED_INSUMOS, insumosExpandidos, setActiveGroupFilter, setCachedInsumos, setEditingInsumoId, setPendingDeleteId, setStockFormUnit } from './state.js';
import { dom } from './dom.js';
import {
  showToast, calcularCustoUnitario, escapeHtml, formatarMoeda, correspondeBusca, formatarCustoComUnidade, calcularEquivalenciaReceita, preencherConversoesDoFormulario, calcularCustoItemReceita, calcularTotaisReceita, obterCustosIndiretosDaReceita, calcularLucroEPrecificacao, obterConversoesDoFormulario, exibirErrosFormulario, limparErrosFormulario, iniciarEnvio
} from './helpers.js';
import { aplicarMascaraMoeda, lerValorMoeda, aplicarBuscaSelect, configurarMemoriaCampos } from './formHelpers.js';
import { validarInsumo, possuiErros } from '../utils/validation.ts';
import { initFirebase, salvarDadosReceitasLocais, salvarDadosInsumosLocais, abrirModalRegrasFirestore } from './firebaseAuth.js';
import { collection, onSnapshot, doc, addDoc, deleteDoc, updateDoc, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import { convertStockQuantity, isBelowMinimum } from '../utils/inventory.ts';
import { atualizarSelectFornecedores, obterFornecedorDoInsumo, renderizarFornecedores } from './firestoreData.js';
import { normalizeComparisonName } from '../utils/supplierComparison.ts';
import { renderizarReceitas, obterCustoPorUnidadeReceita, normalizarUnidadeRendimento, atualizarSelectsInsumosParaReceitas } from './receitas.js';

export function obterEstoqueAtual(insumo) {
        return Number.isFinite(insumo?.estoqueAtual)
          ? Number(insumo.estoqueAtual)
          : Number(insumo?.quantidade) || 0;
      }

export function formatarQuantidadeEstoque(quantidade) {
        return Number(quantidade).toLocaleString('pt-BR', { maximumFractionDigits: 3 });
      }

export function atualizarRotulosUnidadeEstoque() {
        const unidade = dom.selectUnidade.value || 'kg';
        dom.estoqueUnitCurrent.textContent = unidade;
        dom.estoqueUnitMinimum.textContent = unidade;
      }

export function handleStockUnitChange() {
        const nextUnit = dom.selectUnidade.value || 'kg';
        if (editingInsumoId && stockFormUnit !== nextUnit) {
          const item = cachedInsumos.find(insumo => insumo.id === editingInsumoId);
          try {
            const conversions = item?.conversoes;
            const convert = value => {
              const quantity = parseFloat(value);
              return Number.isFinite(quantity)
                ? convertStockQuantity(quantity, stockFormUnit, nextUnit, conversions)
                : value;
            };
            dom.inputQuantidade.value = convert(dom.inputQuantidade.value);
            dom.inputEstoqueAtual.value = convert(dom.inputEstoqueAtual.value);
            dom.inputEstoqueMinimo.value = convert(dom.inputEstoqueMinimo.value);
          } catch (error) {
            dom.selectUnidade.value = stockFormUnit;
            showToast(error.message || 'Não foi possível converter as quantidades para esta unidade.');
            return;
          }
        }
        setStockFormUnit(nextUnit);
        atualizarRotulosUnidadeEstoque();
        atualizarPreviewCalculo();
      }

export function atualizarPreviewCalculo() {
        const preco = lerValorMoeda(dom.inputPreco);
        const qtd = parseFloat(dom.inputQuantidade.value) || 0;
        const unidade = dom.selectUnidade.value || 'kg';

        if (preco > 0 && qtd > 0) {
          const custo = calcularCustoUnitario(preco, qtd);
          dom.previewUnitCost.textContent = formatarCustoComUnidade(custo, unidade);
          dom.previewRecipeCost.textContent = calcularEquivalenciaReceita(custo, unidade);
        } else {
          dom.previewUnitCost.textContent = `R$ 0,00 / ${unidade}`;
          dom.previewRecipeCost.textContent = 'Preencha quantidade e preço acima para ver o custo';
        }
      }

export function prepararNovoInsumo() {
        setEditingInsumoId(null);
        dom.formInsumo.reset();
        dom.selectCategoriaInsumo.value = 'ingrediente';
        dom.selectUnidade.value = 'kg';
        dom.inputGrupoComparacao.dataset.touched = 'false';
        setStockFormUnit('kg');
        dom.inputEstoqueAtual.value = '';
        dom.inputEstoqueMinimo.value = '0';
        atualizarRotulosUnidadeEstoque();
        preencherConversoesDoFormulario(null);
        dom.formInsumoTitle.innerHTML = `
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: middle; margin-right: 8px;"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>
                Novo Insumo ou Embalagem
              `;
        dom.btnSubmitInsumo.innerHTML = '<span>Salvar no Firestore</span>';
        dom.btnCancelEditInsumo.classList.add('hidden');
        atualizarPreviewCalculo();
      }

export function cancelarEdicaoInsumo() {
        prepararNovoInsumo();
      }

export function abrirEdicaoInsumo(id) {
        const insumo = cachedInsumos.find(item => item.id === id);
        if (!insumo) return;

        setEditingInsumoId(id);
        atualizarSelectFornecedores();
        dom.selectCategoriaInsumo.value = insumo.categoria || 'ingrediente';
        dom.inputNome.value = insumo.nome || '';
        dom.inputGrupoComparacao.value = insumo.grupoComparacao || insumo.nome || '';
        dom.inputGrupoComparacao.dataset.touched = 'true';
        dom.inputMarcaInsumo.value = insumo.marca || '';
        const supplier = obterFornecedorDoInsumo(insumo);
        const supplierOption = Array.from(dom.inputFornecedor.options).find(option =>
          option.getAttribute('data-supplier-id') === (supplier?.id || '') ||
          normalizeComparisonName(option.getAttribute('data-name') || '') === normalizeComparisonName(insumo.fornecedor || '')
        );
        dom.inputFornecedor.value = supplierOption?.value || '';
        dom.inputQuantidade.value = insumo.quantidade ?? '';
        dom.selectUnidade.value = insumo.unidade || 'kg';
        setStockFormUnit(dom.selectUnidade.value);
        dom.inputEstoqueAtual.value = obterEstoqueAtual(insumo);
        dom.inputEstoqueMinimo.value = insumo.estoqueMinimo ?? 0;
        atualizarRotulosUnidadeEstoque();
        preencherConversoesDoFormulario(insumo.conversoes);
        dom.inputPreco.valorNumerico = insumo.preco ?? 0;
        dom.formInsumoTitle.innerHTML = `
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: middle; margin-right: 8px;"><path d="M12 20h9"></path><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"></path></svg>
                Editar Insumo ou Material
              `;
        dom.btnSubmitInsumo.innerHTML = '<span>Salvar alterações</span>';
        dom.btnCancelEditInsumo.classList.remove('hidden');
        dom.formInsumo.classList.remove('hidden');
        dom.toggleFormText.textContent = 'Recolher Formulário';
        dom.toggleFormIcon.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"></polyline></svg>';
        dom.btnToggleForm.setAttribute('aria-expanded', 'true');
        atualizarPreviewCalculo();
        dom.formInsumo.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }

export async function atualizarReceitasDoInsumo(insumo) {
        let falhas = 0;

        for (const receita of cachedReceitas) {
          if (!(receita.itens || []).some(item => item.insumoId === insumo.id)) continue;

          const itens = receita.itens.map(item => {
            if (item.insumoId !== insumo.id) return item;
            return {
              ...item,
              insumoNome: insumo.nome,
              categoria: insumo.categoria || 'ingrediente',
              custoUnitarioBase: insumo.custoUnitario,
              unidadeBase: insumo.unidade,
              conversoes: insumo.conversoes || null,
              custoItem: calcularCustoItemReceita(
                insumo.custoUnitario,
                insumo.unidade,
                item.quantidadeUsada,
                item.unidadeUsada,
                insumo.conversoes
              )
            };
          });
          const totais = calcularTotaisReceita(itens, receita.rendimento, obterCustosIndiretosDaReceita(receita));
          const lucro = calcularLucroEPrecificacao(
            totais.custoUnitario,
            receita.margemLucroDesejada,
            receita.precoVendaPraticado
          );
          const atualizacoes = {
            itens,
            ...totais,
            precoVendaSugerido: lucro.precoSugerido,
            lucroPorUnidade: lucro.lucroPorUnidade,
            updatedAt: isTestStockMode ? new Date().toISOString() : serverTimestamp()
          };

          try {
            if (firestoreDb && !isTestStockMode && !receita.id.startsWith('local-') && !receita.id.startsWith('demo-')) {
              await updateDoc(doc(firestoreDb, 'receitas', receita.id), atualizacoes);
            }
            Object.assign(receita, atualizacoes);
            if (isTestStockMode) salvarDadosReceitasLocais();
            falhas += await atualizarReceitasDependentes(receita.id);
          } catch (err) {
            falhas++;
            console.error(`Erro ao recalcular a receita ${receita.id}:`, err);
          }
        }

        renderizarReceitas();
        return falhas;
      }

export async function atualizarReceitasDependentes(receitaBaseId, visitadas = new Set()) {
        if (visitadas.has(receitaBaseId)) return 0;
        visitadas.add(receitaBaseId);
        const receitaBase = cachedReceitas.find(receita => receita.id === receitaBaseId);
        if (!receitaBase) return 0;

        let falhas = 0;
        const custoBase = obterCustoPorUnidadeReceita(receitaBase);
        const unidadeBase = normalizarUnidadeRendimento(receitaBase.rendimentoUnidade);

        for (const receita of cachedReceitas) {
          if (!(receita.itens || []).some(item => item.receitaId === receitaBaseId)) continue;
          const itens = receita.itens.map(item => item.receitaId === receitaBaseId
            ? {
                ...item,
                insumoNome: receitaBase.nome,
                custoUnitarioBase: custoBase,
                unidadeBase,
                custoItem: calcularCustoItemReceita(
                  custoBase,
                  unidadeBase,
                  item.quantidadeUsada,
                  item.unidadeUsada,
                  item.conversoes
                )
              }
            : item
          );
          const totais = calcularTotaisReceita(itens, receita.rendimento, obterCustosIndiretosDaReceita(receita));
          const lucro = calcularLucroEPrecificacao(
            totais.custoUnitario,
            receita.margemLucroDesejada,
            receita.precoVendaPraticado
          );
          const atualizacoes = {
            itens,
            ...totais,
            precoVendaSugerido: lucro.precoSugerido,
            lucroPorUnidade: lucro.lucroPorUnidade,
            updatedAt: isTestStockMode ? new Date().toISOString() : serverTimestamp()
          };

          try {
            if (firestoreDb && !isTestStockMode && !receita.id.startsWith('local-') && !receita.id.startsWith('demo-')) {
              await updateDoc(doc(firestoreDb, 'receitas', receita.id), atualizacoes);
            }
            Object.assign(receita, atualizacoes);
            if (isTestStockMode) salvarDadosReceitasLocais();
            falhas += await atualizarReceitasDependentes(receita.id, visitadas);
          } catch (err) {
            falhas++;
            console.error(`Erro ao atualizar dependência da receita ${receita.id}:`, err);
          }
        }

        return falhas;
      }

export async function handleFormSubmit(e) {
        e.preventDefault();
        limparErrosFormulario(dom.formInsumo);

        const categoria = dom.selectCategoriaInsumo.value || 'ingrediente';
        const nome = dom.inputNome.value.trim();
        const fornecedorSelecionado = dom.inputFornecedor.selectedOptions[0];
        const fornecedor = fornecedorSelecionado?.getAttribute('data-name') || '';
        const fornecedorId = fornecedorSelecionado?.getAttribute('data-supplier-id') || '';
        const grupoComparacao = dom.inputGrupoComparacao.value.trim();
        const marca = dom.inputMarcaInsumo.value.trim();
        const unidade = dom.selectUnidade.value;
        const conversoes = obterConversoesDoFormulario();

        const erros = validarInsumo({
          nome: dom.inputNome.value,
          fornecedor,
          grupoComparacao: dom.inputGrupoComparacao.value,
          marca: dom.inputMarcaInsumo.value,
          quantidade: dom.inputQuantidade.value,
          unidade: dom.selectUnidade.value,
          preco: lerValorMoeda(dom.inputPreco),
          estoqueAtual: dom.inputEstoqueAtual.value,
          estoqueMinimo: dom.inputEstoqueMinimo.value
        });
        if (possuiErros(erros)) {
          exibirErrosFormulario(dom.formInsumo, erros, {
            nome: dom.inputNome,
            fornecedor: dom.inputFornecedor,
            grupoComparacao: dom.inputGrupoComparacao,
            marca: dom.inputMarcaInsumo,
            quantidade: dom.inputQuantidade,
            unidade: dom.selectUnidade,
            preco: dom.inputPreco,
            estoqueAtual: dom.inputEstoqueAtual,
            estoqueMinimo: dom.inputEstoqueMinimo
          });
          return;
        }

        const quantidade = parseFloat(dom.inputQuantidade.value);
        const preco = lerValorMoeda(dom.inputPreco);
        const estoqueAtual = parseFloat(dom.inputEstoqueAtual.value);
        const estoqueMinimo = parseFloat(dom.inputEstoqueMinimo.value);
        const custoUnitario = calcularCustoUnitario(preco, quantidade);
        const liberar = iniciarEnvio(dom.formInsumo);
        if (!liberar) return;

        const novoInsumo = {
          nome,
          fornecedor,
          fornecedorId: fornecedorId || null,
          grupoComparacao,
          ...(marca ? { marca } : {}),
          quantidade,
          unidade,
          preco,
          custoUnitario,
          categoria,
          estoqueAtual,
          estoqueMinimo,
          ...(conversoes ? { conversoes } : {})
        };
        const insumoExistente = editingInsumoId
          ? cachedInsumos.find(item => item.id === editingInsumoId)
          : null;

        try {
          dom.btnSubmitInsumo.disabled = true;
          dom.btnSubmitInsumo.innerHTML = '<span class="loading-spinner"></span> Salvando...';

          if (!firestoreDb && !isTestStockMode) {
            initFirebase();
          }

          if (editingInsumoId) {
            const atualizacoes = { ...novoInsumo, updatedAt: serverTimestamp() };
            if (firestoreDb && !isTestStockMode && !editingInsumoId.startsWith('local-') && !editingInsumoId.startsWith('demo-')) {
              await updateDoc(doc(firestoreDb, 'insumos', editingInsumoId), atualizacoes);
            }
            const insumoAtualizado = { ...insumoExistente, ...novoInsumo, id: editingInsumoId };
            const index = cachedInsumos.findIndex(item => item.id === editingInsumoId);
            if (index >= 0) cachedInsumos[index] = insumoAtualizado;
            if (!firestoreDb || isTestStockMode || editingInsumoId.startsWith('local-') || editingInsumoId.startsWith('demo-')) {
              salvarDadosInsumosLocais();
            }
            renderizarInsumos();
            renderizarFornecedores();
            atualizarSelectsInsumosParaReceitas();
            const falhas = await atualizarReceitasDoInsumo(insumoAtualizado);
            showToast(falhas
              ? `Insumo atualizado; não foi possível recalcular ${falhas} receita(s).`
              : `"${nome}" atualizado com sucesso!`);
          } else {
            const novoInsumoComMetadados = {
              ...novoInsumo,
              createdBy: currentUser?.uid || 'anon',
              createdByName: currentUser?.displayName || 'Padeiro',
              createdAt: serverTimestamp()
            };
            if (firestoreDb && !isTestStockMode) {
              await addDoc(collection(firestoreDb, 'insumos'), novoInsumoComMetadados);
              showToast(`"${nome}" gravado no Firestore com sucesso!`);
            } else {
              cachedInsumos.unshift({
                id: `${isTestStockMode ? 'demo-test-' : 'local-'}${Date.now()}`,
                ...novoInsumoComMetadados,
                createdAt: new Date().toISOString()
              });
              salvarDadosInsumosLocais();
              renderizarInsumos();
              renderizarFornecedores();
              atualizarSelectsInsumosParaReceitas();
              showToast(`"${nome}" cadastrado localmente.`);
            }
          }

          prepararNovoInsumo();
          dom.inputNome.focus();
        } catch (err) {
          console.error('Erro ao salvar insumo:', err);
          const errMsg = err?.message || '';
          if (errMsg.includes('permission-denied') || errMsg.includes('insufficient permissions')) {
            abrirModalRegrasFirestore();
            showToast('Erro de permissão no Firestore! Libere as regras no Firebase Console.');
          } else {
            showToast('Erro ao salvar: ' + errMsg);
          }
        } finally {
          dom.btnSubmitInsumo.disabled = false;
          dom.btnSubmitInsumo.innerHTML = editingInsumoId
            ? '<span>Salvar alterações</span>'
            : '<span>Salvar no Firestore</span>';
          liberar();
        }
      }

export function abrirModalExcluir(id, nome) {
        setPendingDeleteId(id);
        dom.modalDeleteItemName.textContent = `"${nome}"`;
        dom.deleteModal.classList.add('active');
      }

export function fecharModalExcluir() {
        setPendingDeleteId(null);
        dom.deleteModal.classList.remove('active');
      }

export async function confirmarExclusao() {
        if (!pendingDeleteId) return;
        const idToDelete = pendingDeleteId;

        try {
          dom.btnConfirmDelete.disabled = true;
          dom.btnConfirmDelete.innerHTML = '<span class="loading-spinner"></span> Excluindo...';

          const itemLocal = idToDelete.startsWith('local-') || idToDelete.startsWith('demo-');
          if (firestoreDb && !isTestStockMode && !itemLocal) {
              await deleteDoc(doc(firestoreDb, 'insumos', idToDelete));
              showToast('Insumo excluído do Firestore!');
          } else {
            setCachedInsumos(cachedInsumos.filter(item => item.id !== idToDelete));
            salvarDadosInsumosLocais();
            renderizarInsumos();
            showToast('Insumo removido!');
          }
          fecharModalExcluir();
        } catch (err) {
          console.error('Erro ao excluir:', err);
          showToast('Erro ao excluir: ' + (err.message || 'Tente novamente'));
        } finally {
          dom.btnConfirmDelete.disabled = false;
          dom.btnConfirmDelete.innerHTML = 'Excluir Insumo';
        }
      }

      // -------------------------------------------------------------
      // 7. RENDERIZAÇÃO DA LISTAGEM DE INSUMOS & FILTROS POR GRUPO
      // -------------------------------------------------------------
export function renderizarInsumos() {
        const querySearch = dom.inputSearch.value.trim();
        
        // Atualiza contadores dos grupos
        const countTodos = cachedInsumos.length;
        const countIngr = cachedInsumos.filter(i => (i.categoria || 'ingrediente') === 'ingrediente').length;
        const countEmb = cachedInsumos.filter(i => i.categoria === 'embalagem').length;
        const countOutro = cachedInsumos.filter(i => i.categoria === 'outro').length;

        dom.countGroupTodos.textContent = countTodos;
        dom.countGroupIngrediente.textContent = countIngr;
        dom.countGroupEmbalagem.textContent = countEmb;
        dom.countGroupOutro.textContent = countOutro;
        dom.tabBadgeInsumos.textContent = countTodos;
        const estoqueBaixo = cachedInsumos.filter(isBelowMinimum);
        if (estoqueBaixo.length) {
          dom.stockAlertBanner.innerHTML = `
            <strong>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: middle; margin-right: 6px;"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>
              ${estoqueBaixo.length} ${estoqueBaixo.length === 1 ? 'insumo precisa' : 'insumos precisam'} de reposição
            </strong>
            <span>${estoqueBaixo.slice(0, 4).map(item =>
              `${escapeHtml(item.nome)} (${formatarQuantidadeEstoque(obterEstoqueAtual(item))} ${escapeHtml(item.unidade)})`
            ).join(' · ')}${estoqueBaixo.length > 4 ? ` · e mais ${estoqueBaixo.length - 4}` : ''}</span>`;
          dom.stockAlertBanner.classList.remove('hidden');
        } else {
          dom.stockAlertBanner.classList.add('hidden');
          dom.stockAlertBanner.textContent = '';
        }

        // Filtragem por grupo e busca
        let filtrados = cachedInsumos;
        if (activeGroupFilter !== 'todos') {
          filtrados = filtrados.filter(item => (item.categoria || 'ingrediente') === activeGroupFilter);
        }

        if (querySearch) {
          filtrados = filtrados.filter(item => 
            correspondeBusca(querySearch, [item.nome, item.fornecedor])
          );
        }

        dom.statTotalItems.textContent = cachedInsumos.length;
        dom.itemsCounter.textContent = `${filtrados.length} ${filtrados.length === 1 ? 'item' : 'itens'}`;

        if (cachedInsumos.length > 0) {
          const totalCusto = cachedInsumos.reduce((acc, curr) => acc + (curr.custoUnitario || 0), 0);
          const media = totalCusto / cachedInsumos.length;
          dom.statAvgUnit.textContent = formatarMoeda(media, 2);
        } else {
          dom.statAvgUnit.textContent = 'R$ 0,00';
        }

        if (filtrados.length === 0) {
          dom.insumosContainer.innerHTML = '';
          const possuiFiltros = Boolean(querySearch) || activeGroupFilter !== 'todos';
          dom.emptyTitle.textContent = possuiFiltros ? 'Nenhum resultado encontrado' : 'Nenhum insumo cadastrado';
          dom.emptyDesc.textContent = possuiFiltros
            ? 'Tente outro termo ou remova os filtros para ver seus insumos.'
            : 'Comece cadastrando suas farinhas, fermentos, sacolas e formas para calcular o custo das receitas.';
          dom.btnEmptyAdd.classList.toggle('hidden', possuiFiltros);
          dom.btnEmptyClearFilters.classList.toggle('hidden', !possuiFiltros);
          dom.emptyState.classList.remove('hidden');
          return;
        }

        dom.emptyState.classList.add('hidden');

        function obterIcone(nome, cat) {
          if (cat === 'embalagem') return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>';
          if (cat === 'outro') return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>';
          const n = (nome || '').toLowerCase();
          if (n.includes('farinha') || n.includes('centeio') || n.includes('trigo')) return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>';
          if (n.includes('fermento') || n.includes('levain')) return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path><circle cx="12" cy="12" r="3"></circle></svg>';
          if (n.includes('sal')) return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="16"></line></svg>';
          if (n.includes('manteiga') || n.includes('leite') || n.includes('queijo')) return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path><path d="M9 12h6"></path></svg>';
          if (n.includes('sacola')) return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>';
          if (n.includes('forma')) return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>';
          return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>';
        }

        function obterBadgeCategoria(cat) {
          if (cat === 'embalagem') {
            return `<span class="badge-category badge-cat-embalagem">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: middle; margin-right: 3px;"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>
              Embalagem / Forma
            </span>`;
          }
          if (cat === 'outro') {
            return `<span class="badge-category badge-cat-outro">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: middle; margin-right: 3px;"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>
              Outro Insumo
            </span>`;
          }
          return `<span class="badge-category badge-cat-ingrediente">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: middle; margin-right: 3px;"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>
            Ingrediente
          </span>`;
        }

        const html = filtrados.map(item => {
          const cat = item.categoria || 'ingrediente';
          const icone = obterIcone(item.nome, cat);
          const badgeCat = obterBadgeCategoria(cat);
          const precoFormatado = formatarMoeda(item.preco);
          const custoFormatado = formatarCustoComUnidade(item.custoUnitario, item.unidade);
          const equivalencia = calcularEquivalenciaReceita(item.custoUnitario, item.unidade);
          const estoqueAtual = obterEstoqueAtual(item);
          const estoqueMinimo = Number(item.estoqueMinimo) || 0;
          const estoqueBaixo = isBelowMinimum(item);
          const itemId = String(item.id);
          const dataCriacao = item.createdAt 
            ? (new Date(item.createdAt?.toDate ? item.createdAt.toDate() : item.createdAt)).toLocaleDateString('pt-BR') 
            : 'Recente';

          return `
            <article class="insumo-card" data-id="${item.id}">
              <div class="insumo-top">
                <div class="insumo-header-main">
                  <div class="insumo-icon-box" aria-hidden="true">${icone}</div>
                  <div class="insumo-name-wrap">
                    ${badgeCat}
                    <h4 class="insumo-nome">${escapeHtml(item.nome)}</h4>
                    <span class="insumo-fornecedor">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
                      </svg>
                      ${escapeHtml(item.fornecedor)}
                    </span>
                  </div>
                </div>
                <div class="item-card-actions">
                  <button
                    type="button"
                    class="btn-edit-item"
                    data-edit-id="${item.id}"
                    aria-label="Editar insumo ${escapeHtml(item.nome)}"
                    title="Editar insumo"
                  >
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M12 20h9"></path>
                      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"></path>
                    </svg>
                  </button>
                  <button
                    type="button"
                    class="btn-delete-item"
                    data-delete-id="${item.id}"
                    data-delete-name="${escapeHtml(item.nome)}"
                    aria-label="Excluir insumo ${escapeHtml(item.nome)}"
                    title="Excluir insumo"
                  >
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <polyline points="3 6 5 6 21 6"></polyline>
                      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                    </svg>
                  </button>
                </div>
              </div>

              <details
                class="card-disclosure"
                data-card-type="insumo"
                data-card-id="${escapeHtml(itemId)}"
                ${insumosExpandidos.has(itemId) ? 'open' : ''}
              >
                <summary aria-label="Detalhes do insumo ${escapeHtml(item.nome)}">
                  <span class="card-quick-facts">
                    <span class="card-quick-stat">
                      <span>Custo unitário</span>
                      <strong>${custoFormatado}</strong>
                    </span>
                    <span class="card-quick-stat">
                      <span>Estoque</span>
                      <strong>${formatarQuantidadeEstoque(estoqueAtual)} ${escapeHtml(item.unidade)} · ${estoqueBaixo ? 'Repor' : 'Em dia'}</strong>
                    </span>
                  </span>
                  <span class="card-disclosure-action">Detalhes</span>
                </summary>
                <div class="card-disclosure-content">
              <!-- Valores da Embalagem -->
              <div class="insumo-values">
                <div class="value-item">
                  <span class="value-caption">Embalagem</span>
                  <span class="value-text">${item.quantidade} ${item.unidade}</span>
                </div>
                <div class="value-item">
                  <span class="value-caption">Preço Pago</span>
                  <span class="value-text">${precoFormatado}</span>
                </div>
              </div>

              <div class="stock-level-card ${estoqueBaixo ? 'stock-level-low' : ''}">
                <div class="stock-level-value">
                  <span class="value-caption">Estoque atual</span>
                  <strong>${formatarQuantidadeEstoque(estoqueAtual)} ${escapeHtml(item.unidade)}</strong>
                </div>
                <div class="stock-level-value">
                  <span class="value-caption">Mínimo</span>
                  <strong>${formatarQuantidadeEstoque(estoqueMinimo)} ${escapeHtml(item.unidade)}</strong>
                </div>
                <span class="stock-level-status">${estoqueBaixo
              ? '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: middle; margin-right: 4px;"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg> Repor'
              : '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: middle; margin-right: 4px;"><polyline points="20 6 9 17 4 12"></polyline></svg> Em dia'}</span>
              </div>

              <!-- DESTAQUE DO CUSTO UNITÁRIO CALCULADO AUTOMATICAMENTE -->
              <div class="insumo-unit-badge">
                <div>
                  <span class="unit-badge-label">Custo Unitário:</span>
                  <div class="unit-badge-recipe-sub">${equivalencia}</div>
                </div>
                <span class="unit-badge-price">${custoFormatado}</span>
              </div>

              <div class="insumo-footer">
                <span>Cadastrado por: <strong>${escapeHtml(item.createdByName || 'Padeiro')}</strong></span>
                <span>${dataCriacao}</span>
              </div>
                </div>
              </details>
            </article>
          `;
        }).join('');

        dom.insumosContainer.innerHTML = html;
      }

export function setGroupFilter(grupo) {
        setActiveGroupFilter(grupo);
        const pills = dom.categoryPillsContainer.querySelectorAll('.category-pill');
        pills.forEach(pill => {
          const active = pill.getAttribute('data-group-filter') === grupo;
          pill.classList.toggle('active', active);
          pill.setAttribute('aria-pressed', String(active));
        });
        renderizarInsumos();
      }

// Máscaras e memória de últimos valores (insumos)
aplicarMascaraMoeda(dom.inputPreco);
configurarMemoriaCampos(dom.formInsumo, 'insumos');

