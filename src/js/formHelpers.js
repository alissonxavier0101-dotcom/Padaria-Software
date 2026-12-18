/**
 * Helpers de entradas de formulário mais inteligentes:
 * - máscara de moeda (R$ 0,00) em tempo real
 * - máscara de telefone ((11) 99999-9999)
 * - busca dentro de <select>
 * - memória dos últimos valores preenchidos por campo (localStorage)
 */

const CURRENCY_STORAGE_KEY = 'padaria:ultimosValores:moeda';
const PHONE_STORAGE_KEY = 'padaria:ultimosValores:telefone';
const LAST_VALUES_STORAGE_KEY = 'padaria:ultimosValores:campos';

function lerStorage(chave) {
  try {
    const bruto = localStorage.getItem(chave);
    return bruto ? JSON.parse(bruto) : {};
  } catch {
    return {};
  }
}

function gravarStorage(chave, dados) {
  try {
    localStorage.setItem(chave, JSON.stringify(dados));
  } catch {
    // storage privado/cota: ignora silenciosamente
  }
}

/* ------------------------------------------------------------------ */
/*  Máscara de moeda                                                  */
/* ------------------------------------------------------------------ */

export function mascaraMoeda(valor) {
  const soNumeros = String(valor ?? '').replace(/\D/g, '');
  if (!soNumeros) return '';
  const centavos = Number(soNumeros) / 100;
  return centavos.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

export function desmascaraMoeda(valor) {
  return String(valor ?? '').replace(/\D/g, '');
}

/**
 * Aplica máscara de moeda a um input. O valor visível fica formatado
 * (ex: "R$ 12,34") e o valor numérico puro é mantido em
 * data-valor-bruto para leitura pelo código de negócio.
 */
export function aplicarMascaraMoeda(input) {
  if (!input || input.dataset.moedaAplicada === 'true') return input;

  input.dataset.moedaAplicada = 'true';
  input.type = 'text';
  input.inputMode = 'decimal';

  function lerBruto() {
    return input.dataset.valorBruto || '';
  }

  function escreverVisivel(bruto) {
    input.value = mascaraMoeda(bruto);
  }

  function escreverBruto(bruto) {
    input.dataset.valorBruto = bruto;
  }

  function sincronizar() {
    const bruto = desmascaraMoeda(input.value);
    escreverBruto(bruto);
    escreverVisivel(bruto);
  }

  input.addEventListener('input', () => {
    const posicao = input.selectionStart;
    const tamanhoAntes = input.value.length;
    sincronizar();
    const tamanhoDepois = input.value.length;
    const deslocamento = tamanhoDepois - tamanhoAntes;
    input.setSelectionRange(
      Math.min(Math.max(posicao + deslocamento, 0), tamanhoDepois),
      Math.min(Math.max(posicao + deslocamento, 0), tamanhoDepois)
    );
  });

  // inicializa com o valor bruto já existente, se houver
  const brutoAtual = lerBruto();
  if (brutoAtual) {
    escreverVisivel(brutoAtual);
  }

  // limpa máscara quando o formulário é resetado
  const form = input.form;
  if (form) {
    form.addEventListener('reset', () => {
      escreverBruto('');
      escreverVisivel('');
    }, { once: false });
  }

  // expõe o valor numérico puro para consumo externo
  Object.defineProperty(input, 'valorNumerico', {
    get() {
      return Number(lerBruto() || 0);
    },
    set(v) {
      escreverBruto(String(Math.round(Number(v || 0) * 100) / 100));
      escreverVisivel(lerBruto());
    },
    configurable: true
  });

  return input;
}

/**
 * Lê o valor numérico puro de um input com máscara de moeda, ou tenta
 * parsear direto se não houver máscara.
 */
export function lerValorMoeda(input) {
  if (!input) return 0;
  if (input.dataset.moedaAplicada === 'true') return input.valorNumerico;
  return Number(input.value) || 0;
}

/* ------------------------------------------------------------------ */
/*  Máscara de telefone                                               */
/* ------------------------------------------------------------------ */

export function mascaraTelefone(valor) {
  const soNumeros = String(valor ?? '').replace(/\D/g, '');
  if (!soNumeros) return '';

  const ddd = soNumeros.slice(0, 2);
  const resto = soNumeros.slice(2);

  if (!ddd) return '';
  if (resto.length <= 5) return `(${ddd}) ${resto}`;
  if (resto.length <= 8) return `(${ddd}) ${resto.slice(0, 4)}-${resto.slice(4)}`;
  return `(${ddd}) ${resto.slice(0, 5)}-${resto.slice(5)}`;
}

export function desmascaraTelefone(valor) {
  return String(valor ?? '').replace(/\D/g, '');
}

export function aplicarMascaraTelefone(input) {
  if (!input || input.dataset.telefoneAplicado === 'true') return input;

  input.dataset.telefoneAplicado = 'true';
  input.type = 'tel';
  input.inputMode = 'tel';

  function sincronizar() {
    const bruto = desmascaraTelefone(input.value);
    input.dataset.telefoneBruto = bruto;
    input.value = mascaraTelefone(bruto);
  }

  input.addEventListener('input', () => {
    const posicao = input.selectionStart;
    const tamanhoAntes = input.value.length;
    sincronizar();
    const tamanhoDepois = input.value.length;
    const deslocamento = tamanhoDepois - tamanhoAntes;
    input.setSelectionRange(
      Math.min(Math.max(posicao + deslocamento, 0), tamanhoDepois),
      Math.min(Math.max(posicao + deslocamento, 0), tamanhoDepois)
    );
  });

  const brutoAtual = input.dataset.telefoneBruto || '';
  if (brutoAtual) {
    input.value = mascaraTelefone(brutoAtual);
  }

  const formTel = input.form;
  if (formTel) {
    formTel.addEventListener('reset', () => {
      input.dataset.telefoneBruto = '';
      input.value = '';
    }, { once: false });
  }

  Object.defineProperty(input, 'valorTelefone', {
    get() {
      return input.dataset.telefoneBruto || '';
    },
    set(v) {
      const bruto = desmascaraTelefone(v);
      input.dataset.telefoneBruto = bruto;
      input.value = mascaraTelefone(bruto);
    },
    configurable: true
  });

  return input;
}

export function lerValorTelefone(input) {
  if (!input) return '';
  if (input.dataset.telefoneAplicado === 'true') return input.valorTelefone;
  return desmascaraTelefone(input.value);
}

/* ------------------------------------------------------------------ */
/*  Busca dentro de <select>                                          */
/* ------------------------------------------------------------------ */

export function aplicarBuscaSelect(select, { placeholder = 'Buscar...' } = {}) {
  if (!select || select.dataset.selectBuscaAplicada === 'true') return select;

  // Mantem o select original no fluxo do DOM (escondido visualmente)
  // para que innerHTML/value/continuem funcionando normalmente quando
  // modificado por atualizarSelectProdutos/Clientes e por submits de form.
  select.style.display = 'none';
  select.setAttribute('aria-hidden', 'true');
  select.tabIndex = -1;

  const campoBusca = document.createElement('input');
  campoBusca.type = 'text';
  campoBusca.placeholder = placeholder;
  campoBusca.className = 'select-busca-input';
  campoBusca.autocomplete = 'off';
  campoBusca.spellcheck = false;

  const listaOpcoes = document.createElement('div');
  listaOpcoes.className = 'select-busca-lista';
  listaOpcoes.hidden = true;

  function montarLista() {
    listaOpcoes.replaceChildren();
    for (const opcao of Array.from(select.options)) {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'select-busca-opcao';
      item.dataset.valor = opcao.value;
      item.textContent = opcao.textContent;
      if (opcao.selected) item.classList.add('selecionada');
      item.addEventListener('click', () => {
        select.value = opcao.value;
        campoBusca.value = opcao.textContent;
        listaOpcoes.hidden = true;
        select.dispatchEvent(new Event('change', { bubbles: true }));
      });
      listaOpcoes.append(item);
    }
    return listaOpcoes;
  }

  montarLista();

  campoBusca.addEventListener('input', () => {
    const termo = normalizarTextoBuscaLocal(campoBusca.value);
    for (const item of listaOpcoes.children) {
      const corresponde = !termo
        || normalizarTextoBuscaLocal(item.textContent).includes(termo);
      item.hidden = !corresponde;
    }
    listaOpcoes.hidden = !campoBusca.value;
  });

  campoBusca.addEventListener('focus', () => {
    listaOpcoes.hidden = !campoBusca.value;
  });

  campoBusca.addEventListener('click', (evento) => {
    evento.stopPropagation();
    listaOpcoes.hidden = !campoBusca.value;
  });

  document.addEventListener('click', () => {
    listaOpcoes.hidden = true;
  });

  // Re-sincroniza selecao quando o select original muda por programas externos
  select.addEventListener('change', () => {
    campoBusca.value = select.selectedOptions[0]?.textContent || '';
    for (const item of listaOpcoes.children) {
      item.classList.toggle('selecionada', item.dataset.valor === select.value);
    }
  });

  // Insere o campo de busca e a lista ANTES do select, sem remover o select
  // do fluxo do DOM. Assim formularios continuam enviando o valor do select.
  select.parentNode?.insertBefore(listaOpcoes, select);
  select.parentNode?.insertBefore(campoBusca, select);

  function refresh() {
    montarLista();
    campoBusca.value = select.selectedOptions[0]?.textContent || '';
    for (const item of listaOpcoes.children) {
      item.classList.toggle('selecionada', item.dataset.valor === select.value);
    }
  }

  select.dataset.selectBuscaAplicada = 'true';
  selectRefreshMap.set(select, refresh);

  return { campoBusca, select, lista: listaOpcoes, refresh };
}

const selectsComBusca = new WeakMap();
const selectRefreshMap = new WeakMap();

function inputBuscaSelectAtual(campoBusca, selectOriginal) {
  selectsComBusca.set(campoBusca, selectOriginal);
}

/**
 * Reconstrói a lista visual de um select com busca a partir das opções
 * atuais do select original. Deve ser chamado após atualizarSelectProdutos/
 * atualizarSelectClientes (ou qualquer outra rotina que mude select.innerHTML).
 */
export function refreshBuscaSelect(select) {
  if (!select || !select.dataset.selectBuscaAplicada) return;
  const refresh = selectRefreshMap.get(select);
  if (refresh) refresh();
}

function normalizarTextoBuscaLocal(valor) {
  return String(valor ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR')
    .trim();
}

/* ------------------------------------------------------------------ */
/*  Memória dos últimos valores                                       */
/* ------------------------------------------------------------------ */

export function lembrarValorCampo(input, chave) {
  if (!input || !chave) return;
  const valores = lerStorage(LAST_VALUES_STORAGE_KEY);
  valores[chave] = input.value;
  gravarStorage(LAST_VALUES_STORAGE_KEY, valores);
}

export function restaurarValorCampo(input, chave) {
  if (!input || !chave) return;
  const valores = lerStorage(LAST_VALUES_STORAGE_KEY);
  const salvo = valores[chave];
  if (salvo !== undefined) {
    input.value = salvo;
    if (input.dataset.moedaAplicada === 'true') {
      input.dataset.valorBruto = desmascaraMoeda(salvo);
    }
    if (input.dataset.telefoneAplicado === 'true') {
      input.dataset.telefoneBruto = desmascaraTelefone(salvo);
    }
  }
}

export function configurarMemoriaCampos(form, prefixo) {
  if (!form || !prefixo) return;
  const inputs = form.querySelectorAll('input, select, textarea');
  const selecionacoesDiferidas = [];
  for (const input of inputs) {
    if (!input.id) continue;

    // Nunca memoriza/restaura data, quantidade ou status:
    // a data deve vir preenchida com hoje, a quantidade com o padrao e o
    // status deve ser escolhido a cada venda.
    if (input.type === 'date' || input.type === 'number') continue;
    if (input.tagName === 'SELECT' && /status/i.test(input.id || input.name || '')) continue;

    const chave = `${prefixo}:${input.id}`;

    // Selects dependem de opcoes preenchidas assincronamente (Firestore),
    // entao diferimos a restauracao para depois de preencher as opcoes.
    if (input.tagName === 'SELECT') {
      selecionacoesDiferidas.push({ input, chave });
      continue;
    }

    restaurarValorCampo(input, chave);
    input.addEventListener('blur', () => lembrarValorCampo(input, chave), { once: false });
  }
  return selecionacoesDiferidas;
}

/**
 * Restaura o valor salvo em selects que foram diferidos por
 * configurarMemoriaCampos. Deve ser chamado apos preencher as opcoes
 * dos selects (ex.: apos atualizarSelectProdutos/Clientes). Restaura
 * apenas se o campo ainda estiver vazio.
 */
export function restaurarSelecoesDiferidas(selecionacoesDiferidas) {
  if (!selecionacoesDiferidas) return;
  for (const { input, chave } of selecionacoesDiferidas) {
    if (input.value) continue; // ja tem valor, nao sobrescreve
    restaurarValorCampo(input, chave);
    input.addEventListener('change', () => lembrarValorCampo(input, chave), { once: false });
  }
}

/* ------------------------------------------------------------------ */
/*  Validação de formulários (HTML5 + custom)                         */
/* ------------------------------------------------------------------ */

/**
 * Mensagens de erro customizadas para validação nativa
 */
const MENSAGENS_VALIDACAO = {
  valueMissing: (campo) => `${obterLabel(campo)} é obrigatório.`,
  typeMismatch: (campo) => {
    if (campo.type === 'email') return 'E-mail inválido.';
    if (campo.type === 'url') return 'URL inválida.';
    return 'Formato inválido.';
  },
  tooShort: (campo) => `${obterLabel(campo)} deve ter pelo menos ${campo.minLength} caracteres.`,
  tooLong: (campo) => `${obterLabel(campo)} deve ter no máximo ${campo.maxLength} caracteres.`,
  rangeUnderflow: (campo) => `${obterLabel(campo)} deve ser maior ou igual a ${campo.min}.`,
  rangeOverflow: (campo) => `${obterLabel(campo)} deve ser menor ou igual a ${campo.max}.`,
  stepMismatch: (campo) => `${obterLabel(campo)} deve ser um valor válido (passo: ${campo.step}).`,
  patternMismatch: (campo) => `${obterLabel(campo)} não corresponde ao formato esperado.`,
  badInput: (campo) => `${obterLabel(campo)} contém valor inválido.`,
};

function obterLabel(campo) {
  const label = campo.labels?.[0];
  if (label) {
    // Remove asterisco e espaços extras
    return label.textContent.replace(/\s*\*$/, '').trim();
  }
  const ariaLabel = campo.getAttribute('aria-label');
  if (ariaLabel) return ariaLabel;
  const placeholder = campo.getAttribute('placeholder');
  if (placeholder) return placeholder;
  return 'Campo';
}

/**
 * Valida um formulário e mostra mensagens de erro nativas do navegador
 * Retorna true se válido, false se inválido
 */
export function validarFormulario(form) {
  if (!form) return true;

  // Remove mensagens de erro anteriores
  limparErrosFormulario(form);

  // Verifica validade nativa
  if (!form.checkValidity()) {
    // reportValidity mostra a bolha do navegador no primeiro campo inválido
    form.reportValidity();
    return false;
  }

  return true;
}

/**
 * Adiciona validação em tempo real (no blur/input) a todos os campos do formulário
 */
export function configurarValidacaoTempoReal(form) {
  if (!form) return;

  const campos = form.querySelectorAll('input, select, textarea');
  for (const campo of campos) {
    // Mostra erro ao sair do campo (blur)
    campo.addEventListener('blur', () => {
      if (!campo.checkValidity()) {
        mostrarErroCampo(campo);
      } else {
        limparErroCampo(campo);
      }
    }, { passive: true });

    // Limpa erro ao digitar (input)
    campo.addEventListener('input', () => {
      if (campo.checkValidity()) {
        limparErroCampo(campo);
      }
    }, { passive: true });
  }
}

/**
 * Mostra erro customizado para um campo
 */
export function mostrarErroCampo(campo) {
  if (!campo || campo.checkValidity()) return;

  limparErroCampo(campo);

  const validity = campo.validity;
  let mensagem = 'Valor inválido.';

  // Encontra a primeira violação
  for (const [chave, fn] of Object.entries(MENSAGENS_VALIDACAO)) {
    if (validity[chave]) {
      mensagem = fn(campo);
      break;
    }
  }

  campo.classList.add('input-invalid');
  campo.setAttribute('aria-invalid', 'true');

  const container = campo.closest('.form-group') || campo.parentElement;
  if (container) {
    const erro = document.createElement('div');
    erro.className = 'field-error';
    erro.dataset.errorFor = campo.id;
    erro.textContent = mensagem;
    erro.style.cssText = 'color: var(--color-red); font-size: 0.8rem; margin-top: 4px; display: flex; align-items: center; gap: 4px;';
    erro.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg> ${mensagem}`;
    container.appendChild(erro);

    campo.setAttribute('aria-describedby', `erro-${campo.id}`);
    erro.id = `erro-${campo.id}`;
  }
}

/**
 * Limpa erro de um campo específico
 */
export function limparErroCampo(campo) {
  if (!campo) return;
  campo.classList.remove('input-invalid');
  campo.removeAttribute('aria-invalid');
  campo.removeAttribute('aria-describedby');

  const container = campo.closest('.form-group') || campo.parentElement;
  if (!container || !campo.id) return;
  const erro = container.querySelector(`.field-error[data-error-for="${campo.id}"]`);
  if (erro) erro.remove();
}

/**
 * Limpa todos os erros de um formulário
 */
export function limparErrosFormulario(form) {
  if (!form) return;
  form.querySelectorAll('.field-error').forEach(el => el.remove());
  form.querySelectorAll('.input-invalid').forEach(campo => {
    campo.classList.remove('input-invalid');
    campo.removeAttribute('aria-invalid');
    campo.removeAttribute('aria-describedby');
  });
}

/**
 * Wrapper para submit de formulários com novalidate
 * Usa: form.addEventListener('submit', wrapSubmitComValidacao(handler))
 */
export function wrapSubmitComValidacao(handler) {
  return function(event) {
    const form = event.target;
    if (!validarFormulario(form)) {
      event.preventDefault();
      return;
    }
    return handler.call(this, event);
  };
}
