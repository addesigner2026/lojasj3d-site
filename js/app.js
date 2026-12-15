/**
 * LÓGICA DO CATÁLOGO COMPLETO — LOJA SJ 3D (UMUARAMA - PR)
 * =====================================================================
 * - Aplica o estilo "Monte o Seu Combo / Caixa" para TODO o catálogo:
 *   1. Filamentos (com escolha entre Bambu Lab e MaxPrint no filtro e dentro do card!)
 *   2. Impressoras 3D (A1 Mini, A1 Mini Combo, A1 Normal, A1 Combo, P2S, Snapmaker)
 *   3. Peças & Acessórios (Hotends, Placas PEI, Extrusora/PTFE)
 *   4. Manutenção & Assistência Técnica (Preventiva, Corretiva, Upgrades)
 * - Caixa Lateral ("Seu Carrinho") funcionando ao vivo para todos os produtos.
 */

(function () {
  const state = {
    categoriaMenu: "home", // "home", "filamentos", "impressoras", "pecas", "manutencao", "todos"
    marcaFilamentoFiltro: "todos", // "todos", "Bambu Lab", "MaxPrint"
    busca: "",
    marcaNoCardOverride: {},
    itensCaixa: [],
    heroSlideAtivo: 0,
    heroTimer: null,
    abaImpressoraHome: "todas",
    // Hub Organizado de Filamentos (Separação Clara MaxPrint vs Bambu Lab + Busca Global)
    hubFilamentoMarcaAtiva: "MaxPrint", // "MaxPrint" ou "Bambu Lab"
    hubFilamentoMaterialMaxPrint: "todos", // "todos", "fil-pla-maxprint", "fil-silk-maxprint", "fil-petg-maxprint", "fil-tpu-maxprint", "fil-abs-especiais"
    hubFilamentoFiltroBambu: "todos", // "todos", "carretel", "refil"
    hubFilamentoFamiliaCor: "todas", // "todas", "neutros", "quentes", "frios", "verdes", "especiais"
    hubFilamentoOrdenacao: "padrao", // "padrao", "menor-preco", "maior-preco", "az"
    hubFilamentoSomenteDisponiveis: true,
    hubFilamentoLimiteVisivel: 24,
    hubFilamentoPagina: 1,
    hubFilamentoPorPagina: 24,
    hubFilamentoBuscaMarca: "todas",
    hubFilamentoBuscaMaterial: "todos",
    hubFilamentoBuscaFamilia: "todas",
    hubFilamentoEstadoAntesBusca: null,
    hubFilamentoAtalhoTecladoVinculado: false,
    hubFilamentoAbertoHome: false, // Na Home começa com os 2 grandes portais e abre a extensão ao clicar
    // Filtros das páginas internas de Impressoras & Peças
    impressoraGrupoFiltro: "todas",
    impressoraOrdenacao: "padrao",
    pecasFiltroModelo: "todos",
    pecasFiltroArea: "todas",
    pecasOrdenacao: "padrao",
    pecasLimiteVisivel: 24,
    pdpTabAtiva: "descricao",
    // Mapa reativo do carrinho (Supabase Auth) para steppers inline "- Qtd +"
    supabaseCartMap: {},
    // Sistema de Orçamento Timbrado Oficial Grupo SJ & Login Google
    usuarioGoogle: null,
    itensOrcamento: [],
    orcamentoMetadados: null,
    callbackPosLoginGoogle: null,
    emissorAberto: false,
    historicoFiltroStatus: "todos",
    historicoBusca: "",
    // Área do Cliente & Minha Conta
    clienteLogado: null,
    favoritos: [],
    abaClienteAtiva: "dados",
    barraCarrinhoDispensada: false
  };

  const secoesDefinicao = [
    {
      id: "filamentos",
      titulo: "Filamentos 3D — Catálogo Oficial (Bambu Lab & Masterprint)",
      subtitulo: "Clique nas bolinhas de cor ou use o seletor para ver o acabamento, código e valor"
    },
    {
      id: "impressoras",
      titulo: "Impressoras 3D — Bambu Lab & Snapmaker U1",
      subtitulo: "A1 Mini, A1 Mini Combo, A1, A1 Combo, P2S Combo e Snapmaker U1"
    },
    {
      id: "pecas",
      titulo: "Peças de Reposição & Acessórios Originais",
      subtitulo: "Hotends Quick-Swap, Placas PEI Dupla Face, Engrenagens e Tubos PTFE"
    },
    {
      id: "manutencao",
      titulo: "Manutenção Especializada & Assistência Técnica",
      subtitulo: "Revisão preventiva, corretiva, desentupimento e calibração em Umuarama e Região"
    }
  ];

  const STORAGE_KEY_PEDIDO = "lojasj3d_pedido_v1";

  function carregarPedidoSalvo() {
    try {
      const raw = window.localStorage && window.localStorage.getItem(STORAGE_KEY_PEDIDO);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          state.itensCaixa = parsed;
        }
      }
    } catch (_) {
      // Ignora caso localStorage esteja indisponível
    }
  }

  function salvarPedidoNoStorage() {
    try {
      if (window.localStorage) {
        window.localStorage.setItem(STORAGE_KEY_PEDIDO, JSON.stringify(state.itensCaixa));
      }
    } catch (_) {
      // Ignora caso localStorage esteja indisponível
    }
  }

  // Calcula automaticamente os cupons da campanha "Sorteio A1 Mini (20 de Dezembro)"
  function calcularCuponsSorteio() {
    let cuponsImpressoras = 0;
    let valorFilamentosEPecas = 0;

    state.itensCaixa.forEach((item) => {
      if (String(item.id || "").startsWith("imp-")) {
        cuponsImpressoras += 10 * Number(item.qtd || 1);
      } else if (item.isFilamento || String(item.id || "").startsWith("peca-")) {
        valorFilamentosEPecas += Number(item.precoUnitario || 0) * Number(item.qtd || 1);
      }
    });

    const cuponsFilamentosPecas = Math.min(10, Math.floor(valorFilamentosEPecas / 60));
    const totalCuponsCompra = cuponsImpressoras + cuponsFilamentosPecas;
    const restoParaProximo = 60 - (valorFilamentosEPecas % 60);
    const faltaParaProximo =
      cuponsFilamentosPecas < 10 && restoParaProximo > 0 && restoParaProximo <= 60
        ? restoParaProximo
        : 0;
    const progressoPct =
      cuponsFilamentosPecas >= 10
        ? 100
        : Math.min(100, Math.round(((valorFilamentosEPecas % 60) / 60) * 100));

    return {
      cuponsImpressoras,
      cuponsFilamentosPecas,
      totalCuponsCompra,
      valorFilamentosEPecas,
      faltaParaProximo,
      progressoPct
    };
  }

  function calcularTotalKgFilamentos() {
    return state.itensCaixa
      .filter((i) => i.isFilamento)
      .reduce((acc, item) => acc + item.qtd, 0);
  }

  function calcularTotalItensGeral() {
    return state.itensCaixa.reduce((acc, item) => acc + item.qtd, 0);
  }

  // 1. Controla a barra de busca do catálogo (oculta nas categorias que já possuem toolbar integrada)
  function atualizarControlesTopo() {
    const topControls = document.getElementById("filament-top-controls");
    if (!topControls) return;
    const usarToolbarPropria = ["filamentos", "impressoras", "pecas", "manutencao"].includes(state.categoriaMenu);
    topControls.style.display = usarToolbarPropria ? "none" : "flex";
    topControls.classList.add("only-search");
    const brandLeft = topControls.querySelector(".brand-selector-left");
    if (brandLeft) {
      brandLeft.style.display = "none";
    }
  }

  function obterChavePaletaPorChave(chave, isBambuOverride) {
    if (isBambuOverride) return "coresBambuLab";
    switch (chave) {
      case "bambu":
        return "coresBambuLab";
      case "plasilk":
        return "coresPlaSilk";
      case "petg":
        return "coresPetg";
      case "tpu":
        return "coresTpu";
      case "absespeciais":
        return "coresAbsEspeciais";
      case "maxprint":
      default:
        return "coresMaxPrint";
    }
  }

  function resolverIdCorBanco(cor, chavePaleta, idx = 0) {
    if (!cor) return "";
    if (cor._dbId) return cor._dbId;
    const slug = String(cor.cod || cor.nome || idx)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    return `cor-${chavePaleta}-${slug}-${idx + 1}`;
  }

  function obterPaletaPorChave(chave, isBambuOverride) {
    if (isBambuOverride) return window.SITE_DATA.coresBambuLab;
    switch (chave) {
      case "bambu":
        return window.SITE_DATA.coresBambuLab;
      case "plasilk":
        return window.SITE_DATA.coresPlaSilk;
      case "petg":
        return window.SITE_DATA.coresPetg;
      case "tpu":
        return window.SITE_DATA.coresTpu;
      case "absespeciais":
        return window.SITE_DATA.coresAbsEspeciais;
      case "maxprint":
      default:
        return window.SITE_DATA.coresMaxPrint;
    }
  }

  function formatarMoedaBR(valor) {
    return Number(valor || 0).toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL"
    });
  }

  // Utilitários de Segurança e Sanitização contra XSS
  function escaparHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function sanitizarUrlSegura(url, fallback = "") {
    const raw = String(url || "").trim();
    if (!raw) return fallback;
    try {
      const parsed = new URL(raw, window.location.origin);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed.href;
      }
    } catch (_) { }
    return fallback;
  }

  function sanitizarHtmlBasico(html) {
    if (!html) return "";
    // Permite apenas texto escapado com negrito simples <strong>...</strong> (impede <iframe srcdoc>, <svg>, handlers etc.)
    const escaped = escaparHtml(String(html));
    return escaped
      .replace(/&lt;strong&gt;/gi, "<strong>")
      .replace(/&lt;\/strong&gt;/gi, "</strong>")
      .replace(/&lt;em&gt;/gi, "<em>")
      .replace(/&lt;\/em&gt;/gi, "</em>");
  }

  // Sistema de Notificações Visuais (Toasts UI/UX Pro Max — imune a XSS)
  function mostrarToast(mensagem, tipo = "success", opcoes = {}) {
    const container = document.getElementById("sj-toast-container");
    if (!container) return;

    const toast = document.createElement("div");
    toast.className = `sj-toast toast-${tipo}`;

    const spanTxt = document.createElement("span");
    if (typeof mensagem === "string" && /<\/?(strong|em)>/i.test(mensagem)) {
      spanTxt.innerHTML = sanitizarHtmlBasico(mensagem);
    } else {
      spanTxt.textContent = mensagem || "";
    }
    toast.appendChild(spanTxt);

    if (opcoes.acaoTexto && typeof opcoes.onClick === "function") {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sj-toast-action-btn";
      btn.textContent = opcoes.acaoTexto;
      btn.addEventListener("click", () => {
        toast.remove();
        opcoes.onClick();
      });
      toast.appendChild(btn);
    }

    container.appendChild(toast);

    const duracao = opcoes.duracao || 3600;
    setTimeout(() => {
      if (toast && toast.parentNode) {
        toast.style.opacity = "0";
        toast.style.transform = "translateY(-8px)";
        toast.style.transition = "all 0.2s ease";
        setTimeout(() => toast.remove(), 220);
      }
    }, duracao);
  }
  const mostrarToastNotificacao = (msg, tipo = "success") => mostrarToast(msg, tipo === "sucesso" ? "success" : tipo);

  function abrirGavetaPedido() {
    const overlay = document.getElementById("cart-drawer-overlay");
    if (!overlay) return;
    atualizarCaixaLateral();
    overlay.style.display = "flex";
  }

  function fecharGavetaPedido() {
    const overlay = document.getElementById("cart-drawer-overlay");
    if (overlay) overlay.style.display = "none";
  }

  function obterPedidosClienteSalvos(clienteId) {
    if (!clienteId) return [];
    try {
      const raw = localStorage.getItem(`sj_pedidos_cliente_${clienteId}`);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) return arr;
      }
    } catch (_) { }
    return [];
  }

  function persistirPedidosClienteSalvos(clienteId, lista) {
    if (!clienteId) return;
    try {
      localStorage.setItem(`sj_pedidos_cliente_${clienteId}`, JSON.stringify(lista));
    } catch (_) { }
  }

  // Validação Oficial Matemática de CPF (Receita Federal - Módulo 11)
  function validarCpfOficial(cpfRaw) {
    const cpf = String(cpfRaw || "").replace(/\D/g, "");
    if (cpf.length !== 11) return false;
    // Rejeita CPFs com todos os dígitos iguais (ex: 000.000.000-00, 111.111.111-11...)
    if (/^(\d)\1{10}$/.test(cpf)) return false;

    let soma = 0;
    for (let i = 0; i < 9; i++) {
      soma += parseInt(cpf.charAt(i), 10) * (10 - i);
    }
    let resto = (soma * 10) % 11;
    if (resto === 10 || resto === 11) resto = 0;
    if (resto !== parseInt(cpf.charAt(9), 10)) return false;

    soma = 0;
    for (let i = 0; i < 10; i++) {
      soma += parseInt(cpf.charAt(i), 10) * (11 - i);
    }
    resto = (soma * 10) % 11;
    if (resto === 10 || resto === 11) resto = 0;
    if (resto !== parseInt(cpf.charAt(10), 10)) return false;

    return true;
  }

  // Validação Oficial Matemática de CNPJ (Receita Federal - Módulo 11)
  function validarCnpjOficial(cnpjRaw) {
    const cnpj = String(cnpjRaw || "").replace(/\D/g, "");
    if (cnpj.length !== 14) return false;
    // Rejeita CNPJs com todos os dígitos iguais (ex: 00.000.000/0000-00, 11.111.111/1111-11...)
    if (/^(\d)\1{13}$/.test(cnpj)) return false;

    const pesos1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const pesos2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

    let soma = 0;
    for (let i = 0; i < 12; i++) {
      soma += parseInt(cnpj.charAt(i), 10) * pesos1[i];
    }
    let resto = soma % 11;
    const dv1 = resto < 2 ? 0 : 11 - resto;
    if (dv1 !== parseInt(cnpj.charAt(12), 10)) return false;

    soma = 0;
    for (let i = 0; i < 13; i++) {
      soma += parseInt(cnpj.charAt(i), 10) * pesos2[i];
    }
    resto = soma % 11;
    const dv2 = resto < 2 ? 0 : 11 - resto;
    if (dv2 !== parseInt(cnpj.charAt(13), 10)) return false;

    return true;
  }

  // Valida se o documento digitado é um CPF válido (11 dígitos) ou CNPJ válido (14 dígitos)
  function validarDocumentoCpfOuCnpj(valor) {
    const digitos = String(valor || "").replace(/\D/g, "");
    if (!digitos) {
      return {
        valido: false,
        tipo: null,
        digitos: "",
        mensagem: "Informe um CPF ou CNPJ válido."
      };
    }
    if (digitos.length === 11) {
      const ok = validarCpfOficial(digitos);
      return {
        valido: ok,
        tipo: "CPF",
        digitos,
        mensagem: ok ? "✓ CPF válido" : "❌ CPF inválido! Verifique os números digitados."
      };
    }
    if (digitos.length === 14) {
      const ok = validarCnpjOficial(digitos);
      return {
        valido: ok,
        tipo: "CNPJ",
        digitos,
        mensagem: ok ? "✓ CNPJ válido" : "❌ CNPJ inválido! Verifique os números digitados."
      };
    }
    return {
      valido: false,
      tipo: digitos.length > 11 ? "CNPJ" : "CPF",
      digitos,
      mensagem:
        digitos.length > 11
          ? "❌ CNPJ incompleto ou inválido (digite os 14 números)."
          : "❌ CPF incompleto ou inválido (digite os 11 números do CPF ou 14 do CNPJ)."
    };
  }

  // Mascaramento de Segurança LGPD (Art. 46) para exibição segura de CPF/CNPJ e Telefone
  function mascararCpfCnpj(valor) {
    if (!valor) return "";
    const limpo = String(valor).replace(/\D/g, "");
    if (limpo.length === 11) {
      return `${limpo.slice(0, 3)}.***.***-${limpo.slice(-2)}`;
    }
    if (limpo.length === 14) {
      return `${limpo.slice(0, 2)}.***.***/${limpo.slice(8, 12)}-${limpo.slice(-2)}`;
    }
    if (limpo.length > 4) {
      return `${limpo.slice(0, 2)}***${limpo.slice(-2)}`;
    }
    return "***";
  }

  function mascararTelefone(valor) {
    if (!valor) return "";
    const limpo = String(valor).replace(/\D/g, "");
    if (limpo.length >= 10) {
      const ddd = limpo.slice(0, 2);
      const ultimos = limpo.slice(-2);
      return `(${ddd}) 9****-**${ultimos}`;
    }
    return "(**) *****-****";
  }

  function formatarCpf(valor) {
    if (!valor) return "";
    const v = String(valor).replace(/\D/g, "").slice(0, 11);
    if (v.length <= 3) return v;
    if (v.length <= 6) return `${v.slice(0, 3)}.${v.slice(3)}`;
    if (v.length <= 9) return `${v.slice(0, 3)}.${v.slice(3, 6)}.${v.slice(6)}`;
    return `${v.slice(0, 3)}.${v.slice(3, 6)}.${v.slice(6, 9)}-${v.slice(9, 11)}`;
  }

  function formatarCnpj(valor) {
    if (!valor) return "";
    const v = String(valor).replace(/\D/g, "").slice(0, 14);
    if (v.length <= 2) return v;
    if (v.length <= 5) return `${v.slice(0, 2)}.${v.slice(2)}`;
    if (v.length <= 8) return `${v.slice(0, 2)}.${v.slice(2, 5)}.${v.slice(5)}`;
    if (v.length <= 12) return `${v.slice(0, 2)}.${v.slice(2, 5)}.${v.slice(5, 8)}/${v.slice(8)}`;
    return `${v.slice(0, 2)}.${v.slice(2, 5)}.${v.slice(5, 8)}/${v.slice(8, 12)}-${v.slice(12, 14)}`;
  }

  function formatarCep(valor) {
    if (!valor) return "";
    const v = String(valor).replace(/\D/g, "").slice(0, 8);
    if (v.length <= 5) return v;
    return `${v.slice(0, 5)}-${v.slice(5, 8)}`;
  }

  // Valida se o cadastro do cliente (e os dados de Nota Fiscal, quando solicitada) estão 100% preenchidos e aprovados
  function validarDadosCliente(cliente, exigirNotaFiscal = false) {
    if (!cliente) {
      return {
        valido: false,
        faltando: ["Login / Cadastro da Conta"],
        mensagem: "Faça login ou crie sua conta preenchendo seus dados antes de finalizar."
      };
    }

    const faltando = [];
    const nome = String(cliente.nome || "").trim();
    const whatsappDigitos = String(cliente.whatsapp || "").replace(/\D/g, "");
    const email = String(cliente.email || "").trim();

    // Verificação estrita de CPF no bloco superior de identificação
    const cpfDigitos = String(cliente.cpf || cliente.cnpjCpf || "").replace(/\D/g, "");
    if (!cpfDigitos) {
      faltando.push("CPF do Titular");
    } else if (cpfDigitos.length === 11) {
      if (!validarCpfOficial(cpfDigitos)) {
        faltando.push("CPF inválido (verifique os 11 números digitados)");
      }
    } else if (cpfDigitos.length === 14) {
      // Caso legado de registro anterior como CNPJ
      if (!validarCnpjOficial(cpfDigitos)) {
        faltando.push("CNPJ inválido (verifique os 14 números digitados)");
      }
    } else {
      faltando.push("CPF do Titular (digite os 11 números do CPF)");
    }

    if (nome.length < 3) faltando.push("Nome Completo");
    if (whatsappDigitos.length < 10) faltando.push("WhatsApp / Telefone com DDD");
    if (!email || !email.includes("@")) faltando.push("E-mail válido");

    const precisaNf = Boolean(exigirNotaFiscal || cliente.precisaNotaFiscal);
    if (precisaNf) {
      const cnpjDigitos = String(cliente.cnpj || "").replace(/\D/g, "");
      if (cnpjDigitos) {
        if (cnpjDigitos.length !== 14 || !validarCnpjOficial(cnpjDigitos)) {
          faltando.push("CNPJ da Empresa (14 números válidos)");
        }
      }

      const cepDigitos = String(cliente.cep || "").replace(/\D/g, "");
      const logradouro = String(cliente.logradouro || "").trim();
      const numero = String(cliente.numero || "").trim();
      const bairro = String(cliente.bairro || "").trim();
      const cidade = String(cliente.cidade || "").trim();
      const uf = String(cliente.uf || "").trim();

      if (cepDigitos.length !== 8) faltando.push("CEP (8 dígitos)");
      if (!logradouro) faltando.push("Endereço (Rua / Avenida)");
      if (!numero) faltando.push("Número do Endereço");
      if (!bairro) faltando.push("Bairro");
      if (!cidade) faltando.push("Cidade");
      if (uf.length !== 2) faltando.push("UF (Estado)");
    }

    return {
      valido: faltando.length === 0,
      precisaNf,
      faltando,
      mensagem:
        faltando.length > 0
          ? `Corrija ou preencha os seguintes dados para aprovar seu cadastro: ${faltando.join(", ")}.`
          : "Cadastro aprovado e completo."
    };
  }

  function formatarEnderecoCompletoCliente(c) {
    if (!c) return "";
    const partes = [];
    if (c.logradouro) {
      partes.push(`${c.logradouro}${c.numero ? `, nº ${c.numero}` : ""}${c.complemento ? ` (${c.complemento})` : ""}`);
    } else if (c.endereco) {
      partes.push(c.endereco);
    }
    if (c.bairro) partes.push(`Bairro ${c.bairro}`);
    const cidadeUf = [c.cidade, c.uf].filter(Boolean).join("/") || c.cidadeUf || "";
    if (cidadeUf) partes.push(cidadeUf);
    if (c.cep) partes.push(`CEP ${c.cep}`);
    return partes.join(" — ");
  }

  function sincronizarStatusNotaFiscalCarrinho() {
    const chkSide = document.getElementById("chk-cart-precisa-nf");
    const chkDrawer = document.getElementById("chk-drawer-precisa-nf");
    const statusSide = document.getElementById("side-box-nf-status");
    const statusDrawer = document.getElementById("drawer-box-nf-status");
    const clubWrapDrawer = document.getElementById("drawer-client-club-link-wrap");

    const c = state.clienteLogado;
    const precisaNf =
      typeof state.precisaNotaFiscalPedido === "boolean"
        ? state.precisaNotaFiscalPedido
        : Boolean(c?.precisaNotaFiscal);

    if (chkSide) chkSide.checked = precisaNf;
    if (chkDrawer) chkDrawer.checked = precisaNf;

    if (clubWrapDrawer) {
      clubWrapDrawer.style.display = c ? "none" : "block";
    }

    let htmlStatus = "";
    if (!c) {
      htmlStatus = precisaNf
        ? `<span style="color:#B45309; font-weight:600;">⚠️ Ao finalizar, você preencherá seu CPF/CNPJ e endereço completo para emissão da Nota Fiscal (NF-e).</span>`
        : `<span>Ao finalizar no WhatsApp, seus dados cadastrais e itens escolhidos serão enviados completos.</span>`;
    } else {
      const validacao = validarDadosCliente(c, precisaNf);
      if (validacao.valido) {
        const docTxt = c.cpf || c.cnpjCpf || "";
        htmlStatus = precisaNf
          ? `<span style="color:#047857; font-weight:700;">✅ Dados Fiscais Aprovados (${escaparHtml(docTxt)}) — Nota Fiscal será solicitada no WhatsApp!</span>`
          : `<span style="color:#047857; font-weight:600;">✅ Cadastro Aprovado (${escaparHtml(c.nome)}) • Dados prontos para envio.</span>`;
      } else {
        htmlStatus = `<span style="color:#047857; font-weight:600;">✅ Conectado como ${escaparHtml(c.nome)} • Pronto para envio direto no WhatsApp.</span>`;
      }
    }

    if (statusSide) statusSide.innerHTML = htmlStatus;
    if (statusDrawer) statusDrawer.innerHTML = htmlStatus;
  }

  async function salvarPedidoOuOrcamentoCliente(opcoes = {}) {
    const { enviadoWhatsApp = false, silencioso = false, precisaNotaFiscal = false } = opcoes;

    if (state.itensCaixa.length === 0) {
      mostrarToast("Adicione produtos ao pedido antes de guardar!", "warning");
      return null;
    }

    if (!state.clienteLogado) {
      state.acaoPendenteAposLogin = {
        tipo: "guardar_pedido",
        enviadoWhatsApp
      };
      abrirModalAuthCliente("signup");
      mostrarToastNotificacao(
        "💡 Faça login ou crie sua conta para guardar seu pedido e acompanhar suas propostas!",
        "info"
      );
      return null;
    }

    const c = state.clienteLogado;
    const totalItens = state.itensCaixa.reduce((acc, i) => acc + (Number(i.qtd) || 1), 0);
    const totalValor = state.itensCaixa.reduce(
      (acc, i) => acc + (Number(i.precoUnitario) || 0) * (Number(i.qtd) || 1),
      0
    );
    const totalKgFil = calcularTotalKgFilamentos();
    const solicitaNf = Boolean(precisaNotaFiscal || state.precisaNotaFiscalPedido || c.precisaNotaFiscal);

    const novoPedido = {
      id: "SJ-PED-" + Math.floor(1000 + Math.random() * 9000),
      clienteId: c.id,
      clienteNome: c.nome,
      clienteCpfCnpj: c.cpf || c.cnpjCpf || "",
      clienteInscricaoEstadual: c.inscricaoEstadual || "",
      clienteEmail: c.email || "",
      clienteWhatsapp: c.whatsapp || "",
      clienteEnderecoFiscal: formatarEnderecoCompletoCliente(c),
      precisaNotaFiscal: solicitaNf,
      dataHoraSalvo: new Date().toISOString(),
      status: enviadoWhatsApp ? "enviado_whatsapp" : "guardado",
      statusLabel: enviadoWhatsApp ? "Enviado no WhatsApp" : "Orçamento Guardado",
      total: totalValor,
      itensQtd: totalItens,
      totalKgFilamentos: totalKgFil,
      itens: JSON.parse(JSON.stringify(state.itensCaixa))
    };

    // 1. Salva no localStorage isolado do cliente
    const pedidos = obterPedidosClienteSalvos(c.id);
    pedidos.unshift(novoPedido);
    persistirPedidosClienteSalvos(c.id, pedidos);

    // 2. Salva em window.SJ_DB.orcamentos se disponível (para histórico unificado)
    if (window.SJ_DB?.orcamentos?.salvar) {
      try {
        await window.SJ_DB.orcamentos.salvar({
          id: novoPedido.id,
          clienteNome: c.nome,
          clienteCpfCnpj: c.cpf || c.cnpjCpf || "",
          clienteTelefone: c.whatsapp || "",
          clienteEmail: c.email || "",
          clienteEndereco: formatarEnderecoCompletoCliente(c),
          itens: novoPedido.itens.map((i) => ({
            nome: i.nome,
            detalhe: `${i.detalhe1 || ""} ${i.detalhe2 || ""}`.trim(),
            corHex: i.corHex || "",
            quantidade: i.qtd,
            precoUnitario: i.precoUnitario,
            subtotal: (Number(i.precoUnitario) || 0) * (Number(i.qtd) || 1)
          })),
          total: totalValor,
          totalItens,
          status: novoPedido.status,
          metadados: {
            tipoOrigem: "catalogo_cliente",
            enviadoWhatsApp,
            precisaNotaFiscal: solicitaNf,
            inscricaoEstadual: c.inscricaoEstadual || "",
            enderecoFiscal: formatarEnderecoCompletoCliente(c)
          }
        });
      } catch (_) { }
    }

    // 3. Feedback visual
    if (!silencioso) {
      mostrarToast(
        `💾 Pedido <strong>${novoPedido.id}</strong> guardado com sucesso na sua Área do Cliente!`,
        "success"
      );
    }

    // Se estiver na Área do Cliente na aba pedidos, atualiza a exibição
    if (state.categoriaMenu === "minha-conta" && state.abaClienteAtiva === "pedidos") {
      renderizarAreaCliente("pedidos");
    }

    return novoPedido;
  }

  function renderizarSeloEstoqueHtml(stockStatus, inline = false) {
    const st = stockStatus || "disponivel";
    if (st === "esgotado") {
      return `<span class="sj-fil-stock-pill is-esgotado${inline ? " is-inline" : ""}">Esgotado</span>`;
    }
    if (st === "poucas_unidades") {
      return `<span class="sj-fil-stock-pill is-poucas${inline ? " is-inline" : ""}">Poucas unidades</span>`;
    }
    return "";
  }

  function obterStatusEstoqueAtualItemCaixa(itemCaixa) {
    if (!itemCaixa || !window.SITE_DATA) return "disponivel";
    const dbId = String(itemCaixa.dbProductId || itemCaixa.id || "");
    const paletas = ["coresMaxPrint", "coresPlaSilk", "coresPetg", "coresTpu", "coresAbsEspeciais", "coresBambuLab"];
    for (const chave of paletas) {
      const arr = window.SITE_DATA[chave] || [];
      for (let i = 0; i < arr.length; i++) {
        const c = arr[i];
        const cid = resolverIdCorBanco(c, chave, i);
        if (cid === dbId || (c._dbId && String(c._dbId) === dbId)) {
          return c.estoqueStatus || "disponivel";
        }
      }
    }
    const prod = (window.SITE_DATA.catalogo || []).find((p) => String(p.id) === String(itemCaixa.itemId || dbId));
    return prod?.estoqueStatus || "disponivel";
  }

  async function enviarPedidoParaWhatsApp() {
    const { whatsapp } = window.SITE_DATA.loja;
    if (state.itensCaixa.length === 0) {
      mostrarToast("Adicione pelo menos 1 item ao seu pedido antes de enviar!", "warning");
      return;
    }

    const itensEsgotadosNoCarrinho = state.itensCaixa.filter((it) => obterStatusEstoqueAtualItemCaixa(it) === "esgotado");
    if (itensEsgotadosNoCarrinho.length > 0) {
      const nomes = itensEsgotadosNoCarrinho.map((x) => x.nome).slice(0, 3).join(", ");
      mostrarToast(`Remova o(s) item(ns) esgotado(s) do carrinho antes de solicitar orçamento: ${nomes}.`, "warning");
      atualizarCaixaLateral();
      return;
    }

    const chkSide = document.getElementById("chk-cart-precisa-nf");
    const chkDrawer = document.getElementById("chk-drawer-precisa-nf");
    const precisaNf = Boolean(
      (chkSide && chkSide.checked) ||
      (chkDrawer && chkDrawer.checked) ||
      state.precisaNotaFiscalPedido ||
      state.clienteLogado?.precisaNotaFiscal
    );
    state.precisaNotaFiscalPedido = precisaNf;

    let linhasCliente = [];
    let pedidoTag = "";

    // 1. Se o cliente estiver logado, anexa os dados conhecidos ao pedido e salva no histórico
    if (state.clienteLogado) {
      const c = state.clienteLogado;
      if (c.precisaNotaFiscal !== precisaNf) {
        c.precisaNotaFiscal = precisaNf;
        salvarClienteLocal(c);
      }

      // Salva automaticamente o pedido no histórico do cliente
      const pedidoSalvo = await salvarPedidoOuOrcamentoCliente({
        enviadoWhatsApp: true,
        silencioso: true,
        precisaNotaFiscal: precisaNf
      });

      if (pedidoSalvo && pedidoSalvo.id) {
        pedidoTag = `\n*Cód. Pedido:* ${pedidoSalvo.id}`;
      }

      const enderecoStr = formatarEnderecoCompletoCliente(c);
      linhasCliente = [
        `\n\n📋 *DADOS DO CLIENTE (CADASTRO):*`,
        `• *Nome do Titular:* ${c.nome}`,
        c.cpf ? `• *CPF:* ${formatarCpf(c.cpf)}` : (c.cnpjCpf ? `• *CPF:* ${c.cnpjCpf}` : ""),
        c.cnpj ? `• *CNPJ da Empresa:* ${formatarCnpj(c.cnpj)}` : "",
        c.razaoSocial ? `• *Razão Social:* ${c.razaoSocial}` : "",
        c.nomeFantasia ? `• *Nome Fantasia:* ${c.nomeFantasia}` : "",
        c.inscricaoEstadual ? `• *Inscrição Estadual:* ${c.inscricaoEstadual}` : "",
        c.whatsapp ? `• *WhatsApp:* ${c.whatsapp}` : "",
        c.email ? `• *E-mail:* ${c.email}` : "",
        enderecoStr ? `• *Endereço Completo:* ${enderecoStr}` : ""
      ].filter(Boolean);
    } else {
      // 2. Cliente Sem Cadastro: pedido rápido e direto sem bloqueio ou burocracia
      linhasCliente = [
        `\n\n⚡ *ATENDIMENTO RÁPIDO (SEM CADASTRO):*`,
        `• Pedido montado diretamente pelo catálogo online`,
        `• Por favor, confirme a disponibilidade e a chave PIX para pagamento.`
      ];
    }

    const totalKgFil = calcularTotalKgFilamentos();
    const valorTotalEstimado = state.itensCaixa.reduce(
      (acc, item) => acc + Number(item.precoUnitario || 0) * item.qtd,
      0
    );
    const temSobConsulta = state.itensCaixa.some((i) => Number(i.precoUnitario || 0) === 0);

    const linhas = state.itensCaixa.map((i) => {
      const precoStr =
        i.precoUnitario > 0
          ? ` — *${formatarMoedaBR(i.precoUnitario * i.qtd)}*`
          : ` — *(Valor sob consulta)*`;
      return `• ${i.qtd}x *${i.nome}* (${i.detalhe1} | ${i.detalhe2})${precoStr}`;
    });

    const resumoPeso =
      totalKgFil > 0 ? `\n*Total de Filamentos:* ${totalKgFil} kg` : "";
    const resumoValor =
      valorTotalEstimado > 0
        ? `\n*Total Estimado:* ${formatarMoedaBR(valorTotalEstimado)}${temSobConsulta ? " (+ itens sob consulta)" : ""}`
        : "";

    const fraseNotaFiscal = precisaNf
      ? (state.clienteLogado
        ? `\n\n🧾 *SOLICITAÇÃO DE NOTA FISCAL:* Preciso da emissão de Nota Fiscal (NF-e) para este pedido com os dados informados acima.`
        : `\n\n🧾 *SOLICITAÇÃO DE NOTA FISCAL:* Gostaria de solicitar Nota Fiscal (NF-e). Enviarei os dados fiscais (CPF/CNPJ) neste chat.`)
      : "";

    const msg = encodeURIComponent(
      `Olá *Loja SJ 3D*! Montei meu pedido no catálogo do site:\n\n` +
      `🛒 *ITENS ESCOLHIDOS:*\n` +
      `${linhas.join("\n")}${resumoPeso}${resumoValor}${pedidoTag}` +
      `${linhasCliente.join("\n")}` +
      `${fraseNotaFiscal}\n\n` +
      `Gostaria de confirmar a disponibilidade e finalizar a compra!`
    );

    window.open(`https://wa.me/${whatsapp}?text=${msg}`, "_blank");
    fecharGavetaPedido();
    const vipUrl = window.SJ_SITE_CHROME?.obterLinkComunidadeVip?.() || window.SITE_DATA?.loja?.comunidadeVipUrl;
    mostrarToast("🚀 Pedido enviado para o WhatsApp! Receba novidades e cupons no grupo VIP.", "success", vipUrl ? {
      acaoTexto: "Entrar no grupo →",
      onClick: () => window.open(vipUrl, "_blank", "noopener")
    } : undefined);
  }

  // Retorna a configuração atualizada do Banner Promocional (editável via /admin)
  function obterConfigBannerPromocao() {
    const padrao = {
      ativo: true,
      exibirBannerSecaoImpressoras: true,
      exibirCuponsCarrinho: true,
      estilo: "sorteio",
      badge: "🔥 BLACK SJ 3D • GRANDE SORTEIO",
      dataSorteio: "SORTEIO: 20 DE DEZEMBRO (DOMINGO) • LIVE AO VIVO",
      tituloKicker: "REVENDA AUTORIZADA OFICIAL",
      tituloPrincipal: "SORTEIO <em>BAMBU LAB A1 MINI</em>",
      subtituloPremio: "+ KIT COM 4 KG DE FILAMENTOS INCLUSO",
      precoDestaque: "A CADA FILAMENTO = 1 CUPOM • A CADA IMPRESSORA = 10 CUPONS",
      imagemFundo: "assets/produtos/banner-sorteio-natal-wide.jpg",
      btn1Texto: "Garantir Meus Cupons no WhatsApp →",
      btn1Url:
        "https://wa.me/5544991351318?text=Ol%C3%A1%20Loja%20SJ%203D!%20Vi%20o%20banner%20no%20site%20e%20quero%20garantir%20meus%20cupons%20para%20o%20Sorteio%20A1%20Mini%20do%20dia%2020%20de%20Dezembro!",
      btn2Texto: "Seguir @lojasj3d",
      btn2Url: "https://www.instagram.com/lojasj3d/",
      vipBannerAtivo: true,
      vipBannerDesktopImg: "assets/banners/desktop/comunidade-vip.png",
      vipBannerDesktopWebp: "assets/banners/desktop/comunidade-vip.webp",
      vipBannerMobileImg: "assets/banners/mobile/comunidade-vip.png",
      vipBannerMobileWebp: "assets/banners/mobile/comunidade-vip.webp",
      vipBannerBadge: "Comunidade Loja SJ",
      vipBannerTitulo: "Comunidade Loja SJ — Sua conexão com o universo 3D",
      vipBannerSubtitulo: "Tudo em um só lugar: suporte e dúvidas, promoções da loja, novidades e lançamentos",
      vipBannerBtnTexto: "Entrar na Comunidade",
      regrasCards: [
        {
          tag: "CUPONS GRÁTIS",
          titulo: "Retirada Grátis no Showroom",
          texto:
            'Visite a loja física em Umuarama, siga o Instagram <a href="https://www.instagram.com/lojasj3d/" target="_blank" rel="noopener" class="raffle-insta-link">@lojasj3d</a> e retire até <strong>3 cupons gratuitos por CPF</strong>, sem precisar comprar nada!'
        },
        {
          tag: "FILAMENTOS & PEÇAS",
          titulo: "1 Cupom a cada R$ 60 em Compras",
          texto:
            "A cada <strong>R$ 60 gastos</strong> em filamentos, peças de reposição ou serviços na Loja SJ 3D você ganha <strong>1 cupom na urna</strong>."
        },
        {
          tag: "IMPRESSORAS 3D",
          titulo: "10 Cupons Imediatos",
          texto:
            "Na compra de <strong>qualquer impressora Bambu Lab ou Snapmaker</strong> você garante <strong>10 cupons na hora</strong> na urna!"
        }
      ]
    };
    const salvo = (window.SITE_DATA && window.SITE_DATA.bannerPromocao) || {};
    return {
      ...padrao,
      ...salvo,
      regrasCards:
        Array.isArray(salvo.regrasCards) && salvo.regrasCards.length > 0
          ? salvo.regrasCards
          : padrao.regrasCards
    };
  }

  function gerarEstiloBgBannerPromocao(imagemFundo) {
    const imgTrim = String(imagemFundo || "").trim();
    if (!imgTrim || imgTrim === "assets/produtos/banner-sorteio-natal-wide.jpg") {
      return "";
    }
    const urlSegura = imgTrim.replace(/'/g, "\\'").replace(/"/g, "%22");
    return `background: linear-gradient(90deg, rgba(10, 8, 8, 0.74) 0%, rgba(10, 8, 8, 0.52) 45%, rgba(10, 8, 8, 0.08) 68%, rgba(10, 8, 8, 0) 100%), url('${urlSegura}') center / cover no-repeat;`;
  }

  function gerarResumoCurtoSorteio(b) {
    if (b.estilo === "promocao" && b.precoDestaque) {
      return b.precoDestaque;
    }
    return "🎟️ 10 cupons na compra de Impressora 3D • 1 cupom a cada R$ 60 • +3 cupons grátis na loja física";
  }

  function abrirModalRegrasSorteio() {
    const modal = document.getElementById("modal-raffle-rules");
    const badgesEl = document.getElementById("raffle-modal-badges");
    const bodyEl = document.getElementById("raffle-modal-dynamic-body");
    if (!modal || !bodyEl) return;

    const b = obterConfigBannerPromocao();
    const btn1HrefModal = sanitizarUrlSegura(
      b.btn1Url,
      "https://wa.me/5544991351318?text=Ol%C3%A1%20Loja%20SJ%203D!%20Vi%20o%20banner%20do%20site%20e%20quero%20mais%20informa%C3%A7%C3%B5es%20sobre%20o%20Sorteio%20da%20Bambu%20Lab%20A1%20Mini!"
    );
    if (badgesEl) {
      badgesEl.innerHTML = `
        ${b.badge ? `<span class="raffle-pill-orange">${escaparHtml(b.badge)}</span>` : ""}
        ${b.dataSorteio ? `<span class="raffle-pill-date">📅 ${escaparHtml(b.dataSorteio)}</span>` : ""}
      `;
    }

    const cards = Array.isArray(b.regrasCards) && b.regrasCards.length > 0 ? b.regrasCards : [];

    bodyEl.innerHTML = `
      <div class="raffle-modal-hero-summary">
        ${b.tituloKicker ? `<span class="raffle-modal-kicker">${escaparHtml(b.tituloKicker)}</span>` : ""}
        <h2 id="raffle-modal-title" class="raffle-modal-main-title">${sanitizarHtmlBasico(b.tituloPrincipal || "SORTEIO <em>BAMBU LAB A1 MINI</em>")}</h2>
        ${b.subtituloPremio ? `<p class="raffle-modal-subtitle">${escaparHtml(b.subtituloPremio)}</p>` : ""}
        <p class="raffle-modal-desc">Participe do sorteio oficial de fim de ano da Loja SJ 3D! O sorteio da impressora Bambu Lab A1 Mini lacrada com kit de 4 kg de filamentos será transmitido ao vivo no dia <strong>20 de Dezembro de 2026</strong> pelo Instagram oficial <strong>@lojasj3d</strong>.</p>
      </div>

      ${cards.length > 0
        ? `
        <div class="raffle-modal-section-label">COMO PARTICIPAR E GARANTIR SEUS CUPONS:</div>
        <div class="raffle-modal-rules-grid">
          ${cards
          .map(
            (rc, i) => {
              const tagLimpa = String(rc.tag || "").replace(/^[0-9️⃣\s]+/u, "").trim();
              return `
              <div class="raffle-modal-rule-card">
                <div class="raffle-modal-rule-top">
                  <span class="raffle-modal-step-num">${i + 1}</span>
                  <span class="raffle-modal-rule-tag">${escaparHtml(tagLimpa || `ETAPA ${i + 1}`)}</span>
                </div>
                <strong>${escaparHtml(rc.titulo || "")}</strong>
                <p>${escaparHtml(rc.texto || "")}</p>
              </div>
            `;
            }
          )
          .join("")}
        </div>
      `
        : b.precoDestaque
          ? `<div class="raffle-modal-price-highlight">${escaparHtml(b.precoDestaque)}</div>`
          : ""
      }

      <div class="raffle-modal-store-box">
        <div class="raffle-modal-store-info">
          <span class="raffle-modal-store-badge">📍 SHOWROOM &amp; BALCÃO DE RETIRADA EM UMUARAMA - PR</span>
          <strong>Avenida Portugal, 6759 — Zona I-A • Umuarama / PR</strong>
          <p class="raffle-modal-store-desc">Passe em nossa loja física, conheça as impressoras Bambu Lab e Snapmaker ao vivo, veja o mostruário físico com +80 cores de filamentos e retire seus <strong>3 cupons gratuitos</strong> (1 retirada por CPF seguindo <strong>@lojasj3d</strong> no Instagram).</p>
        </div>
        <div class="raffle-modal-store-links">
          <a href="https://www.instagram.com/lojasj3d/" target="_blank" rel="noopener" class="sj-social-logo-btn instagram" title="Instagram @lojasj3d" aria-label="Instagram Loja SJ 3D">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line></svg>
          </a>
          <a href="https://wa.me/5544991351318" target="_blank" rel="noopener" class="sj-social-logo-btn whatsapp" title="WhatsApp (44) 99135-1318" aria-label="WhatsApp Loja SJ 3D">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
          </a>
          <a href="https://share.google/0WwPhjFx69b3V9sU1" target="_blank" rel="noopener" class="sj-social-logo-btn maps" title="Localização no Google Maps" aria-label="Google Maps Loja SJ 3D">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
          </a>
          <a href="https://www.facebook.com/lojasj3d" target="_blank" rel="noopener" class="sj-social-logo-btn facebook" title="Facebook /lojasj3d" aria-label="Facebook Loja SJ 3D">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"></path></svg>
          </a>
        </div>
      </div>

      <!-- SEÇÃO EXPLICATIVA: COMO GARANTIR CUPONS NO WHATSAPP -->
      <div class="raffle-modal-action-card">
        <div class="raffle-modal-action-header">
          <span class="raffle-modal-action-badge">✅ CANAL OFICIAL DE VALIDAÇÃO DE CUPONS</span>
          <h3>Como Garantir Seus Cupons no WhatsApp?</h3>
          <p>Tanto para compras feitas no site quanto na loja física, nossa equipe faz o registro oficial dos seus cupons e os deposita diretamente na urna lacrada.</p>
        </div>

        <div class="raffle-modal-info-points">
          <div class="raffle-info-point">
            <span class="point-icon">⚡</span>
            <div>
              <strong>1. Envie seu Comprovante</strong>
              <span>Após fazer seu pedido no site ou na loja, envie uma mensagem com o número do pedido ou foto do comprovante.</span>
            </div>
          </div>
          <div class="raffle-info-point">
            <span class="point-icon">🗳️</span>
            <div>
              <strong>2. Depósito Físico na Urna</strong>
              <span>Seus cupons são impressos e preenchidos com seu nome, telefone e CPF, e depositados na urna do showroom.</span>
            </div>
          </div>
          <div class="raffle-info-point">
            <span class="point-icon">📱</span>
            <div>
              <strong>3. Sorteio ao Vivo</strong>
              <span>Acompanhe a transmissão no dia <strong>20/12/2026</strong> em live no Instagram <strong>@lojasj3d</strong>.</span>
            </div>
          </div>
        </div>

        <a
          href="${escaparHtml(btn1HrefModal)}"
          target="_blank"
          rel="noopener noreferrer"
          class="btn-raffle-whatsapp-large"
        >
          <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
          <span>Garantir Meus Cupons no WhatsApp →</span>
        </a>
      </div>

      <div class="raffle-modal-footer-clean">
        <button type="button" class="raffle-modal-btn-done" id="btn-raffle-modal-entendi">
          Fechar Janela
        </button>
      </div>
    `;

    bodyEl.querySelector("#btn-raffle-modal-entendi")?.addEventListener("click", fecharModalRegrasSorteio);

    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function fecharModalRegrasSorteio() {
    const modal = document.getElementById("modal-raffle-rules");
    if (!modal) return;
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  document.getElementById("btn-close-raffle-modal")?.addEventListener("click", fecharModalRegrasSorteio);
  document.getElementById("modal-raffle-rules")?.addEventListener("click", (e) => {
    if (e.target.id === "modal-raffle-rules") fecharModalRegrasSorteio();
  });
  document.addEventListener("click", (e) => {
    const btnSaibaMais = e.target.closest("[data-open-raffle-modal]");
    if (btnSaibaMais) {
      e.preventDefault();
      abrirModalRegrasSorteio();
    }
  });

  // =========================================================================
  // SISTEMA DO CLIENTE & MINHA CONTA — LOJA SJ 3D (PORTAL, FAVORITOS E CUPONS)
  // =========================================================================

  // Inicialização do estado do cliente a partir do LocalStorage
  function carregarClienteSalvo() {
    try {
      const c = localStorage.getItem("sj_cliente_ativo_v1");
      if (c) state.clienteLogado = JSON.parse(c);
      const fav = localStorage.getItem("sj_cliente_favoritos_v1");
      if (fav) state.favoritos = JSON.parse(fav);
      if (!Array.isArray(state.favoritos)) state.favoritos = [];
    } catch (_) { }
  }
  carregarClienteSalvo();

  function salvarClienteLocal(cliente) {
    state.clienteLogado = cliente;
    if (cliente) {
      localStorage.setItem("sj_cliente_ativo_v1", JSON.stringify(cliente));
      if (window.SJ_DB?.clientes?.salvar) {
        try {
          window.SJ_DB.clientes.salvar(cliente);
        } catch (_) { }
      }
      if (typeof cliente.precisaNotaFiscal === "boolean" && typeof state.precisaNotaFiscalPedido !== "boolean") {
        state.precisaNotaFiscalPedido = cliente.precisaNotaFiscal;
      }
      if (state.acaoPendenteAposLogin) {
        const pend = state.acaoPendenteAposLogin;
        const precisaNf = Boolean(pend.precisaNotaFiscal || state.precisaNotaFiscalPedido || cliente.precisaNotaFiscal);
        const validacao = validarDadosCliente(cliente, precisaNf);
        if (validacao.valido) {
          state.acaoPendenteAposLogin = null;
          setTimeout(() => {
            if (pend.tipo === "enviar_whatsapp") {
              enviarPedidoParaWhatsApp();
            } else if (pend.tipo === "guardar_pedido") {
              salvarPedidoOuOrcamentoCliente({ enviadoWhatsApp: pend.enviadoWhatsApp });
            }
          }, 350);
        }
      }
    } else {
      localStorage.removeItem("sj_cliente_ativo_v1");
    }
    atualizarBotaoHeaderConta();
    sincronizarStatusNotaFiscalCarrinho();
    atualizarCaixaLateral();
  }

  function salvarFavoritosLocal() {
    localStorage.setItem("sj_cliente_favoritos_v1", JSON.stringify(state.favoritos));
    atualizarBadgeFavoritos();
  }

  const PENDING_STORE_ACTION_KEY = "sj_pending_store_action_v1";
  let storefrontRealtimeSub = null;

  function ehPaginaAdminAtual() {
    return window.location.pathname.includes("admin") || Boolean(document.getElementById("admin-standalone-app"));
  }

  function redirecionarParaLoginComAcao(action, productId) {
    const returnTo = `${window.location.pathname || "/"}${window.location.search || ""}${window.location.hash || ""}`;
    try {
      sessionStorage.setItem(PENDING_STORE_ACTION_KEY, JSON.stringify({ action, productId, returnTo }));
    } catch (_) { }
    const url = `/conta?action=${encodeURIComponent(action)}&productId=${encodeURIComponent(productId)}&returnTo=${encodeURIComponent(returnTo)}`;
    window.location.href = url;
  }

  async function sincronizarClienteLojaSupabase() {
    if (ehPaginaAdminAtual() || !window.SJ_SUPABASE?.auth) return;
    try {
      const sessao = await window.SJ_SUPABASE.auth.obterSessao();
      if (!sessao?.user) {
        state.supabaseStoreUser = null;
        state.favoritos = [];
        state.supabaseCartMap = {};
        atualizarBadgeFavoritos();
        atualizarBotaoHeaderConta();
        sincronizarContadoresCarrinhoUI(0);
        atualizarSteppersInlineNoDom();
        sincronizarCoracoesNaTela();
        return;
      }

      const resPerfil = await window.SJ_SUPABASE.profiles?.obterMeuPerfil?.();
      const perfil = resPerfil?.perfil;
      state.supabaseStoreUser = {
        id: sessao.user.id,
        nome: perfil?.nome || sessao.user.user_metadata?.nome || sessao.user.user_metadata?.name || sessao.user.email.split("@")[0],
        email: sessao.user.email,
        role: perfil?.role || "customer"
      };
      atualizarBotaoHeaderConta();

      // Carrega Favoritos do banco (public.favorites)
      if (window.SJ_SUPABASE.favorites) {
        const resFav = await window.SJ_SUPABASE.favorites.listarMeus();
        if (resFav?.sucesso) {
          state.favoritos = (resFav.dados || []).map((f) => f.product_id);
          atualizarBadgeFavoritos();
          sincronizarCoracoesNaTela();
        }
      }

      // Carrega Carrinho do banco (public.cart_items)
      if (window.SJ_SUPABASE.cart) {
        const resCart = await window.SJ_SUPABASE.cart.listarMeu();
        if (resCart?.sucesso) {
          const mapa = {};
          let totalQtd = 0;
          (resCart.dados || []).forEach((it) => {
            const q = Number(it.quantity) || 1;
            totalQtd += q;
            if (it.product_id) {
              mapa[it.product_id] = { quantity: q, itemId: it.id };
            }
          });
          state.supabaseCartMap = mapa;
          sincronizarContadoresCarrinhoUI(totalQtd);
          atualizarSteppersInlineNoDom();
        }
      }

      // Assina Realtime em favoritos e carrinho do usuário
      if (!storefrontRealtimeSub) {
        storefrontRealtimeSub = true;
        window.SJ_SUPABASE?.favorites?.assinarRealtime?.(() => sincronizarClienteLojaSupabase());
        window.SJ_SUPABASE?.cart?.assinarRealtime?.(() => sincronizarClienteLojaSupabase());
      }
    } catch (_) { }
  }

  function sincronizarContadoresCarrinhoUI(totalUnidades) {
    const qtd = Math.max(0, Number(totalUnidades) || 0);
    const topBagBadge = document.getElementById("cart-count-badge");
    if (topBagBadge) topBagBadge.textContent = String(qtd);

    const mbCartBadge = document.getElementById("mobile-bottom-cart-badge");
    if (mbCartBadge) {
      mbCartBadge.textContent = String(qtd);
      mbCartBadge.style.display = qtd > 0 ? "inline-flex" : "none";
    }

    const miniCart = document.getElementById("sj-mobile-mini-cart");
    const miniCartText = document.getElementById("sj-mobile-mini-cart-text");
    if (miniCart && miniCartText) {
      const emLojaPublica = !ehPaginaAdminAtual();
      miniCart.style.display = emLojaPublica && qtd > 0 ? "inline-flex" : "none";
      miniCartText.textContent = `${qtd} ${qtd === 1 ? "item" : "itens"}`;
    }
  }

  function obterQtdNoCarrinhoProduto(dbProductId) {
    if (!dbProductId) return 0;
    if (!ehPaginaAdminAtual() && window.SJ_SUPABASE?.cart) {
      return Number(state.supabaseCartMap?.[dbProductId]?.quantity || 0);
    }
    return state.itensCaixa
      .filter((i) => i.id === dbProductId || i.dbProductId === dbProductId)
      .reduce((acc, i) => acc + (Number(i.qtd) || 0), 0);
  }

  function atualizarSteppersInlineNoDom() {
    document.querySelectorAll("[data-cart-action-wrap]").forEach((wrap) => {
      const dbId = wrap.dataset.cartActionWrap || "";
      const esgotado = wrap.dataset.isEsgotado === "1";
      const sobConsulta = wrap.dataset.isConsulta === "1";
      if (esgotado || sobConsulta) return;

      const qtd = obterQtdNoCarrinhoProduto(dbId);
      const addBtn = wrap.querySelector("[data-action-role='add']");
      const stepper = wrap.querySelector("[data-action-role='stepper']");
      const qtySpan = wrap.querySelector("[data-stepper-qty]");
      if (addBtn && stepper && qtySpan) {
        if (qtd > 0) {
          addBtn.style.display = "none";
          stepper.style.display = "inline-flex";
          qtySpan.textContent = String(qtd);
        } else {
          addBtn.style.display = "inline-flex";
          stepper.style.display = "none";
          qtySpan.textContent = "0";
        }
      }
    });
  }

  async function alterarQuantidadeStepperProduto(dbProductId, delta, itemId, corIdx, marca) {
    if (!dbProductId || !delta) return;
    if (!ehPaginaAdminAtual() && window.SJ_SUPABASE?.auth && window.SJ_SUPABASE?.cart) {
      const sessao = await window.SJ_SUPABASE.auth.obterSessao();
      if (!sessao?.user) {
        mostrarToast("🔐 Entre ou crie sua conta para gerenciar seu carrinho!", "info");
        setTimeout(() => redirecionarParaLoginComAcao("cart", dbProductId), 350);
        return;
      }

      const atual = Number(state.supabaseCartMap?.[dbProductId]?.quantity || 0);
      const novaQtd = atual + delta;
      const res = novaQtd <= 0
        ? await window.SJ_SUPABASE.cart.remover(dbProductId)
        : atual === 0 && delta > 0
          ? await window.SJ_SUPABASE.cart.adicionar(dbProductId, delta)
          : await window.SJ_SUPABASE.cart.atualizarQuantidade(dbProductId, novaQtd);

      if (!res?.sucesso) {
        mostrarToast(`⚠️ ${escaparHtml(res?.mensagem || "Não foi possível atualizar a quantidade.")}`, "warning");
        return;
      }

      const listaAtual = await window.SJ_SUPABASE.cart.listarMeu();
      if (listaAtual?.sucesso) {
        const mapa = {};
        let totalUnidades = 0;
        (listaAtual.dados || []).forEach((it) => {
          const q = Number(it.quantity) || 1;
          totalUnidades += q;
          if (it.product_id) mapa[it.product_id] = { quantity: q, itemId: it.id };
        });
        state.supabaseCartMap = mapa;
        sincronizarContadoresCarrinhoUI(totalUnidades);
        atualizarSteppersInlineNoDom();
      }
      return;
    }

    // Fallback modo vendedor/local
    const item = window.SITE_DATA.catalogo.find((i) => i.id === (itemId || dbProductId));
    if (!item) return;
    if (delta > 0) {
      const isBambu = marca === "Bambu Lab";
      let corObj = null;
      if (item.tipoFilamento && typeof corIdx === "number" && corIdx >= 0) {
        const paleta = obterPaletaPorChave(item.usaCoresDinamicas, isBambu) || [];
        corObj = paleta[corIdx] || null;
      }
      const apresentacao = item.tipoFilamento
        ? (isBambu ? ((corObj?.nome || "").toLowerCase().includes("refil") ? "1KG Refil RFID" : "1KG Carretel RFID") : "1KG")
        : (item.select1Opcoes?.[0] || "Padrão");
      adicionarItemNaCaixa(item.id, null, { marca: marca || item.marca, detalhe1: apresentacao, corObj, qtd: delta, dbProductId });
    }
  }

  function abrirDialogoNativo(dialogId, htmlConteudo, onBind) {
    const dlg = document.getElementById(dialogId);
    if (!dlg || typeof dlg.showModal !== "function") return;
    dlg.innerHTML = htmlConteudo;

    if (!dlg.dataset.lightDismissWired) {
      dlg.dataset.lightDismissWired = "1";
      // Fallback para navegadores sem suporte a <dialog closedby="any">
      if (!("closedBy" in HTMLDialogElement.prototype)) {
        let downOutside = false;
        dlg.addEventListener("pointerdown", (e) => {
          if (e.target !== dlg) {
            downOutside = false;
            return;
          }
          const rect = dlg.getBoundingClientRect();
          downOutside = e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom;
        });
        dlg.addEventListener("pointerup", (e) => {
          if (!downOutside || e.target !== dlg) return;
          const rect = dlg.getBoundingClientRect();
          const upOutside = e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom;
          downOutside = false;
          if (upOutside) dlg.close();
        });
      }
    }

    dlg.querySelectorAll("[data-close-native-dialog]").forEach((btn) => {
      btn.addEventListener("click", () => dlg.close());
    });
    if (typeof onBind === "function") onBind(dlg);
    if (!dlg.open) dlg.showModal();
  }

  function sincronizarCoracoesNaTela() {
    document.querySelectorAll("[data-toggle-fav]").forEach((btn) => {
      const itemId = btn.dataset.toggleFav;
      const fav = isFavorito(itemId);
      btn.classList.toggle("active", fav);
      const svg = btn.querySelector("svg");
      if (svg) {
        svg.setAttribute("fill", fav ? "#f04e23" : "none");
        svg.setAttribute("stroke", fav ? "#f04e23" : "#71717a");
      }
    });
  }

  function isFavorito(itemId) {
    return Array.isArray(state.favoritos) && state.favoritos.includes(itemId);
  }

  async function toggleFavorito(itemId) {
    if (!itemId) return;

    // Na loja pública, exige usuário autenticado no Supabase para salvar no banco (public.favorites)
    if (!ehPaginaAdminAtual() && window.SJ_SUPABASE?.auth && window.SJ_SUPABASE?.favorites) {
      const sessao = await window.SJ_SUPABASE.auth.obterSessao();
      if (!sessao?.user) {
        mostrarToast("🔐 Entre ou crie sua conta para salvar favoritos no seu perfil!", "info");
        setTimeout(() => redirecionarParaLoginComAcao("fav", itemId), 350);
        return;
      }

      const res = await window.SJ_SUPABASE.favorites.alternar(itemId);
      if (!res?.sucesso) {
        mostrarToast(`⚠️ ${escaparHtml(res?.mensagem || "Não foi possível atualizar seus favoritos.")}`, "warning");
        return;
      }

      const adicionado = Boolean(res.favoritado);
      if (!Array.isArray(state.favoritos)) state.favoritos = [];
      if (adicionado) {
        if (!state.favoritos.includes(itemId)) state.favoritos.unshift(itemId);
        mostrarToast("❤️ Salvo nos seus Favoritos!", "success", {
          acaoTexto: "Ver Favoritos →",
          onClick: () => { window.location.href = "/conta?aba=favoritos"; }
        });
      } else {
        state.favoritos = state.favoritos.filter((x) => x !== itemId);
        mostrarToast("Item removido dos seus Favoritos.", "info");
      }
      atualizarBadgeFavoritos();
      sincronizarCoracoesNaTela();
      return;
    }

    if (!Array.isArray(state.favoritos)) state.favoritos = [];
    const idx = state.favoritos.indexOf(itemId);
    let adicionado = false;

    if (idx >= 0) {
      state.favoritos.splice(idx, 1);
      mostrarToastNotificacao("Item removido dos seus Favoritos.", "info");
    } else {
      state.favoritos.unshift(itemId);
      adicionado = true;
      mostrarToastNotificacao("❤️ Produto salvo nos seus Favoritos!", "sucesso");
    }

    salvarFavoritosLocal();

    document.querySelectorAll(`[data-toggle-fav="${itemId}"]`).forEach((btn) => {
      btn.classList.toggle("active", adicionado);
      const svg = btn.querySelector("svg");
      if (svg) {
        svg.setAttribute("fill", adicionado ? "#f04e23" : "none");
        svg.setAttribute("stroke", adicionado ? "#f04e23" : "#71717a");
      }
    });
  }

  function atualizarBadgeFavoritos() {
    const total = (state.favoritos || []).length;
    ["fav-count-badge", "mobile-bottom-fav-badge"].forEach((id) => {
      const badge = document.getElementById(id);
      if (!badge) return;
      badge.textContent = total;
      badge.style.display = total > 0 ? "inline-flex" : "none";
    });
  }

  function atualizarBotaoHeaderConta() {
    const btnText = document.getElementById("header-account-btn-text");
    const btn = document.getElementById("header-account-btn");
    const pop = document.getElementById("store-user-popover");
    const popName = document.getElementById("store-popover-user-name");
    const popEmail = document.getElementById("store-popover-user-email");
    const popAdmin = document.getElementById("store-popover-admin-link");
    if (!btnText || !btn) return;

    const usuarioAtivo = state.supabaseStoreUser || state.clienteLogado;
    if (usuarioAtivo) {
      const primeiroNome = (usuarioAtivo.nome || "Conta").split(" ")[0];
      btnText.textContent = `Olá, ${primeiroNome}`;
      btn.classList.add("logged-in");
      btn.title = `Minha Conta (${usuarioAtivo.nome || usuarioAtivo.email})`;
      if (popName) popName.textContent = usuarioAtivo.nome || "Minha Conta";
      if (popEmail) popEmail.textContent = usuarioAtivo.email || "—";
      if (popAdmin) {
        const papel = String(usuarioAtivo.role || "").toLowerCase();
        popAdmin.style.display = (papel === "admin" || papel === "staff") ? "flex" : "none";
      }
    } else {
      btnText.textContent = "Entrar";
      btn.classList.remove("logged-in");
      btn.title = "Acessar Minha Conta / Cadastrar";
      if (pop) pop.classList.remove("is-open");
      btn.setAttribute("aria-expanded", "false");
      if (popAdmin) popAdmin.style.display = "none";
    }
  }

  function aplicarMascaraTelefone(input) {
    if (!input) return;
    input.addEventListener("input", () => {
      let v = input.value.replace(/\D/g, "");
      if (v.length > 11) v = v.slice(0, 11);
      if (v.length > 10) {
        input.value = `(${v.slice(0, 2)}) ${v.slice(2, 7)}-${v.slice(7)}`;
      } else if (v.length > 6) {
        input.value = `(${v.slice(0, 2)}) ${v.slice(2, 6)}-${v.slice(6)}`;
      } else if (v.length > 2) {
        input.value = `(${v.slice(0, 2)}) ${v.slice(2)}`;
      } else if (v.length > 0) {
        input.value = `(${v}`;
      } else {
        input.value = "";
      }
    });
  }

  function atualizarFeedbackVisualCpfCnpj(input, forcarExibicaoIncompleto = false) {
    if (!input) return;
    const containerField = input.closest(".auth-field") || input.parentElement;
    const visualBox = input.closest(".auth-input-wrap") || input;

    let feedbackEl = containerField?.querySelector(".cpf-cnpj-live-feedback");
    if (!feedbackEl && containerField) {
      feedbackEl = document.createElement("small");
      feedbackEl.className = "cpf-cnpj-live-feedback";
      feedbackEl.style.display = "none";
      feedbackEl.style.fontSize = "0.75rem";
      feedbackEl.style.fontWeight = "700";
      feedbackEl.style.marginTop = "5px";
      feedbackEl.style.lineHeight = "1.3";
      containerField.appendChild(feedbackEl);
    }

    const digitos = String(input.value || "").replace(/\D/g, "");
    if (!digitos) {
      visualBox.style.borderColor = "";
      visualBox.style.backgroundColor = "";
      input.setCustomValidity?.("");
      if (feedbackEl) feedbackEl.style.display = "none";
      return;
    }

    // Valida imediatamente a partir de 11 dígitos (CPF ou CNPJ) ou quando o usuário sai do campo (blur/submit)
    if (digitos.length >= 11 || forcarExibicaoIncompleto) {
      const check = validarDocumentoCpfOuCnpj(digitos);
      if (check.valido) {
        visualBox.style.borderColor = "#16a34a";
        visualBox.style.backgroundColor = "#f0fdf4";
        input.setCustomValidity?.("");
        if (feedbackEl) {
          feedbackEl.style.display = "block";
          feedbackEl.style.color = "#15803d";
          feedbackEl.textContent = check.mensagem;
        }
      } else {
        visualBox.style.borderColor = "#dc2626";
        visualBox.style.backgroundColor = "#fef2f2";
        input.setCustomValidity?.(check.mensagem.replace(/^❌\s*/, ""));
        if (feedbackEl) {
          feedbackEl.style.display = "block";
          feedbackEl.style.color = "#dc2626";
          feedbackEl.textContent = check.mensagem;
        }
      }
    } else {
      visualBox.style.borderColor = "";
      visualBox.style.backgroundColor = "";
      input.setCustomValidity?.("");
      if (feedbackEl) feedbackEl.style.display = "none";
    }
  }

  function aplicarMascaraCpfCnpj(input) {
    if (!input) return;
    input.addEventListener("input", () => {
      let v = input.value.replace(/\D/g, "");
      if (v.length > 14) v = v.slice(0, 14);
      if (v.length > 11) {
        // CNPJ
        input.value = `${v.slice(0, 2)}.${v.slice(2, 5)}.${v.slice(5, 8)}/${v.slice(8, 12)}-${v.slice(12)}`;
      } else if (v.length > 9) {
        // CPF
        input.value = `${v.slice(0, 3)}.${v.slice(3, 6)}.${v.slice(6, 9)}-${v.slice(9)}`;
      } else if (v.length > 6) {
        input.value = `${v.slice(0, 3)}.${v.slice(3, 6)}.${v.slice(6)}`;
      } else if (v.length > 3) {
        input.value = `${v.slice(0, 3)}.${v.slice(3)}`;
      } else {
        input.value = v;
      }
      atualizarFeedbackVisualCpfCnpj(input, false);
    });

    input.addEventListener("blur", () => {
      atualizarFeedbackVisualCpfCnpj(input, true);
    });
  }

  // =========================================================================
  // CONSULTA PÚBLICA DE CNPJ NA RECEITA FEDERAL (BRASILAPI + MINHARECEITA)
  // =========================================================================
  async function consultarCnpjReceita(cnpjRaw) {
    const digitos = String(cnpjRaw || "").replace(/\D/g, "");
    if (digitos.length !== 14) {
      throw new Error("CNPJ incompleto (informe os 14 números).");
    }

    if (!validarCnpjOficial(digitos)) {
      throw new Error("CNPJ inválido (dígitos verificadores incorretos).");
    }

    // Provedor Primário: BrasilAPI (Rápido, dados oficiais da RFB, CORS aberto)
    try {
      const resp = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${digitos}`);
      if (resp.ok) {
        const d = await resp.json();
        const cepFmt = d.cep ? (String(d.cep).length === 8 ? `${String(d.cep).slice(0, 5)}-${String(d.cep).slice(5)}` : String(d.cep)) : "";
        const telFmt = d.ddd_telefone_1 ? (d.ddd_telefone_1.length === 10 ? `(${d.ddd_telefone_1.slice(0, 2)}) ${d.ddd_telefone_1.slice(2, 6)}-${d.ddd_telefone_1.slice(6)}` : `(${d.ddd_telefone_1.slice(0, 2)}) ${d.ddd_telefone_1.slice(2, 7)}-${d.ddd_telefone_1.slice(7)}`) : "";
        const tipoLog = d.descricao_tipo_de_logradouro ? `${d.descricao_tipo_de_logradouro} ` : "";
        return {
          sucesso: true,
          cnpj: d.cnpj || digitos,
          razaoSocial: d.razao_social || "",
          nomeFantasia: d.nome_fantasia || d.razao_social || "",
          situacao: d.descricao_situacao_cadastral || "ATIVA",
          cep: cepFmt,
          logradouro: `${tipoLog}${d.logradouro || ""}`.trim(),
          numero: d.numero || "",
          complemento: d.complemento || "",
          bairro: d.bairro || "",
          cidade: d.municipio || "",
          uf: (d.uf || "").toUpperCase(),
          telefone: telFmt,
          email: d.email || ""
        };
      }
    } catch (e) {
      console.warn("BrasilAPI falhou, tentando fallback MinhaReceita...", e);
    }

    // Provedor Secundário: MinhaReceita (Fallback gratuito e aberto)
    try {
      const resp2 = await fetch(`https://minhareceita.org/${digitos}`);
      if (resp2.ok) {
        const d2 = await resp2.json();
        const cepFmt2 = d2.cep ? (String(d2.cep).length === 8 ? `${String(d2.cep).slice(0, 5)}-${String(d2.cep).slice(5)}` : String(d2.cep)) : "";
        const tipoLog2 = d2.descricao_tipo_de_logradouro ? `${d2.descricao_tipo_de_logradouro} ` : "";
        return {
          sucesso: true,
          cnpj: d2.cnpj || digitos,
          razaoSocial: d2.razao_social || "",
          nomeFantasia: d2.nome_fantasia || d2.razao_social || "",
          situacao: d2.descricao_situacao_cadastral || "ATIVA",
          cep: cepFmt2,
          logradouro: `${tipoLog2}${d2.logradouro || ""}`.trim(),
          numero: d2.numero || "",
          complemento: d2.complemento || "",
          bairro: d2.bairro || "",
          cidade: d2.municipio || "",
          uf: (d2.uf || "").toUpperCase(),
          telefone: d2.ddd_telefone_1 || "",
          email: d2.email || ""
        };
      }
    } catch (e2) {
      console.warn("MinhaReceita falhou...", e2);
    }

    throw new Error("Não foi possível localizar os dados deste CNPJ na Receita Federal. Você pode preencher os campos manualmente.");
  }

  function atualizarFeedbackVisualCpf(input, forcarExibicao = false) {
    if (!input) return;
    const containerField = input.closest(".auth-field") || input.parentElement;
    const visualBox = input.closest(".auth-input-wrap") || input;

    let feedbackEl = containerField?.querySelector(".cpf-live-feedback");
    if (!feedbackEl && containerField) {
      feedbackEl = document.createElement("small");
      feedbackEl.className = "cpf-live-feedback";
      feedbackEl.style.display = "none";
      feedbackEl.style.fontSize = "0.75rem";
      feedbackEl.style.fontWeight = "700";
      feedbackEl.style.marginTop = "5px";
      feedbackEl.style.lineHeight = "1.3";
      containerField.appendChild(feedbackEl);
    }

    const digitos = String(input.value || "").replace(/\D/g, "");
    if (!digitos) {
      visualBox.style.borderColor = "";
      visualBox.style.backgroundColor = "";
      input.setCustomValidity?.("");
      if (feedbackEl) feedbackEl.style.display = "none";
      return;
    }

    if (digitos.length === 11 || (forcarExibicao && digitos.length > 0)) {
      const ok = digitos.length === 11 && validarCpfOficial(digitos);
      if (ok) {
        visualBox.style.borderColor = "#16a34a";
        visualBox.style.backgroundColor = "#f0fdf4";
        input.setCustomValidity?.("");
        if (feedbackEl) {
          feedbackEl.style.display = "block";
          feedbackEl.style.color = "#15803d";
          feedbackEl.textContent = "✓ CPF válido";
        }
      } else {
        visualBox.style.borderColor = "#dc2626";
        visualBox.style.backgroundColor = "#fef2f2";
        input.setCustomValidity?.("CPF inválido");
        if (feedbackEl) {
          feedbackEl.style.display = "block";
          feedbackEl.style.color = "#dc2626";
          feedbackEl.textContent = digitos.length === 11 ? "❌ CPF inválido (verifique os números digitados)" : "❌ CPF incompleto (digite os 11 números)";
        }
      }
    } else {
      visualBox.style.borderColor = "";
      visualBox.style.backgroundColor = "";
      input.setCustomValidity?.("");
      if (feedbackEl) feedbackEl.style.display = "none";
    }
  }

  function aplicarMascaraCpfApenas(input) {
    if (!input) return;
    input.addEventListener("input", () => {
      let v = input.value.replace(/\D/g, "");
      if (v.length > 11) v = v.slice(0, 11);
      if (v.length > 9) {
        input.value = `${v.slice(0, 3)}.${v.slice(3, 6)}.${v.slice(6, 9)}-${v.slice(9)}`;
      } else if (v.length > 6) {
        input.value = `${v.slice(0, 3)}.${v.slice(3, 6)}.${v.slice(6)}`;
      } else if (v.length > 3) {
        input.value = `${v.slice(0, 3)}.${v.slice(3)}`;
      } else {
        input.value = v;
      }
      atualizarFeedbackVisualCpf(input, false);
    });

    input.addEventListener("blur", () => {
      atualizarFeedbackVisualCpf(input, true);
    });
  }

  function aplicarMascaraCnpjComAutoBusca(input, aoCompletarCnpj = null, btnBuscaManual = null, statusEl = null, spinnerEl = null) {
    if (!input) return;

    const formatar = () => {
      let v = input.value.replace(/\D/g, "");
      if (v.length > 14) v = v.slice(0, 14);
      if (v.length > 12) {
        input.value = `${v.slice(0, 2)}.${v.slice(2, 5)}.${v.slice(5, 8)}/${v.slice(8, 12)}-${v.slice(12)}`;
      } else if (v.length > 8) {
        input.value = `${v.slice(0, 2)}.${v.slice(2, 5)}.${v.slice(5, 8)}/${v.slice(8)}`;
      } else if (v.length > 5) {
        input.value = `${v.slice(0, 2)}.${v.slice(2, 5)}.${v.slice(5)}`;
      } else if (v.length > 2) {
        input.value = `${v.slice(0, 2)}.${v.slice(2)}`;
      } else {
        input.value = v;
      }
      return v;
    };

    let debounceTimer = null;
    let buscandoCnpj = false;

    const executarBusca = async (forcar = false) => {
      const digitos = input.value.replace(/\D/g, "");
      if (digitos.length !== 14) {
        if (forcar) {
          if (statusEl) {
            statusEl.style.display = "block";
            statusEl.style.background = "#FEF2F2";
            statusEl.style.color = "#991B1B";
            statusEl.style.border = "1px solid #FECACA";
            statusEl.innerHTML = "⚠️ Digite os 14 números do CNPJ para buscar.";
          }
        }
        return;
      }

      if (buscandoCnpj) return;
      buscandoCnpj = true;

      if (spinnerEl) spinnerEl.style.display = "inline-block";
      if (btnBuscaManual) {
        btnBuscaManual.disabled = true;
        btnBuscaManual.textContent = "Buscando...";
      }
      if (statusEl) {
        statusEl.style.display = "block";
        statusEl.style.background = "#EFF6FF";
        statusEl.style.color = "#1D4ED8";
        statusEl.style.border = "1px solid #BFDBFE";
        statusEl.innerHTML = "⏳ <strong>Consultando Receita Federal e dados da empresa na internet...</strong>";
      }

      try {
        const dados = await consultarCnpjReceita(digitos);
        if (spinnerEl) spinnerEl.style.display = "none";
        if (statusEl) {
          statusEl.style.display = "block";
          statusEl.style.background = "#ECFDF5";
          statusEl.style.color = "#065F46";
          statusEl.style.border = "1px solid #A7F3D0";
          const fantasiaTxt = dados.nomeFantasia && dados.nomeFantasia !== dados.razaoSocial ? ` (${escaparHtml(dados.nomeFantasia)})` : "";
          statusEl.innerHTML = `✅ <strong>${escaparHtml(dados.razaoSocial)}</strong>${fantasiaTxt} • <em>Situação: ${escaparHtml(dados.situacao)}</em><br /><small style="color:#047857;">Endereço, Razão Social e dados fiscais preenchidos automaticamente!</small>`;
        }
        if (typeof aoCompletarCnpj === "function") {
          aoCompletarCnpj(dados);
        }
      } catch (err) {
        if (spinnerEl) spinnerEl.style.display = "none";
        if (statusEl) {
          statusEl.style.display = "block";
          statusEl.style.background = "#FEF2F2";
          statusEl.style.color = "#991B1B";
          statusEl.style.border = "1px solid #FECACA";
          statusEl.innerHTML = `⚠️ ${escaparHtml(err.message)}`;
        }
      } finally {
        buscandoCnpj = false;
        if (btnBuscaManual) {
          btnBuscaManual.disabled = false;
          btnBuscaManual.textContent = "🔍 Buscar CNPJ";
        }
      }
    };

    input.addEventListener("input", () => {
      const digitos = formatar();
      clearTimeout(debounceTimer);
      if (digitos.length === 14) {
        debounceTimer = setTimeout(() => executarBusca(false), 350);
      }
    });

    btnBuscaManual?.addEventListener("click", () => {
      formatar();
      executarBusca(true);
    });
  }

  function aplicarMascaraCep(input, aoCompletarCep = null) {
    if (!input) return;
    input.addEventListener("input", async () => {
      let v = input.value.replace(/\D/g, "");
      if (v.length > 8) v = v.slice(0, 8);
      if (v.length > 5) {
        input.value = `${v.slice(0, 5)}-${v.slice(5)}`;
      } else {
        input.value = v;
      }

      if (v.length === 8 && typeof aoCompletarCep === "function") {
        try {
          const r = await fetch(`https://viacep.com.br/ws/${v}/json/`);
          if (r.ok) {
            const dados = await r.json();
            if (dados && !dados.erro) {
              aoCompletarCep(dados);
            }
          }
        } catch (_) { }
      }
    });
  }

  function buscarDadosClienteSalvoPorEmail(email) {
    if (!email) return null;
    const emailLimpo = String(email).trim().toLowerCase();
    const lista = window.SJ_DB?.clientes?.listar?.() || [];
    return lista.find((c) => String(c.email || "").trim().toLowerCase() === emailLimpo) || null;
  }

  // =========================================================================
  // MODAL POP-UP DE AUTENTICAÇÃO DO CLIENTE (LOGIN / CADASTRO / GOOGLE / NF-E)
  // =========================================================================

  function abrirModalAuthCliente(abaInicial = "login", opcoes = {}) {
    const modal = document.getElementById("modal-client-auth");
    if (!modal) return;

    alternarAbaAuthCliente(abaInicial, opcoes);

    modal.style.display = "flex";
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";

    if (window.history && window.history.pushState) {
      const hashAtual = abaInicial === "signup" ? "#cadastro" : (abaInicial === "login" ? "#login" : "#cadastro");
      if (window.location.hash !== hashAtual) {
        window.history.pushState({ modal: "auth", aba: abaInicial }, "", hashAtual);
      }
    }
  }

  function fecharModalAuthCliente() {
    const modal = document.getElementById("modal-client-auth");
    if (!modal) return;
    modal.style.display = "none";
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";

    if (window.history && window.history.replaceState) {
      if (window.location.hash === "#cadastro" || window.location.hash === "#login") {
        const hashRetorno = state.categoriaMenu && state.categoriaMenu !== "home"
          ? `#${state.categoriaMenu}`
          : "#home";
        window.history.replaceState({ view: "cat", cat: state.categoriaMenu || "home" }, "", hashRetorno);
      }
    }
  }

  function abrirModalPoliticaPrivacidade() {
    const modal = document.getElementById("modal-privacy-policy");
    if (!modal) return;
    modal.style.display = "flex";
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function fecharModalPoliticaPrivacidade() {
    const modal = document.getElementById("modal-privacy-policy");
    if (!modal) return;
    modal.style.display = "none";
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  const lgpdModalState = {
    challengeToken: "",
    turnstileSiteKey: null,
    turnstileWidgetId: null
  };

  async function inicializarDesafioLgpdModal() {
    if (!window.SJ_SUPABASE?.direitosTitular?.obterDesafio) return;
    const des = await window.SJ_SUPABASE.direitosTitular.obterDesafio();
    lgpdModalState.challengeToken = des?.lgpdChallengeToken || "";
    lgpdModalState.turnstileSiteKey = des?.turnstileSiteKey || null;

    const tsContainer = document.getElementById("lgpd-turnstile-container");
    const humanLabel = document.getElementById("lgpd-human-check-label");
    if (lgpdModalState.turnstileSiteKey && tsContainer && humanLabel) {
      tsContainer.style.display = "block";
      humanLabel.style.display = "none";
      const renderWidget = () => {
        if (window.turnstile && tsContainer) {
          const fallbackCheckbox = () => {
            lgpdModalState.turnstileSiteKey = null;
            lgpdModalState.turnstileWidgetId = null;
            tsContainer.style.display = "none";
            humanLabel.style.display = "flex";
          };
          if (lgpdModalState.turnstileWidgetId === null) {
            try {
              lgpdModalState.turnstileWidgetId = window.turnstile.render(tsContainer, {
                sitekey: lgpdModalState.turnstileSiteKey,
                theme: "light",
                "error-callback": fallbackCheckbox
              });
            } catch (_) {
              fallbackCheckbox();
            }
          } else {
            window.turnstile.reset(lgpdModalState.turnstileWidgetId);
          }
        }
      };
      if (!window.turnstile) {
        if (!document.getElementById("cf-turnstile-script")) {
          const s = document.createElement("script");
          s.id = "cf-turnstile-script";
          s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
          s.async = true;
          s.onload = renderWidget;
          document.head.appendChild(s);
        }
      } else {
        renderWidget();
      }
    } else if (tsContainer && humanLabel) {
      tsContainer.style.display = "none";
      humanLabel.style.display = "flex";
    }
  }

  async function preencherDadosLogadoLgpd() {
    const inpNome = document.getElementById("lgpd-input-nome");
    const inpEmail = document.getElementById("lgpd-input-email");
    if (!inpNome || !inpEmail) return;

    let nomeLogado = "";
    let emailLogado = "";

    if (window.SJ_SUPABASE?.auth?.obterSessao) {
      try {
        const sessao = await window.SJ_SUPABASE.auth.obterSessao();
        if (sessao?.user?.email) {
          emailLogado = sessao.user.email;
          nomeLogado = sessao.user.user_metadata?.nome || sessao.user.user_metadata?.full_name || "";
          if (window.SJ_SUPABASE?.profiles?.obterMeuPerfil) {
            const pRes = await window.SJ_SUPABASE.profiles.obterMeuPerfil();
            if (pRes?.perfil?.nome || pRes?.perfil?.razao_social) {
              nomeLogado = pRes.perfil.razao_social || pRes.perfil.nome;
            }
          }
        }
      } catch (_) { }
    } else if (state.usuarioGoogle?.email) {
      emailLogado = state.usuarioGoogle.email;
      nomeLogado = state.usuarioGoogle.nome || "";
    }

    if (emailLogado) {
      inpEmail.value = emailLogado;
      inpEmail.readOnly = true;
      if (nomeLogado && !inpNome.value.trim()) {
        inpNome.value = nomeLogado;
      }
    } else {
      inpEmail.readOnly = false;
    }
  }

  function abrirModalLgpdSolicitacao() {
    const modal = document.getElementById("modal-lgpd-titular-request");
    if (!modal) return;

    const form = document.getElementById("form-lgpd-solicitacao");
    const paneConsulta = document.getElementById("pane-lgpd-consultar");
    const confirmScreen = document.getElementById("lgpd-confirm-screen");
    const tabsBar = document.getElementById("lgpd-modal-tabs");
    const tabNova = document.getElementById("tab-lgpd-nova-solic");
    const tabCons = document.getElementById("tab-lgpd-consultar-solic");
    const fb = document.getElementById("lgpd-form-feedback");
    const fbCons = document.getElementById("lgpd-consulta-feedback");

    if (tabsBar) tabsBar.style.display = "inline-grid";
    tabNova?.classList.add("active");
    tabNova?.setAttribute("aria-selected", "true");
    tabCons?.classList.remove("active");
    tabCons?.setAttribute("aria-selected", "false");
    if (form) form.hidden = false;
    if (paneConsulta) paneConsulta.hidden = true;
    if (confirmScreen) confirmScreen.hidden = true;
    if (fb) fb.hidden = true;
    if (fbCons) fbCons.hidden = true;

    const checkedRadio = form?.querySelector('input[name="tipo_solicitacao"]:checked');
    const fiscalNotice = document.getElementById("lgpd-fiscal-notice");
    if (fiscalNotice) fiscalNotice.hidden = checkedRadio?.value !== "eliminacao_dados";

    preencherDadosLogadoLgpd();
    inicializarDesafioLgpdModal();

    if (typeof modal.showModal === "function") {
      if (!modal.open) modal.showModal();
    } else {
      modal.setAttribute("open", "");
      modal.style.display = "flex";
    }
  }

  function fecharModalLgpdSolicitacao() {
    const modal = document.getElementById("modal-lgpd-titular-request");
    if (!modal) return;
    if (typeof modal.close === "function") {
      if (modal.open) modal.close();
    } else {
      modal.removeAttribute("open");
      modal.style.display = "none";
    }
  }

  // ==========================================================================
  // GESTÃO DE COOKIES E CONSENTIMENTO LGPD (ART. 8º E 9º)
  // ==========================================================================
  const COOKIE_CONSENT_KEY = "sj_cookies_consent_v1";

  function obterConsentimentoCookies() {
    try {
      const raw = localStorage.getItem(COOKIE_CONSENT_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function aplicarPreferenciasCookies(consent) {
    if (!consent) return;
    window.SJ_COOKIES = {
      preferencias: consent,
      podeExecutar: (categoria) => {
        if (categoria === "essenciais") return true;
        return !!consent[categoria];
      }
    };
    try {
      window.dispatchEvent(new CustomEvent("sj_cookies_updated", { detail: consent }));
    } catch (_) { }
  }

  async function salvarConsentimentoCookies(prefs = {}) {
    const consent = {
      essenciais: true, // Sempre obrigatório para login/carrinho/segurança
      funcionais: Boolean(prefs.funcionais),
      analiticos: Boolean(prefs.analiticos),
      marketing: Boolean(prefs.marketing),
      versao: "2026.1",
      data_hora: new Date().toISOString()
    };

    try {
      localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify(consent));
    } catch (e) {
      console.warn("Não foi possível salvar cookies no localStorage:", e);
    }

    // Ocultar banner e fechar modal
    const banner = document.getElementById("cookie-consent-banner");
    if (banner) banner.style.display = "none";
    fecharModalPreferenciasCookies();

    // Ativar preferências globais
    aplicarPreferenciasCookies(consent);

    // Registro comprobatório assíncrono no banco de consentimentos (se online)
    try {
      if (window.SJ_SUPABASE?.consentimentos?.registrar) {
        window.SJ_SUPABASE.consentimentos.registrar({
          finalidade: "cookies_preferencias",
          status: "concedido",
          versao_termo: "v1.0-2026",
          canal: "banner_cookies"
        }).catch(() => { });
      }
    } catch (_) { }

    mostrarToast("Preferências de privacidade e cookies salvas com sucesso!", "success");
  }

  function abrirModalPreferenciasCookies() {
    const modal = document.getElementById("modal-cookie-preferences");
    if (!modal) return;
    const consent = obterConsentimentoCookies() || {
      essenciais: true,
      funcionais: true,
      analiticos: false,
      marketing: false
    };

    const chkFunc = document.getElementById("chk-cookie-funcionais");
    const chkAnalit = document.getElementById("chk-cookie-analiticos");
    const chkMkt = document.getElementById("chk-cookie-marketing");

    if (chkFunc) chkFunc.checked = Boolean(consent.funcionais);
    if (chkAnalit) chkAnalit.checked = Boolean(consent.analiticos);
    if (chkMkt) chkMkt.checked = Boolean(consent.marketing);

    modal.style.display = "flex";
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function fecharModalPreferenciasCookies() {
    const modal = document.getElementById("modal-cookie-preferences");
    if (!modal) return;
    modal.style.display = "none";
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  function alternarAbaAuthCliente(aba, opcoes = {}) {
    const tabLogin = document.getElementById("tab-client-login");
    const tabSignup = document.getElementById("tab-client-signup");
    const formLogin = document.getElementById("form-client-login");
    const formSignup = document.getElementById("form-client-signup");
    const formComplete = document.getElementById("form-client-complete");
    const btnGoogle = document.getElementById("btn-google-client-login");
    const divider = document.getElementById("client-auth-divider");
    const tabsWrap = document.getElementById("client-auth-tabs-wrap");
    const title = document.getElementById("client-auth-title");
    const desc = document.getElementById("client-auth-desc");

    if (aba === "complete") {
      if (btnGoogle) btnGoogle.style.display = "none";
      if (divider) divider.style.display = "none";
      if (tabsWrap) tabsWrap.style.display = "none";
      if (formLogin) formLogin.style.display = "none";
      if (formSignup) formSignup.style.display = "none";
      if (formComplete) formComplete.style.display = "flex";

      const c = state.clienteLogado || {};
      const precisaNf = Boolean(
        opcoes.preMarcarNf ||
        state.precisaNotaFiscalPedido ||
        c.precisaNotaFiscal
      );

      if (title) {
        title.textContent = "Completar Meu Cadastro de Cliente";
      }
      if (desc) {
        desc.textContent = "Preencha seus dados obrigatórios para aprovar seu cadastro e finalizar seus pedidos.";
      }

      const banner = document.getElementById("complete-profile-banner");
      if (banner) {
        banner.innerHTML = opcoes.mensagemTopo
          ? `<strong>${escaparHtml(opcoes.mensagemTopo)}</strong>`
          : `<strong>✅ Conta conectada (${escaparHtml(c.email || c.nome || "Cliente")})!</strong> Complete os campos obrigatórios abaixo para aprovar seu cadastro.`;
      }

      if (formComplete) {
        const setVal = (name, val) => {
          const el = formComplete.querySelector(`input[name="${name}"]`);
          if (el && val != null && val !== "") el.value = val;
        };

        const docLimpo = String(c.cpf || c.cnpjCpf || "").replace(/\D/g, "");
        let cpfVal = "";
        let cnpjVal = String(c.cnpj || "").replace(/\D/g, "");
        if (docLimpo.length === 11) {
          cpfVal = formatarCpf(docLimpo);
        } else if (docLimpo.length === 14 && !cnpjVal) {
          cnpjVal = docLimpo;
        }

        setVal("comp_nome", c.nome || "");
        setVal("comp_whatsapp", c.whatsapp || "");
        setVal("comp_cpf", cpfVal);
        setVal("comp_email", c.email || "");
        setVal("comp_cnpj", cnpjVal ? formatarCnpj(cnpjVal) : "");
        setVal("comp_razao_social", c.razaoSocial || (cnpjVal ? c.nome || "" : ""));
        setVal("comp_nome_fantasia", c.nomeFantasia || "");
        setVal("comp_cep", c.cep || "");
        setVal("comp_ie", c.inscricaoEstadual || "");
        setVal("comp_logradouro", c.logradouro || "");
        setVal("comp_numero", c.numero || "");
        setVal("comp_bairro", c.bairro || "");
        setVal("comp_complemento", c.complemento || "");
        setVal("comp_cidade", c.cidade || "Umuarama");
        setVal("comp_uf", c.uf || "PR");

        const temEmpresa = Boolean(precisaNf || cnpjVal);
        const chkCompNf = document.getElementById("chk-complete-precisa-nf");
        const wrapCompNf = document.getElementById("complete-nf-fields-wrap");
        if (chkCompNf) chkCompNf.checked = temEmpresa;
        if (wrapCompNf) wrapCompNf.style.display = temEmpresa ? "flex" : "none";

        const btnSubComp = document.getElementById("btn-submit-client-complete");
        if (btnSubComp) {
          btnSubComp.innerHTML =
            state.acaoPendenteAposLogin?.tipo === "enviar_whatsapp"
              ? `<span>✅ Aprovar Cadastro & Enviar Pedido no WhatsApp</span>`
              : `<span>✅ Salvar & Aprovar Meu Cadastro</span>`;
        }
      }
      return;
    }

    if (btnGoogle) btnGoogle.style.display = "flex";
    if (divider) divider.style.display = "flex";
    if (tabsWrap) tabsWrap.style.display = "grid";
    if (formComplete) formComplete.style.display = "none";

    if (aba === "signup") {
      tabSignup?.classList.add("active");
      tabLogin?.classList.remove("active");
      if (formSignup) formSignup.style.display = "flex";
      if (formLogin) formLogin.style.display = "none";
      if (title) title.textContent = "Criar Minha Conta no Clube SJ";
      if (desc) desc.textContent = "Preencha seus dados abaixo para criar sua conta e acompanhar seus pedidos.";

      const chkSignupNf = document.getElementById("chk-signup-precisa-nf");
      const wrapSignupNf = document.getElementById("signup-nf-fields-wrap");
      const preMarcar = Boolean(opcoes.preMarcarNf || state.precisaNotaFiscalPedido);
      if (chkSignupNf && preMarcar) {
        chkSignupNf.checked = true;
      }
      if (wrapSignupNf && chkSignupNf) {
        wrapSignupNf.style.display = chkSignupNf.checked ? "flex" : "none";
      }
    } else {
      tabLogin?.classList.add("active");
      tabSignup?.classList.remove("active");
      if (formLogin) formLogin.style.display = "flex";
      if (formSignup) formSignup.style.display = "none";
      if (title) title.textContent = "Entrar na Minha Conta";
      if (desc) desc.textContent = "Acesse seus favoritos, histórico de compras e seus cupons.";
    }
  }

  function configurarModalAuthCliente() {
    const tabLogin = document.getElementById("tab-client-login");
    const tabSignup = document.getElementById("tab-client-signup");
    const formLogin = document.getElementById("form-client-login");
    const formSignup = document.getElementById("form-client-signup");
    const formComplete = document.getElementById("form-client-complete");
    const btnGoogle = document.getElementById("btn-google-client-login");
    const btnClose = document.getElementById("close-client-auth-btn");
    const modal = document.getElementById("modal-client-auth");

    tabLogin?.addEventListener("click", () => {
      alternarAbaAuthCliente("login");
      if (window.history && window.history.replaceState) {
        window.history.replaceState({ modal: "auth", aba: "login" }, "", "#login");
      }
    });
    tabSignup?.addEventListener("click", () => {
      alternarAbaAuthCliente("signup");
      if (window.history && window.history.replaceState) {
        window.history.replaceState({ modal: "auth", aba: "signup" }, "", "#cadastro");
      }
    });
    btnClose?.addEventListener("click", fecharModalAuthCliente);
    modal?.addEventListener("click", (e) => {
      if (e.target.id === "modal-client-auth") fecharModalAuthCliente();
    });

    // Abertura / Fechamento da Política de Privacidade LGPD
    const btnOpenPrivacySignup = document.getElementById("btn-open-privacy-from-signup");
    const btnOpenPrivacyComp = document.getElementById("btn-open-privacy-from-complete");
    const footerPrivacyLink = document.getElementById("footer-privacy-link");
    const closePrivacyBtn = document.getElementById("close-privacy-policy-btn");
    const closePrivacyConfirm = document.getElementById("btn-close-privacy-policy-confirm");
    const modalPrivacy = document.getElementById("modal-privacy-policy");

    btnOpenPrivacySignup?.addEventListener("click", (e) => {
      e.preventDefault();
      abrirModalPoliticaPrivacidade();
    });
    btnOpenPrivacyComp?.addEventListener("click", (e) => {
      e.preventDefault();
      abrirModalPoliticaPrivacidade();
    });
    footerPrivacyLink?.addEventListener("click", (e) => {
      e.preventDefault();
      abrirModalPoliticaPrivacidade();
    });
    closePrivacyBtn?.addEventListener("click", fecharModalPoliticaPrivacidade);
    closePrivacyConfirm?.addEventListener("click", fecharModalPoliticaPrivacidade);
    modalPrivacy?.addEventListener("click", (e) => {
      if (e.target.id === "modal-privacy-policy") fecharModalPoliticaPrivacidade();
    });

    // Abertura / Fechamento do Canal de Direitos do Titular LGPD
    const footerLgpdLink = document.getElementById("footer-lgpd-request-link");
    const closeLgpdBtn = document.getElementById("close-lgpd-request-btn");
    const modalLgpd = document.getElementById("modal-lgpd-titular-request");
    const tabLgpdNova = document.getElementById("tab-lgpd-nova-solic");
    const tabLgpdConsultar = document.getElementById("tab-lgpd-consultar-solic");
    const formLgpdSolic = document.getElementById("form-lgpd-solicitacao");
    const paneLgpdConsultar = document.getElementById("pane-lgpd-consultar");
    const confirmScreenLgpd = document.getElementById("lgpd-confirm-screen");
    const inputBuscaProt = document.getElementById("input-lgpd-busca-protocolo");
    const inputBuscaEmail = document.getElementById("input-lgpd-busca-email");
    const resultadoConsultaProt = document.getElementById("lgpd-consulta-resultado");

    footerLgpdLink?.addEventListener("click", (e) => {
      e.preventDefault();
      abrirModalLgpdSolicitacao();
    });
    closeLgpdBtn?.addEventListener("click", fecharModalLgpdSolicitacao);
    document.getElementById("btn-cancel-lgpd-request")?.addEventListener("click", fecharModalLgpdSolicitacao);
    document.getElementById("btn-cancel-lgpd-consulta")?.addEventListener("click", fecharModalLgpdSolicitacao);
    document.getElementById("btn-lgpd-confirm-close")?.addEventListener("click", fecharModalLgpdSolicitacao);

    if (modalLgpd && !("closedBy" in HTMLDialogElement.prototype)) {
      let outDown = false;
      const foraDialog = (ev) => {
        const r = modalLgpd.getBoundingClientRect();
        return ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom;
      };
      modalLgpd.addEventListener("pointerdown", (ev) => { outDown = foraDialog(ev); });
      modalLgpd.addEventListener("pointerup", (ev) => {
        if (outDown && foraDialog(ev)) fecharModalLgpdSolicitacao();
      });
    }

    tabLgpdNova?.addEventListener("click", () => {
      tabLgpdNova.classList.add("active");
      tabLgpdNova.setAttribute("aria-selected", "true");
      tabLgpdConsultar?.classList.remove("active");
      tabLgpdConsultar?.setAttribute("aria-selected", "false");
      if (formLgpdSolic) formLgpdSolic.hidden = false;
      if (paneLgpdConsultar) paneLgpdConsultar.hidden = true;
      if (confirmScreenLgpd) confirmScreenLgpd.hidden = true;
    });

    tabLgpdConsultar?.addEventListener("click", () => {
      tabLgpdConsultar.classList.add("active");
      tabLgpdConsultar.setAttribute("aria-selected", "true");
      tabLgpdNova?.classList.remove("active");
      tabLgpdNova?.setAttribute("aria-selected", "false");
      if (formLgpdSolic) formLgpdSolic.hidden = true;
      if (paneLgpdConsultar) paneLgpdConsultar.hidden = false;
      if (confirmScreenLgpd) confirmScreenLgpd.hidden = true;
    });

    // Aviso fiscal condicional somente ao selecionar "Excluir meus dados"
    formLgpdSolic?.querySelectorAll('input[name="tipo_solicitacao"]').forEach((radio) => {
      radio.addEventListener("change", () => {
        const fiscalNotice = document.getElementById("lgpd-fiscal-notice");
        if (fiscalNotice) fiscalNotice.hidden = radio.value !== "eliminacao_dados";
      });
    });

    // Máscara leve de CPF/CNPJ opcional
    aplicarMascaraCpfCnpj(document.getElementById("lgpd-input-cpf"));

    // Envio do formulário de solicitação de direitos
    formLgpdSolic?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btnSubmit = document.getElementById("btn-submit-lgpd-request");
      const fbEl = document.getElementById("lgpd-form-feedback");
      const mostrarErroLgpd = (msg) => {
        if (fbEl) {
          fbEl.textContent = msg;
          fbEl.hidden = false;
        }
      };
      if (fbEl) fbEl.hidden = true;

      const nome = String(document.getElementById("lgpd-input-nome")?.value || "").trim();
      const email = String(document.getElementById("lgpd-input-email")?.value || "").trim().toLowerCase();
      const cpfRaw = String(document.getElementById("lgpd-input-cpf")?.value || "").trim();
      const tipo = formLgpdSolic.querySelector('input[name="tipo_solicitacao"]:checked')?.value || "acesso_dados";
      const detalhes = String(document.getElementById("lgpd-input-detalhes")?.value || "").trim();
      const websiteUrl = String(document.getElementById("lgpd-hp-website")?.value || "");
      const humanVerified = Boolean(document.getElementById("lgpd-human-checkbox")?.checked);
      const captchaToken = (window.turnstile && lgpdModalState.turnstileWidgetId !== null)
        ? (window.turnstile.getResponse(lgpdModalState.turnstileWidgetId) || "")
        : "";

      if (nome.length < 2) {
        mostrarErroLgpd("Informe seu nome completo.");
        document.getElementById("lgpd-input-nome")?.focus();
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        mostrarErroLgpd("Informe um e-mail válido.");
        document.getElementById("lgpd-input-email")?.focus();
        return;
      }
      if (lgpdModalState.turnstileSiteKey && !captchaToken) {
        mostrarErroLgpd("Confirme a verificação de segurança (CAPTCHA) antes de enviar.");
        return;
      }
      if (!lgpdModalState.turnstileSiteKey && !humanVerified) {
        mostrarErroLgpd("Marque a caixa de verificação de segurança para enviar.");
        document.getElementById("lgpd-human-checkbox")?.focus();
        return;
      }

      if (btnSubmit) {
        btnSubmit.disabled = true;
        btnSubmit.textContent = "Enviando...";
      }

      try {
        const res = await window.SJ_SUPABASE?.direitosTitular?.solicitar({
          nome,
          email,
          cpf: cpfRaw,
          tipo,
          detalhes,
          website_url: websiteUrl,
          humanVerified,
          challengeToken: lgpdModalState.challengeToken,
          captchaToken
        });

        if (!res || !res.sucesso) {
          mostrarErroLgpd(res?.mensagem || "Não foi possível enviar a solicitação. Tente novamente.");
          return;
        }

        const protocolo = res.protocolo;
        const dtPrazo = res.prazo_limite ? new Date(res.prazo_limite).toLocaleDateString("pt-BR") : "15 dias";

        const codeEl = document.getElementById("lgpd-confirm-protocol-code");
        const deadlineEl = document.getElementById("lgpd-confirm-deadline");
        const tabsBar = document.getElementById("lgpd-modal-tabs");
        if (codeEl) codeEl.textContent = protocolo;
        if (deadlineEl) deadlineEl.textContent = `Prazo de resposta: até ${dtPrazo}`;
        if (tabsBar) tabsBar.style.display = "none";
        formLgpdSolic.reset();
        const humanCb = document.getElementById("lgpd-human-checkbox");
        if (humanCb) humanCb.checked = false;
        formLgpdSolic.hidden = true;
        if (confirmScreenLgpd) confirmScreenLgpd.hidden = false;
      } catch (_) {
        mostrarErroLgpd("Erro de comunicação ao registrar sua solicitação.");
      } finally {
        if (btnSubmit) {
          btnSubmit.disabled = false;
          btnSubmit.textContent = "Enviar solicitação";
        }
      }
    });

    document.getElementById("btn-lgpd-copy-protocol")?.addEventListener("click", async () => {
      const code = document.getElementById("lgpd-confirm-protocol-code")?.textContent?.trim();
      const btnCopy = document.getElementById("btn-lgpd-copy-protocol");
      if (!code) return;
      try {
        await navigator.clipboard.writeText(code);
        if (btnCopy) {
          btnCopy.textContent = "Copiado";
          setTimeout(() => { btnCopy.textContent = "Copiar"; }, 2000);
        }
      } catch (_) { }
    });

    // Consulta de status de protocolo existente (exige protocolo + e-mail)
    paneLgpdConsultar?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const prot = String(inputBuscaProt?.value || "").trim().toUpperCase();
      const email = String(inputBuscaEmail?.value || "").trim().toLowerCase();
      const fbCons = document.getElementById("lgpd-consulta-feedback");
      const btnConsultarProt = document.getElementById("btn-consultar-protocolo-exec");
      if (fbCons) fbCons.hidden = true;
      if (resultadoConsultaProt) resultadoConsultaProt.hidden = true;

      if (!prot || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        if (fbCons) {
          fbCons.textContent = "Informe o número do protocolo e o e-mail usado na solicitação.";
          fbCons.hidden = false;
        }
        return;
      }

      if (btnConsultarProt) {
        btnConsultarProt.disabled = true;
        btnConsultarProt.textContent = "Consultando...";
      }

      try {
        const solic = await window.SJ_SUPABASE?.direitosTitular?.consultarProtocolo?.(prot, email);
        if (!solic) {
          if (fbCons) {
            fbCons.textContent = "Protocolo ou e-mail não encontrado.";
            fbCons.hidden = false;
          }
          return;
        }

        const statusMap = {
          recebida: { txt: "Recebida", cls: "is-neutral" },
          em_analise: { txt: "Em análise", cls: "is-yellow" },
          concluida: { txt: "Concluída", cls: "is-green" },
          negada_parcialmente: { txt: "Negada parcialmente", cls: "is-red" },
          rejeitada: { txt: "Recusada", cls: "is-red" },
          cancelada: { txt: "Cancelada", cls: "is-neutral" }
        };
        const stInfo = statusMap[solic.status] || statusMap.recebida;
        const tipoLabels = {
          acesso_dados: "Ver meus dados",
          correcao_dados: "Corrigir meus dados",
          eliminacao_dados: "Excluir meus dados",
          portabilidade_dados: "Levar meus dados",
          revogacao_consentimento: "Parar de receber comunicações",
          informacao_compartilhamento: "Compartilhamento com terceiros",
          outro: "Outro assunto"
        };
        const dataAbertura = solic.criado_em ? new Date(solic.criado_em).toLocaleDateString("pt-BR") : "—";
        const dataLimite = (solic.prazo_resposta || solic.prazo_limite) ? new Date(solic.prazo_resposta || solic.prazo_limite).toLocaleDateString("pt-BR") : "—";

        if (resultadoConsultaProt) {
          resultadoConsultaProt.hidden = false;
          resultadoConsultaProt.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:8px;">
              <strong style="font-family:ui-monospace, monospace;">${escaparHtml(solic.protocolo)}</strong>
              <span class="cms-status-pill ${stInfo.cls}">${escaparHtml(stInfo.txt)}</span>
            </div>
            <div style="display:grid; gap:4px; line-height:1.5; font-size:0.82rem; color:#475569;">
              <div><strong>Assunto:</strong> ${escaparHtml(tipoLabels[solic.tipo_solicitacao] || solic.tipo_solicitacao)}</div>
              <div><strong>Enviada em:</strong> ${escaparHtml(dataAbertura)} · <strong>Prazo limite:</strong> ${escaparHtml(dataLimite)}</div>
              ${solic.resposta_texto ? `
                <div style="margin-top:8px; padding:10px; background:#F0FDF4; border:1px solid #BBF7D0; border-radius:8px; color:#166534;">
                  <strong>Resposta da Loja SJ 3D:</strong><br />
                  ${escaparHtml(solic.resposta_texto)}
                </div>
              ` : `
                <div style="margin-top:6px; color:#64748b;">
                  Sua solicitação está dentro do prazo legal de 15 dias.
                </div>
              `}
            </div>
          `;
        }
      } catch (_) {
        if (fbCons) {
          fbCons.textContent = "Não foi possível consultar agora. Tente novamente em instantes.";
          fbCons.hidden = false;
        }
      } finally {
        if (btnConsultarProt) {
          btnConsultarProt.disabled = false;
          btnConsultarProt.textContent = "Consultar";
        }
      }
    });

    // Abre automaticamente se veio com ?lgpd=1 ou #modal-lgpd-titular-request
    try {
      const p = new URLSearchParams(window.location.search);
      if (p.get("lgpd") === "1" || window.location.hash === "#modal-lgpd-titular-request") {
        setTimeout(abrirModalLgpdSolicitacao, 150);
      }
    } catch (_) { }

    // ========================================================================
    // EVENTOS E INICIALIZAÇÃO DO BANNER E MODAL DE COOKIES LGPD
    // ========================================================================
    const bannerCookie = document.getElementById("cookie-consent-banner");
    const btnCookieAcceptAll = document.getElementById("btn-cookie-accept-all");
    const btnCookieRejectNonEssential = document.getElementById("btn-cookie-reject-nonessential");
    const btnCookieOpenCustomize = document.getElementById("btn-cookie-open-customize");
    const btnFooterCookiePref = document.getElementById("btn-footer-cookie-pref");
    const closeCookiePrefBtn = document.getElementById("close-cookie-pref-btn");
    const btnCookieRejectModal = document.getElementById("btn-cookie-reject-modal");
    const btnCookieSavePreferences = document.getElementById("btn-cookie-save-preferences");
    const modalCookiePref = document.getElementById("modal-cookie-preferences");

    btnCookieAcceptAll?.addEventListener("click", () => {
      salvarConsentimentoCookies({ funcionais: true, analiticos: true, marketing: true });
    });

    btnCookieRejectNonEssential?.addEventListener("click", () => {
      salvarConsentimentoCookies({ funcionais: false, analiticos: false, marketing: false });
    });

    btnCookieOpenCustomize?.addEventListener("click", () => {
      abrirModalPreferenciasCookies();
    });

    btnFooterCookiePref?.addEventListener("click", (e) => {
      e.preventDefault();
      abrirModalPreferenciasCookies();
    });

    closeCookiePrefBtn?.addEventListener("click", fecharModalPreferenciasCookies);

    btnCookieRejectModal?.addEventListener("click", () => {
      salvarConsentimentoCookies({ funcionais: false, analiticos: false, marketing: false });
    });

    btnCookieSavePreferences?.addEventListener("click", () => {
      const func = document.getElementById("chk-cookie-funcionais")?.checked;
      const analit = document.getElementById("chk-cookie-analiticos")?.checked;
      const mkt = document.getElementById("chk-cookie-marketing")?.checked;
      salvarConsentimentoCookies({ funcionais: func, analiticos: analit, marketing: mkt });
    });

    modalCookiePref?.addEventListener("click", (e) => {
      if (e.target.id === "modal-cookie-preferences") fecharModalPreferenciasCookies();
    });

    // Inicialização da verificação de consentimento de cookies
    const consentimentoExistente = obterConsentimentoCookies();
    if (consentimentoExistente) {
      aplicarPreferenciasCookies(consentimentoExistente);
    } else {
      setTimeout(() => {
        if (bannerCookie && !obterConsentimentoCookies()) {
          bannerCookie.style.display = "block";
        }
      }, 1200);
    }

    // Sincronizar checkboxes de Nota Fiscal no Carrinho Lateral e Gaveta
    const chkCartNf = document.getElementById("chk-cart-precisa-nf");
    const chkDrawerNf = document.getElementById("chk-drawer-precisa-nf");
    const aoAlternarNfCarrinho = (checked) => {
      state.precisaNotaFiscalPedido = Boolean(checked);
      if (state.clienteLogado) {
        state.clienteLogado.precisaNotaFiscal = Boolean(checked);
        localStorage.setItem("sj_cliente_ativo_v1", JSON.stringify(state.clienteLogado));
      }
      sincronizarStatusNotaFiscalCarrinho();
    };
    chkCartNf?.addEventListener("change", (e) => aoAlternarNfCarrinho(e.target.checked));
    chkDrawerNf?.addEventListener("change", (e) => aoAlternarNfCarrinho(e.target.checked));

    // Toggle dos campos de Nota Fiscal no Cadastro Local
    const chkSignupNf = document.getElementById("chk-signup-precisa-nf");
    const wrapSignupNf = document.getElementById("signup-nf-fields-wrap");
    chkSignupNf?.addEventListener("change", () => {
      if (wrapSignupNf) wrapSignupNf.style.display = chkSignupNf.checked ? "flex" : "none";
    });

    // Toggle dos campos de Nota Fiscal no Complemento de Cadastro
    const chkCompNf = document.getElementById("chk-complete-precisa-nf");
    const wrapCompNf = document.getElementById("complete-nf-fields-wrap");
    chkCompNf?.addEventListener("change", () => {
      if (wrapCompNf) wrapCompNf.style.display = chkCompNf.checked ? "flex" : "none";
    });

    // Máscaras nos campos de cadastro, busca automática de CEP (ViaCEP) e CNPJ (Receita Federal)
    if (formSignup) {
      aplicarMascaraTelefone(formSignup.querySelector('input[name="signup_whatsapp"]'));
      aplicarMascaraCpfApenas(formSignup.querySelector('input[name="signup_cpf"]'));
      aplicarMascaraCnpjComAutoBusca(
        formSignup.querySelector('input[name="signup_cnpj"]'),
        (dados) => {
          if (!dados) return;
          const razaoInp = formSignup.querySelector('input[name="signup_razao_social"]');
          const fantInp = formSignup.querySelector('input[name="signup_nome_fantasia"]');
          const cepInp = formSignup.querySelector('input[name="signup_cep"]');
          const logInp = formSignup.querySelector('input[name="signup_logradouro"]');
          const numInp = formSignup.querySelector('input[name="signup_numero"]');
          const baiInp = formSignup.querySelector('input[name="signup_bairro"]');
          const compInp = formSignup.querySelector('input[name="signup_complemento"]');
          const cidInp = formSignup.querySelector('input[name="signup_cidade"]');
          const ufInp = formSignup.querySelector('input[name="signup_uf"]');
          const zapInp = formSignup.querySelector('input[name="signup_whatsapp"]');

          if (razaoInp && dados.razao_social) razaoInp.value = dados.razao_social;
          if (fantInp && (dados.nome_fantasia || dados.razao_social)) fantInp.value = dados.nome_fantasia || dados.razao_social;
          if (cepInp && dados.cep) cepInp.value = formatarCep(dados.cep);
          if (logInp && dados.logradouro) {
            logInp.value = dados.descricao_tipo_de_logradouro
              ? `${dados.descricao_tipo_de_logradouro} ${dados.logradouro}`.trim()
              : dados.logradouro;
          }
          if (numInp && dados.numero) numInp.value = dados.numero;
          if (baiInp && dados.bairro) baiInp.value = dados.bairro;
          if (compInp && dados.complemento) compInp.value = dados.complemento;
          if (cidInp && dados.municipio) cidInp.value = dados.municipio;
          if (ufInp && dados.uf) ufInp.value = dados.uf;
          if (zapInp && !zapInp.value && dados.ddd_telefone_1) {
            zapInp.value = dados.ddd_telefone_1;
            aplicarMascaraTelefone(zapInp);
          }
        },
        document.getElementById("btn-buscar-cnpj-signup"),
        document.getElementById("status-cnpj-signup"),
        document.getElementById("spinner-cnpj-signup")
      );
      aplicarMascaraCep(formSignup.querySelector('input[name="signup_cep"]'), (dadosCep) => {
        const logInp = formSignup.querySelector('input[name="signup_logradouro"]');
        const baiInp = formSignup.querySelector('input[name="signup_bairro"]');
        const cidInp = formSignup.querySelector('input[name="signup_cidade"]');
        const ufInp = formSignup.querySelector('input[name="signup_uf"]');
        if (logInp && dadosCep.logradouro) logInp.value = dadosCep.logradouro;
        if (baiInp && dadosCep.bairro) baiInp.value = dadosCep.bairro;
        if (cidInp && dadosCep.localidade) cidInp.value = dadosCep.localidade;
        if (ufInp && dadosCep.uf) ufInp.value = dadosCep.uf;
      });
    }

    if (formComplete) {
      aplicarMascaraTelefone(formComplete.querySelector('input[name="comp_whatsapp"]'));
      aplicarMascaraCpfApenas(formComplete.querySelector('input[name="comp_cpf"]'));
      aplicarMascaraCnpjComAutoBusca(
        formComplete.querySelector('input[name="comp_cnpj"]'),
        (dados) => {
          if (!dados) return;
          const razaoInp = formComplete.querySelector('input[name="comp_razao_social"]');
          const fantInp = formComplete.querySelector('input[name="comp_nome_fantasia"]');
          const cepInp = formComplete.querySelector('input[name="comp_cep"]');
          const logInp = formComplete.querySelector('input[name="comp_logradouro"]');
          const numInp = formComplete.querySelector('input[name="comp_numero"]');
          const baiInp = formComplete.querySelector('input[name="comp_bairro"]');
          const compInp = formComplete.querySelector('input[name="comp_complemento"]');
          const cidInp = formComplete.querySelector('input[name="comp_cidade"]');
          const ufInp = formComplete.querySelector('input[name="comp_uf"]');
          const zapInp = formComplete.querySelector('input[name="comp_whatsapp"]');

          if (razaoInp && dados.razao_social) razaoInp.value = dados.razao_social;
          if (fantInp && (dados.nome_fantasia || dados.razao_social)) fantInp.value = dados.nome_fantasia || dados.razao_social;
          if (cepInp && dados.cep) cepInp.value = formatarCep(dados.cep);
          if (logInp && dados.logradouro) {
            logInp.value = dados.descricao_tipo_de_logradouro
              ? `${dados.descricao_tipo_de_logradouro} ${dados.logradouro}`.trim()
              : dados.logradouro;
          }
          if (numInp && dados.numero) numInp.value = dados.numero;
          if (baiInp && dados.bairro) baiInp.value = dados.bairro;
          if (compInp && dados.complemento) compInp.value = dados.complemento;
          if (cidInp && dados.municipio) cidInp.value = dados.municipio;
          if (ufInp && dados.uf) ufInp.value = dados.uf;
          if (zapInp && !zapInp.value && dados.ddd_telefone_1) {
            zapInp.value = dados.ddd_telefone_1;
            aplicarMascaraTelefone(zapInp);
          }
        },
        document.getElementById("btn-buscar-cnpj-comp"),
        document.getElementById("status-cnpj-comp"),
        document.getElementById("spinner-cnpj-comp")
      );
      aplicarMascaraCep(formComplete.querySelector('input[name="comp_cep"]'), (dadosCep) => {
        const logInp = formComplete.querySelector('input[name="comp_logradouro"]');
        const baiInp = formComplete.querySelector('input[name="comp_bairro"]');
        const cidInp = formComplete.querySelector('input[name="comp_cidade"]');
        const ufInp = formComplete.querySelector('input[name="comp_uf"]');
        if (logInp && dadosCep.logradouro) logInp.value = dadosCep.logradouro;
        if (baiInp && dadosCep.bairro) baiInp.value = dadosCep.bairro;
        if (cidInp && dadosCep.localidade) cidInp.value = dadosCep.localidade;
        if (ufInp && dadosCep.uf) ufInp.value = dadosCep.uf;
      });
    }

    // Login com Google (Oficial Supabase Auth com Fallback caso o provedor ou SDK não esteja ativo)
    btnGoogle?.addEventListener("click", async () => {
      const loginFn = window.SJ_SUPABASE?.auth?.loginGoogle || window.SJ_SUPABASE?.auth?.loginComGoogle;
      if (typeof loginFn === "function") {
        try {
          const res = await loginFn();
          if (res && res.url) {
            window.location.href = res.url;
            return;
          }
          if (res && !res.sucesso) {
            mostrarToast(
              "💡 Dica: Utilize a aba 'Criar Nova Conta' ou seu E-mail e Senha logo abaixo para acessar sua conta rapidamente!",
              "warning"
            );
            alternarAbaAuthCliente("signup");
            return;
          }
        } catch (err) {
          mostrarToast("Utilize seu E-mail e Senha abaixo para acessar sua conta de Cliente.", "warning");
        }
      } else {
        mostrarToast("Utilize seu E-mail e Senha abaixo para acessar sua conta de Cliente.", "warning");
      }
    });

    // Login com E-mail e Senha
    formLogin?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = String(formLogin.querySelector('input[name="login_email"]')?.value || "").trim().toLowerCase();
      const password = String(formLogin.querySelector('input[name="login_password"]')?.value || "").trim();

      if (!email || !password) {
        alert("Preencha seu e-mail e senha.");
        return;
      }

      const btnSubmit = document.getElementById("btn-submit-client-login");
      if (btnSubmit) {
        btnSubmit.disabled = true;
        btnSubmit.innerHTML = "<span>⏳ Entrando...</span>";
      }

      try {
        let authOk = false;
        let userData = null;
        const salvoDb = buscarDadosClienteSalvoPorEmail(email) || {};

        const loginEmailFn = window.SJ_SUPABASE?.auth?.loginEmail || window.SJ_SUPABASE?.auth?.loginComEmail;
        if (typeof loginEmailFn === "function") {
          const res = await loginEmailFn({ email, password });
          if (res.sucesso && res.usuario) {
            authOk = true;
            userData = {
              ...salvoDb,
              id: res.usuario.id || salvoDb.id || ("cli-" + Date.now()),
              nome: salvoDb.nome || res.usuario.nome || email.split("@")[0],
              email: res.usuario.email || email,
              whatsapp: salvoDb.whatsapp || res.usuario.whatsapp || "",
              cpf: salvoDb.cpf || salvoDb.cnpjCpf || res.usuario.cpf || "",
              cnpjCpf: salvoDb.cnpjCpf || salvoDb.cpf || res.usuario.cpf || "",
              tipo: "cliente"
            };
          } else if (res.fallback) {
            authOk = true;
            userData = {
              ...salvoDb,
              id: salvoDb.id || ("cli-" + Date.now()),
              nome: salvoDb.nome || email.split("@")[0],
              email,
              whatsapp: salvoDb.whatsapp || salvoDb.cepTelefone || "",
              cpf: salvoDb.cpf || salvoDb.cnpjCpf || "",
              cnpjCpf: salvoDb.cnpjCpf || salvoDb.cpf || "",
              tipo: "cliente"
            };
          } else {
            alert(res.mensagem || "E-mail ou senha incorretos.");
          }
        } else {
          authOk = true;
          userData = {
            ...salvoDb,
            id: salvoDb.id || ("cli-" + Date.now()),
            nome: salvoDb.nome || email.split("@")[0],
            email,
            tipo: "cliente"
          };
        }

        if (authOk && userData) {
          const precisaNf = Boolean(state.precisaNotaFiscalPedido || userData.precisaNotaFiscal);
          const validacao = validarDadosCliente(userData, precisaNf);
          userData.cadastroAprovado = validacao.valido;
          salvarClienteLocal(userData);

          fecharModalAuthCliente();
          mostrarToastNotificacao(`🎉 Bem-vindo(a) de volta, ${userData.nome}!`, "sucesso");
          if (!state.acaoPendenteAposLogin) {
            navegarParaCategoria("minha-conta");
          }
        }
      } catch (err) {
        alert("Erro ao entrar: " + err.message);
      } finally {
        if (btnSubmit) {
          btnSubmit.disabled = false;
          btnSubmit.innerHTML = "<span>Entrar na Minha Conta</span>";
        }
      }
    });

    // Cadastro de Nova Conta (Com validação completa e Nota Fiscal opcional/obrigatória)
    formSignup?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const nome = String(formSignup.querySelector('input[name="signup_nome"]')?.value || "").trim();
      const whatsapp = String(formSignup.querySelector('input[name="signup_whatsapp"]')?.value || "").trim();
      const cpf = String(formSignup.querySelector('input[name="signup_cpf"]')?.value || "").trim();
      const email = String(formSignup.querySelector('input[name="signup_email"]')?.value || "").trim().toLowerCase();
      const password = String(formSignup.querySelector('input[name="signup_password"]')?.value || "").trim();
      const precisaNotaFiscal = Boolean(formSignup.querySelector('input[name="signup_precisa_nf"]')?.checked);
      const cnpj = String(formSignup.querySelector('input[name="signup_cnpj"]')?.value || "").trim();
      const razaoSocial = String(formSignup.querySelector('input[name="signup_razao_social"]')?.value || "").trim();
      const nomeFantasia = String(formSignup.querySelector('input[name="signup_nome_fantasia"]')?.value || "").trim();

      const cep = String(formSignup.querySelector('input[name="signup_cep"]')?.value || "").trim();
      const inscricaoEstadual = String(formSignup.querySelector('input[name="signup_ie"]')?.value || "").trim();
      const logradouro = String(formSignup.querySelector('input[name="signup_logradouro"]')?.value || "").trim();
      const numero = String(formSignup.querySelector('input[name="signup_numero"]')?.value || "").trim();
      const bairro = String(formSignup.querySelector('input[name="signup_bairro"]')?.value || "").trim();
      const complemento = String(formSignup.querySelector('input[name="signup_complemento"]')?.value || "").trim();
      const cidade = String(formSignup.querySelector('input[name="signup_cidade"]')?.value || "Umuarama").trim();
      const uf = String(formSignup.querySelector('input[name="signup_uf"]')?.value || "PR").trim().toUpperCase();

      if (!password || password.length < 6) {
        alert("A senha deve ter pelo menos 6 caracteres.");
        return;
      }

      // Validação estrita do CPF do Titular (11 dígitos)
      const checkCpfSignup = validarCpfOficial(cpf);
      if (!checkCpfSignup) {
        const inpCpf = formSignup.querySelector('input[name="signup_cpf"]');
        atualizarFeedbackVisualCpf(inpCpf, true);
        inpCpf?.focus();
        const msg = "CPF do Titular inválido. Digite um CPF válido com 11 dígitos.";
        mostrarToast(msg, "error");
        alert(msg);
        return;
      }

      // Se informou CNPJ, valida o CNPJ da empresa
      if (precisaNotaFiscal && cnpj) {
        const checkCnpjSignup = validarCnpjOficial(cnpj);
        if (!checkCnpjSignup) {
          const inpCnpj = formSignup.querySelector('input[name="signup_cnpj"]');
          inpCnpj?.focus();
          const msg = "CNPJ informado inválido. Verifique os 14 dígitos da empresa.";
          mostrarToast(msg, "error");
          alert(msg);
          return;
        }
      }

      const candidatoCliente = {
        nome,
        whatsapp,
        cpf,
        cnpjCpf: cpf,
        cnpj,
        razaoSocial,
        nomeFantasia,
        email,
        precisaNotaFiscal,
        cep,
        inscricaoEstadual,
        logradouro,
        numero,
        bairro,
        complemento,
        cidade,
        uf,
        cidadeUf: `${cidade} / ${uf}`
      };

      const validacao = validarDadosCliente(candidatoCliente, precisaNotaFiscal);
      if (!validacao.valido) {
        mostrarToast(validacao.mensagem, "error");
        alert(validacao.mensagem);
        return;
      }

      // Validação obrigatória de aceite da Política de Privacidade (Art. 7º, II e V da LGPD)
      const chkAceite = formSignup.querySelector('input[name="signup_aceite_termos"]');
      if (chkAceite && !chkAceite.checked) {
        mostrarToast("Você precisa ler e aceitar a Política de Privacidade e os Termos para criar sua conta.", "error");
        chkAceite.focus();
        return;
      }
      const aceitouMarketing = Boolean(formSignup.querySelector('input[name="signup_consent_marketing"]')?.checked);

      const btnSubmit = document.getElementById("btn-submit-client-signup");
      if (btnSubmit) {
        btnSubmit.disabled = true;
        btnSubmit.innerHTML = "<span>⏳ Criando conta e aprovando cadastro...</span>";
      }

      try {
        let userId = "cli-" + Date.now();

        if (window.SJ_SUPABASE?.auth?.registrar) {
          const resAuth = await window.SJ_SUPABASE.auth.registrar({
            nome,
            email,
            password,
            cargo: "Cliente"
          });
          if (resAuth?.usuario?.id) {
            userId = resAuth.usuario.id;
          }
        }

        const novoCliente = {
          ...candidatoCliente,
          id: userId,
          cadastroAprovado: true,
          tipo: "cliente"
        };

        if (window.SJ_SUPABASE?.clientes?.cadastrar) {
          await window.SJ_SUPABASE.clientes.cadastrar({
            id: userId,
            nome,
            cnpjCpf: cpf,
            whatsapp,
            email,
            endereco: formatarEnderecoCompletoCliente(novoCliente),
            bairroCidadeUf: `${bairro ? bairro + " - " : ""}${cidade}/${uf}`
          });
        }

        // Registro da prova de consentimento e aceite na base de dados LGPD (Art. 7º e 8º)
        if (window.SJ_SUPABASE?.consentimentos?.registrar) {
          try {
            await window.SJ_SUPABASE.consentimentos.registrar({
              titularIdentificador: email,
              titularTipo: "cliente",
              finalidade: "termos_privacidade",
              versaoTermo: "v1.0",
              consentimentoConcedido: true,
              canal: "web"
            });
            if (aceitouMarketing) {
              await window.SJ_SUPABASE.consentimentos.registrar({
                titularIdentificador: email,
                titularTipo: "cliente",
                finalidade: "comunicacoes_marketing",
                versaoTermo: "v1.0",
                consentimentoConcedido: true,
                canal: "web"
              });
            }
          } catch (_) { }
        }

        const tinhaAcaoPendente = Boolean(state.acaoPendenteAposLogin);
        salvarClienteLocal(novoCliente);
        fecharModalAuthCliente();
        mostrarToastNotificacao(
          `✅ Conta criada e cadastro aprovado com sucesso, ${nome}!`,
          "sucesso"
        );
        if (!tinhaAcaoPendente) {
          navegarParaCategoria("minha-conta");
        }
      } catch (err) {
        alert("Erro ao criar conta: " + err.message);
      } finally {
        if (btnSubmit) {
          btnSubmit.disabled = false;
          btnSubmit.innerHTML = "<span>🚀 Criar Minha Conta & Aprovar Cadastro</span>";
        }
      }
    });

    // Complemento Obrigatório de Cadastro (Pós-Login Google ou Antes de Enviar Pedido com Nota Fiscal no WhatsApp)
    formComplete?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const nome = String(formComplete.querySelector('input[name="comp_nome"]')?.value || "").trim();
      const whatsapp = String(formComplete.querySelector('input[name="comp_whatsapp"]')?.value || "").trim();
      const cpf = String(formComplete.querySelector('input[name="comp_cpf"]')?.value || "").trim();
      const email = String(formComplete.querySelector('input[name="comp_email"]')?.value || "").trim().toLowerCase();
      const precisaNotaFiscal = Boolean(formComplete.querySelector('input[name="comp_precisa_nf"]')?.checked);
      const cnpj = String(formComplete.querySelector('input[name="comp_cnpj"]')?.value || "").trim();
      const razaoSocial = String(formComplete.querySelector('input[name="comp_razao_social"]')?.value || "").trim();
      const nomeFantasia = String(formComplete.querySelector('input[name="comp_nome_fantasia"]')?.value || "").trim();

      const cep = String(formComplete.querySelector('input[name="comp_cep"]')?.value || "").trim();
      const inscricaoEstadual = String(formComplete.querySelector('input[name="comp_ie"]')?.value || "").trim();
      const logradouro = String(formComplete.querySelector('input[name="comp_logradouro"]')?.value || "").trim();
      const numero = String(formComplete.querySelector('input[name="comp_numero"]')?.value || "").trim();
      const bairro = String(formComplete.querySelector('input[name="comp_bairro"]')?.value || "").trim();
      const complemento = String(formComplete.querySelector('input[name="comp_complemento"]')?.value || "").trim();
      const cidade = String(formComplete.querySelector('input[name="comp_cidade"]')?.value || "Umuarama").trim();
      const uf = String(formComplete.querySelector('input[name="comp_uf"]')?.value || "PR").trim().toUpperCase();

      // Validação estrita do CPF do Titular (11 dígitos)
      const checkCpfComp = validarCpfOficial(cpf);
      if (!checkCpfComp) {
        const inpCpf = formComplete.querySelector('input[name="comp_cpf"]');
        atualizarFeedbackVisualCpf(inpCpf, true);
        inpCpf?.focus();
        const msg = "CPF do Titular inválido. Digite um CPF válido com 11 dígitos.";
        mostrarToast(msg, "error");
        alert(msg);
        return;
      }

      // Se informou CNPJ, valida o CNPJ da empresa
      if (precisaNotaFiscal && cnpj) {
        const checkCnpjComp = validarCnpjOficial(cnpj);
        if (!checkCnpjComp) {
          const inpCnpj = formComplete.querySelector('input[name="comp_cnpj"]');
          inpCnpj?.focus();
          const msg = "CNPJ informado inválido. Verifique os 14 dígitos da empresa.";
          mostrarToast(msg, "error");
          alert(msg);
          return;
        }
      }

      const clienteAtualizado = {
        ...(state.clienteLogado || {}),
        id: state.clienteLogado?.id || ("cli-" + Date.now()),
        nome,
        whatsapp,
        cpf,
        cnpjCpf: cpf,
        cnpj,
        razaoSocial,
        nomeFantasia,
        email,
        precisaNotaFiscal,
        cep,
        inscricaoEstadual,
        logradouro,
        numero,
        bairro,
        complemento,
        cidade,
        uf,
        cidadeUf: `${cidade} / ${uf}`,
        tipo: "cliente"
      };

      const validacao = validarDadosCliente(clienteAtualizado, precisaNotaFiscal);
      if (!validacao.valido) {
        mostrarToast(validacao.mensagem, "error");
        alert(validacao.mensagem);
        return;
      }

      // Validação obrigatória de confirmação da Política de Privacidade
      const chkAceiteComp = formComplete.querySelector('input[name="comp_aceite_termos"]');
      if (chkAceiteComp && !chkAceiteComp.checked) {
        mostrarToast("Você precisa confirmar o aceite da Política de Privacidade para continuar.", "error");
        chkAceiteComp.focus();
        return;
      }
      const aceitouMarketingComp = Boolean(formComplete.querySelector('input[name="comp_consent_marketing"]')?.checked);

      clienteAtualizado.cadastroAprovado = true;
      state.precisaNotaFiscalPedido = precisaNotaFiscal;

      if (window.SJ_SUPABASE?.clientes?.cadastrar) {
        try {
          await window.SJ_SUPABASE.clientes.cadastrar({
            id: clienteAtualizado.id,
            nome,
            cnpjCpf: cpf,
            whatsapp,
            email,
            endereco: formatarEnderecoCompletoCliente(clienteAtualizado),
            bairroCidadeUf: `${bairro ? bairro + " - " : ""}${cidade}/${uf}`
          });
        } catch (_) { }
      }

      // Registro da prova de consentimento e aceite na base LGPD
      if (window.SJ_SUPABASE?.consentimentos?.registrar) {
        try {
          await window.SJ_SUPABASE.consentimentos.registrar({
            titularIdentificador: email,
            titularTipo: "cliente",
            finalidade: "termos_privacidade",
            versaoTermo: "v1.0",
            consentimentoConcedido: true,
            canal: "web"
          });
          if (aceitouMarketingComp) {
            await window.SJ_SUPABASE.consentimentos.registrar({
              titularIdentificador: email,
              titularTipo: "cliente",
              finalidade: "comunicacoes_marketing",
              versaoTermo: "v1.0",
              consentimentoConcedido: true,
              canal: "web"
            });
          }
        } catch (_) { }
      }

      const tinhaAcaoPendente = Boolean(state.acaoPendenteAposLogin);
      salvarClienteLocal(clienteAtualizado);
      fecharModalAuthCliente();
      mostrarToastNotificacao(
        "✅ Cadastro completo e aprovado com sucesso!",
        "sucesso"
      );

      if (!tinhaAcaoPendente && state.categoriaMenu === "minha-conta") {
        renderizarAreaCliente("dados");
      }
    });
  }

  // =========================================================================
  // ÁREA DO CLIENTE / MINHA CONTA (PÁGINA DEDICADA: FAVORITOS, COMPRAS, CUPONS)
  // =========================================================================

  function renderizarAreaCliente(abaAtiva = state.abaClienteAtiva || "dados") {
    const container = document.getElementById("client-account-view");
    if (!container) return;

    state.abaClienteAtiva = abaAtiva;

    // Se não estiver logado, exibe painel de acesso + lista de favoritos já marcados no navegador
    if (!state.clienteLogado) {
      const favsVisitante = (window.SITE_DATA.catalogo || []).filter((p) =>
        (state.favoritos || []).includes(p.id)
      );
      container.innerHTML = `
        <div class="client-empty-box" style="margin: 24px auto 32px; max-width: 680px;">
          <div class="client-empty-icon">👤</div>
          <h4>Área do Cliente • Clube Loja SJ 3D</h4>
          <p>Faça login ou crie sua conta gratuitamente para salvar seus pedidos, sincronizar seus favoritos e acompanhar seus cupons no Sorteio da Bambu Lab A1 Mini.</p>
          <div style="display:flex; justify-content:center; gap:12px; flex-wrap:wrap;">
            <button type="button" class="btn-client-explore" id="btn-login-prompt-area">
              🔑 Entrar na Minha Conta
            </button>
            <button type="button" class="btn-client-explore" id="btn-signup-prompt-area" style="background:var(--sj-orange);">
              ✨ Criar Nova Conta
            </button>
            <button type="button" class="btn-client-explore" id="btn-back-home-prompt" style="background:#f4f4f5; color:#18181b; border:1px solid #e4e4e7;">
              ← Voltar para a Loja
            </button>
          </div>
        </div>
        ${favsVisitante.length > 0
          ? `
          <div style="margin-bottom: 48px;">
            <h3 style="font-size:1.1rem; font-weight:800; margin-bottom:14px; color:#18181b;">❤️ Seus Produtos Favoritos (${favsVisitante.length})</h3>
            <div class="client-favorites-grid">
              ${favsVisitante
            .map(
              (item) => `
                <div class="client-fav-item-card" data-fav-card="${item.id}">
                  <button type="button" class="btn-remove-fav" data-del-fav="${item.id}" title="Remover dos favoritos">✕</button>
                  <div class="client-fav-img-wrap" data-open-modal="${item.id}" style="cursor:pointer;">
                    <img src="${item.imagem}" alt="${item.nome}" loading="lazy" />
                  </div>
                  <div class="client-fav-info">
                    <span class="client-fav-brand">${item.marca}</span>
                    <h4 class="client-fav-title" data-open-modal="${item.id}" style="cursor:pointer;">${item.nome}</h4>
                    <div class="client-fav-prices">
                      <strong>${item.precoVista}</strong>
                      ${item.precoParcelado ? `<small>${item.precoParcelado}</small>` : ""}
                    </div>
                    <button type="button" class="btn-fav-add-cart" data-add-item="${item.id}">
                      🛍️ Adicionar ao Pedido
                    </button>
                  </div>
                </div>
              `
            )
            .join("")}
            </div>
          </div>
        `
          : ""
        }
      `;

      container.querySelector("#btn-login-prompt-area")?.addEventListener("click", () => abrirModalAuthCliente("login"));
      container.querySelector("#btn-signup-prompt-area")?.addEventListener("click", () => abrirModalAuthCliente("signup"));
      container.querySelector("#btn-back-home-prompt")?.addEventListener("click", () => navegarParaCategoria("home"));
      container.querySelectorAll("[data-del-fav]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          toggleFavorito(btn.dataset.delFav);
          renderizarAreaCliente("favoritos");
        });
      });
      return;
    }

    const c = state.clienteLogado;
    const nomeSeguro = escaparHtml(c.nome || "Cliente");
    const primeiroNomeSeguro = escaparHtml((c.nome || "Cliente").split(" ")[0]);
    const avatarLetra = (primeiroNomeSeguro[0] || "C").toUpperCase();
    const emailSeguro = escaparHtml(c.email || "");
    const whatsappSeguro = escaparHtml(c.whatsapp || "");
    const cidadeUfSeguro = escaparHtml(c.cidadeUf || "Umuarama / PR");

    const docLimpo = String(c.cpf || c.cnpjCpf || "").replace(/\D/g, "");
    let cpfInicial = "";
    let cnpjInicial = String(c.cnpj || "").replace(/\D/g, "");
    if (docLimpo.length === 11) {
      cpfInicial = docLimpo;
    } else if (docLimpo.length === 14 && !cnpjInicial) {
      cnpjInicial = docLimpo;
    }
    const cpfSeguro = cpfInicial ? escaparHtml(formatarCpf(cpfInicial)) : "";
    const cnpjSeguro = cnpjInicial ? escaparHtml(formatarCnpj(cnpjInicial)) : "";
    const razaoSocialSegura = escaparHtml(c.razaoSocial || (cnpjInicial ? c.nome || "" : ""));
    const nomeFantasiaSeguro = escaparHtml(c.nomeFantasia || "");
    const precisaNfSegura = Boolean(c.precisaNotaFiscal || cnpjInicial || state.precisaNotaFiscalPedido);

    const fotoSegura = (c.foto && /^(https?:\/\/|data:image\/)/i.test(String(c.foto).trim())) ? escaparHtml(String(c.foto).trim()) : null;
    const totalFavoritos = (state.favoritos || []).length;

    // Busca pedidos/orçamentos do cliente (localStorage + SJ_DB.orcamentos)
    let pedidosCliente = [];
    if (c.id) {
      pedidosCliente = obterPedidosClienteSalvos(c.id);
    }
    if (window.SJ_DB?.orcamentos?.listar) {
      const todos = window.SJ_DB.orcamentos.listar();
      const emailCli = (c.email || "").toLowerCase();
      const nomeCli = (c.nome || "").toLowerCase();
      todos.forEach((o) => {
        const cNome = (o.clienteNome || "").toLowerCase();
        const mEmail = (o.metadados?.clienteEmail || o.clienteEmail || "").toLowerCase();
        if ((emailCli && mEmail === emailCli) || (nomeCli && cNome && cNome.includes(nomeCli))) {
          if (!pedidosCliente.some((p) => p.id === o.id)) {
            pedidosCliente.push({
              id: o.id,
              clienteId: c.id,
              clienteNome: o.clienteNome || c.nome,
              clienteEmail: o.clienteEmail || c.email,
              clienteWhatsapp: o.clienteTelefone || c.whatsapp,
              dataHoraSalvo: o.dataHoraSalvo || o.data || new Date().toISOString(),
              status: o.status || "guardado",
              statusLabel: o.status === "enviado_whatsapp" ? "Enviado no WhatsApp" : "Orçamento Guardado",
              total: Number(o.total) || 0,
              itensQtd: o.totalItens || (Array.isArray(o.itens) ? o.itens.length : 1),
              itens: (o.itens || []).map((it) => ({
                id: it.id || "item",
                nome: it.nome,
                detalhe1: it.detalhe || "",
                detalhe2: "",
                qtd: it.quantidade || 1,
                precoUnitario: it.precoUnitario || 0,
                corHex: it.corHex || "#F04E23"
              }))
            });
          }
        }
      });
    }
    pedidosCliente.sort((a, b) => new Date(b.dataHoraSalvo || 0) - new Date(a.dataHoraSalvo || 0));

    // Calcula cupons estimados (1 cupom a cada R$ 60 + 3 cupons do cadastro/CPF)
    let totalGasto = pedidosCliente.reduce((acc, p) => acc + (Number(p.total) || 0), 0);
    let cuponsCompras = Math.floor(totalGasto / 60);
    let cuponsCadastro = c.cpf ? 3 : 1;
    let totalCupons = cuponsCompras + cuponsCadastro;

    // Itens Favoritados
    const produtosFavoritos = (window.SITE_DATA.catalogo || []).filter((p) =>
      state.favoritos.includes(p.id)
    );

    container.innerHTML = `
      <!-- 1. HERO DO PERFIL MAKER SJ 3D -->
      <div class="client-ludic-hero">
        <div class="client-ludic-hero-main">
          <div class="client-ludic-avatar-ring">
            ${fotoSegura ? `<img src="${fotoSegura}" alt="${nomeSeguro}" />` : `<span>${avatarLetra}</span>`}
          </div>
          <div>
            <div class="client-maker-chip">
              <span>⭐ Maker VIP • Clube Loja SJ 3D</span>
            </div>
            <h2>Olá, ${primeiroNomeSeguro}! 👋</h2>
            <div class="client-ludic-meta">
              <span class="client-meta-pill">📧 ${emailSeguro}</span>
              ${whatsappSeguro ? `<span class="client-meta-pill">📱 ${whatsappSeguro}</span>` : ""}
              <span class="client-meta-pill">📍 ${cidadeUfSeguro}</span>
            </div>
          </div>
        </div>

        <div class="client-ludic-hero-actions">
          <button type="button" class="btn-client-logout" id="btn-cliente-voltar-loja" style="background:rgba(255,255,255,0.12); margin-right:8px;">
            ← Voltar para a Loja
          </button>
          <button type="button" class="btn-client-logout" id="btn-cliente-sair">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
              <polyline points="16 17 21 12 16 7"></polyline>
              <line x1="21" y1="12" x2="9" y2="12"></line>
            </svg>
            <span>Sair</span>
          </button>
        </div>
      </div>

      <!-- 2. TRÊS CARDS DE VISÃO GERAL / KPIS LÚDICOS -->
      <div class="client-stats-overview">
        <div class="client-stat-card card-amber" data-target-tab="cupons">
          <div class="client-stat-top">
            <div class="client-stat-icon-wrap">🎟️</div>
            <span class="client-stat-tag">Sorteio A1 Mini</span>
          </div>
          <div class="client-stat-val">${totalCupons} Cupons</div>
          <div class="client-stat-desc">
            <span>Concorrendo à Bambu Lab A1 Mini</span>
            <span>Ver regras →</span>
          </div>
        </div>

        <div class="client-stat-card card-blue" data-target-tab="pedidos">
          <div class="client-stat-top">
            <div class="client-stat-icon-wrap">📦</div>
            <span class="client-stat-tag">Pedidos Salvos</span>
          </div>
          <div class="client-stat-val">${pedidosCliente.length}</div>
          <div class="client-stat-desc">
            <span>Histórico de compras e orçamentos</span>
            <span>Ver lista →</span>
          </div>
        </div>

        <div class="client-stat-card card-emerald" data-target-tab="dados">
          <div class="client-stat-top">
            <div class="client-stat-icon-wrap">🛡️</div>
            <span class="client-stat-tag">Blindagem &amp; Dados</span>
          </div>
          <div class="client-stat-val">${(() => {
        const val = validarDadosCliente(c, Boolean(c.precisaNotaFiscal));
        return val.valido ? "100% OK" : "Pendente";
      })()}</div>
          <div class="client-stat-desc">
            <span>${(() => {
        const val = validarDadosCliente(c, Boolean(c.precisaNotaFiscal));
        return val.valido ? "Cadastro aprovado e seguro" : "Clique para completar dados";
      })()}</span>
            <span>Editar →</span>
          </div>
        </div>
      </div>

      <!-- 3. ABAS DE NAVEGAÇÃO LÚDICAS -->
      <div class="client-ludic-tabs">
        <button type="button" class="client-ludic-tab-btn ${abaAtiva === "dados" ? "active" : ""}" data-target-tab="dados">
          <span>👤 Meus Dados Cadastrais</span>
        </button>
        <button type="button" class="client-ludic-tab-btn ${abaAtiva === "pedidos" ? "active" : ""}" data-target-tab="pedidos">
          <span>📦 Meus Pedidos &amp; Orçamentos</span>
          <span class="tab-badge">${pedidosCliente.length}</span>
        </button>
        <button type="button" class="client-ludic-tab-btn ${abaAtiva === "cupons" ? "active" : ""}" data-target-tab="cupons">
          <span>🎟️ Cupons do Sorteio</span>
          <span class="tab-badge">${totalCupons}</span>
        </button>
        <button type="button" class="client-ludic-tab-btn ${abaAtiva === "favoritos" ? "active" : ""}" data-target-tab="favoritos">
          <span>❤️ Meus Favoritos</span>
          <span class="tab-badge">${totalFavoritos}</span>
        </button>
      </div>

      <!-- 3. CONTEÚDO DAS ABAS -->

      <!-- ABA A: FAVORITOS -->
      <div class="client-tab-pane ${abaAtiva === "favoritos" ? "active" : ""}" id="pane-client-favoritos">
        ${produtosFavoritos.length > 0
        ? `
          <div class="client-favorites-grid">
            ${produtosFavoritos
          .map(
            (item) => `
              <div class="client-fav-item-card" data-fav-card="${item.id}">
                <button type="button" class="btn-remove-fav" data-del-fav="${item.id}" title="Remover dos favoritos">✕</button>
                <div class="client-fav-img-wrap" data-open-modal="${item.id}" style="cursor:pointer;">
                  <img src="${item.imagem}" alt="${item.nome}" loading="lazy" />
                </div>
                <div class="client-fav-info">
                  <span class="client-fav-brand">${item.marca}</span>
                  <h4 class="client-fav-title" data-open-modal="${item.id}" style="cursor:pointer;">${item.nome}</h4>
                  <div class="client-fav-prices">
                    <strong>${item.precoVista}</strong>
                    ${item.precoParcelado ? `<small>${item.precoParcelado}</small>` : ""}
                  </div>
                  <button type="button" class="btn-fav-add-cart" data-add-item="${item.id}">
                    🛍️ Adicionar ao Pedido
                  </button>
                </div>
              </div>
            `
          )
          .join("")}
          </div>
        `
        : `
          <div class="client-empty-box">
            <div class="client-empty-icon">❤️</div>
            <h4>Sua lista de favoritos está vazia</h4>
            <p>Navegue pelo nosso catálogo de impressoras e +80 cores de filamentos e clique no coraçãozinho ❤️ dos produtos que você mais gostou para guardá-los aqui!</p>
            <button type="button" class="btn-client-explore" id="btn-fav-explorar-catalogo">
              Explorar Catálogo Completo →
            </button>
          </div>
        `
      }
      </div>

      <!-- ABA B: PEDIDOS E HISTÓRICO DE COMPRAS -->
      <div class="client-tab-pane ${abaAtiva === "pedidos" ? "active" : ""}" id="pane-client-pedidos">
        ${pedidosCliente.length > 0
        ? `
          <div class="client-orders-list">
            ${pedidosCliente
          .map((ped) => {
            const totalFmt = (Number(ped.total) || 0).toLocaleString("pt-BR", {
              style: "currency",
              currency: "BRL"
            });
            const dataObj = ped.dataHoraSalvo ? new Date(ped.dataHoraSalvo) : new Date();
            const dataFmt = !isNaN(dataObj.getTime())
              ? dataObj.toLocaleDateString("pt-BR")
              : "Recente";
            const horaFmt = !isNaN(dataObj.getTime())
              ? dataObj.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
              : "";

            const itensLista = Array.isArray(ped.itens) ? ped.itens : [];
            const itensTabelaHtml = itensLista
              .map((it) => {
                const subtotal = (Number(it.precoUnitario) || 0) * (Number(it.qtd) || 1);
                const subtotalFmt = subtotal > 0
                  ? subtotal.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
                  : "(Sob consulta)";
                const dotHtml = it.corHex
                  ? `<span style="display:inline-block; width:10px; height:10px; border-radius:50%; background:${it.corHex}; margin-right:6px; vertical-align:middle;"></span>`
                  : "";
                const det = [it.detalhe1, it.detalhe2].filter(Boolean).join(" | ");
                return `
                      <tr>
                        <td>
                          ${dotHtml}<strong>${it.qtd}x</strong> ${it.nome}
                          ${det ? `<small style="color:var(--text-muted); display:block; margin-left:16px;">${det}</small>` : ""}
                        </td>
                        <td>${subtotalFmt}</td>
                      </tr>
                    `;
              })
              .join("");

            // Mensagem personalizada para enviar no WhatsApp (com dados completos e solicitação de NF-e)
            const linhasMsg = itensLista.map((it) => {
              const sub = (Number(it.precoUnitario) || 0) * (Number(it.qtd) || 1);
              const precoStr = sub > 0 ? ` — *${formatarMoedaBR(sub)}*` : "";
              const det = [it.detalhe1, it.detalhe2].filter(Boolean).join(" | ");
              return `• ${it.qtd}x *${it.nome}*${det ? ` (${det})` : ""}${precoStr}`;
            });
            const totalMsg = Number(ped.total) > 0 ? `\n*Total Estimado:* ${totalFmt}` : "";
            const solicitaNfPed = Boolean(ped.precisaNotaFiscal || c.precisaNotaFiscal);
            const endCompletoPed = formatarEnderecoCompletoCliente(c) || ped.clienteEnderecoFiscal || "";
            const blocoCliPed = [
              `\n\n📋 *DADOS DO CLIENTE:*`,
              `• *Nome do Titular:* ${c.nome || ped.clienteNome}`,
              c.cpf ? `• *CPF:* ${formatarCpf(c.cpf)}` : (ped.clienteCpfCnpj ? `• *Documento:* ${ped.clienteCpfCnpj}` : ""),
              c.cnpj ? `• *CNPJ da Empresa:* ${formatarCnpj(c.cnpj)}` : "",
              c.razaoSocial ? `• *Razão Social:* ${c.razaoSocial}` : "",
              c.nomeFantasia ? `• *Nome Fantasia:* ${c.nomeFantasia}` : "",
              c.inscricaoEstadual ? `• *Inscrição Estadual:* ${c.inscricaoEstadual}` : "",
              c.whatsapp ? `• *WhatsApp:* ${c.whatsapp}` : "",
              c.email ? `• *E-mail:* ${c.email}` : "",
              endCompletoPed ? `• *Endereço Completo:* ${endCompletoPed}` : ""
            ].filter(Boolean).join("\n");
            const fraseNfPed = solicitaNfPed
              ? `\n\n🧾 *SOLICITAÇÃO DE NOTA FISCAL:* Preciso da emissão de Nota Fiscal (NF-e) para este pedido com os dados fiscais completos informados acima.`
              : "";
            const msgWhats = encodeURIComponent(
              `Olá *Loja SJ 3D*! Gostaria de finalizar meu pedido *${ped.id}* salvo no site:\n\n` +
              `🛒 *ITENS ESCOLHIDOS:*\n` +
              `${linhasMsg.join("\n")}${totalMsg}` +
              `${blocoCliPed}${fraseNfPed}\n\n` +
              `Gostaria de confirmar a disponibilidade e finalizar a compra!`
            );

            const statusClass = ped.status || "guardado";
            const statusTexto =
              ped.status === "enviado_whatsapp"
                ? "💬 Enviado no WhatsApp"
                : ped.status === "guardado"
                  ? "💾 Orçamento Guardado"
                  : (ped.statusLabel || String(ped.status).toUpperCase());

            return `
                <div class="client-order-card" data-order-card="${ped.id}">
                  <div class="client-order-header">
                    <div class="client-order-id-group">
                      <strong>${ped.id}</strong>
                      <span class="client-order-status-badge ${statusClass}">
                        ${statusTexto}
                      </span>
                    </div>
                    <span class="client-order-date">📅 ${dataFmt}${horaFmt ? ` às ${horaFmt}` : ""}</span>
                  </div>

                  <div class="client-order-body">
                    <table class="client-order-items-table">
                      <tbody>
                        ${itensTabelaHtml || `<tr><td colspan="2">${ped.itensQtd || 1} itens</td></tr>`}
                      </tbody>
                    </table>
                  </div>

                  <div class="client-order-footer">
                    <div class="client-order-total">${totalFmt}</div>
                    <div class="client-order-actions">
                      <button type="button" class="btn-order-reload" data-reload-order="${ped.id}" title="Carregar estes itens de volta no carrinho">
                        🛒 Carregar no Carrinho
                      </button>
                      <a href="https://wa.me/5544991351318?text=${msgWhats}" target="_blank" rel="noopener" class="btn-order-whatsapp" title="Enviar ou negociar pelo WhatsApp da Loja SJ">
                        💬 Negociar no WhatsApp
                      </a>
                      <button type="button" class="btn-order-delete" data-del-order="${ped.id}" title="Excluir este pedido guardado">
                        🗑️ Excluir
                      </button>
                    </div>
                  </div>
                </div>
              `;
          })
          .join("")}
          </div>
        `
        : `
          <div class="client-empty-box">
            <div class="client-empty-icon">📦</div>
            <h4>Nenhum pedido ou orçamento guardado ainda</h4>
            <p>Monte seu pedido no catálogo de impressoras, filamentos ou peças e use a opção <strong>"Guardar Pedido"</strong> para mantê-lo salvo no seu perfil e ter controle total do que precisa!</p>
            <button type="button" class="btn-client-explore" id="btn-pedidos-explorar">
              Montar Meu Pedido Agora →
            </button>
          </div>
        `
      }
      </div>

      <!-- ABA C: CUPONS DO SORTEIO DA A1 MINI -->
      <div class="client-tab-pane ${abaAtiva === "cupons" ? "active" : ""}" id="pane-client-cupons">
        <div class="client-raffle-card">
          <div class="client-raffle-badge">🎟️ GRANDE PRÊMIO DE NATAL • SORTEIO 20 DE DEZEMBRO</div>
          <h3>Concorra a 1 Impressora Bambu Lab A1 Mini + 4kg de Filamento!</h3>
          <p>
            Seus cupons ficam armazenados e vinculados ao seu cadastro. O sorteio oficial será realizado em live ao vivo no Instagram <strong>@lojasj3d</strong>.
          </p>

          <div class="client-tickets-box">
            <div class="client-ticket-count-col">
              <strong>${totalCupons}</strong>
              <span>Seus cupons ativos para a urna do sorteio</span>
            </div>
            <a href="https://wa.me/5544991351318?text=Ol%C3%A1%20Loja%20SJ%203D!%20Sou%20o(a)%20${encodeURIComponent(c.nome)}%20e%20gostaria%20de%20garantir%20mais%20cupons%20para%20o%20Sorteio%20A1%20Mini!" target="_blank" rel="noopener" class="btn-success-whatsapp" style="width:auto;">
              🎟️ Garantir Mais Cupons no WhatsApp →
            </a>
          </div>

          <div class="client-tickets-rules-grid">
            <div class="client-ticket-rule">
              <strong>1️⃣ Compras na Loja SJ 3D</strong>
              <p>A cada R$ 60 em filamentos, peças ou serviços você acumula 1 cupom na hora.</p>
            </div>
            <div class="client-ticket-rule">
              <strong>2️⃣ Impressora 3D</strong>
              <p>Compre qualquer Impressora 3D (Bambu Lab ou Snapmaker) e garanta 10 cupons imediatos.</p>
            </div>
            <div class="client-ticket-rule">
              <strong>3️⃣ Visita ao Balcão Físico</strong>
              <p>Visite nossa loja na Av. Portugal, 6759 - Umuarama, siga @lojasj3d e ganhe +3 cupons gratuitos por CPF!</p>
            </div>
          </div>
        </div>
      </div>

      <!-- ABA D: MEUS DADOS CADASTRAIS (CARDS MODULARES LÚDICOS) -->
      <div class="client-tab-pane ${abaAtiva === "dados" ? "active" : ""}" id="pane-client-dados">
        <div style="max-width: 820px; margin: 0 auto;">

          ${(() => {
        const valAtual = validarDadosCliente(c, Boolean(c.precisaNotaFiscal));
        return valAtual.valido
          ? `<div style="margin:0 0 20px; padding:14px 18px; background:#ECFDF5; border:1.5px solid #A7F3D0; border-radius:16px; color:#065F46; font-size:0.86rem; font-weight:700; display:flex; align-items:center; gap:10px; box-shadow:0 4px 14px rgba(16,185,129,0.1);">
                   <span style="font-size:1.3rem;">✅</span>
                   <div>
                     <div>Cadastro Aprovado e Blindado!</div>
                     <small style="font-weight:500; opacity:0.9;">Seus dados cadastrais e fiscais já vão completos e prontos quando você finalizar pedidos no WhatsApp.</small>
                   </div>
                 </div>`
          : `<div style="margin:0 0 20px; padding:14px 18px; background:#FEF2F2; border:1.5px solid #FECACA; border-radius:16px; color:#991B1B; font-size:0.86rem; font-weight:700; display:flex; align-items:center; gap:10px; box-shadow:0 4px 14px rgba(239,68,68,0.1);">
                   <span style="font-size:1.3rem;">⚠️</span>
                   <div>
                     <div>Cadastro Pendente de Informações</div>
                     <small style="font-weight:500; opacity:0.9;">Preencha os campos obrigatórios abaixo (${escaparHtml(valAtual.faltando.join(", "))}) para aprovar seu cadastro e garantir agilidade no envio.</small>
                   </div>
                 </div>`;
      })()}

          <form id="form-client-edit-profile" class="client-auth-form">
            <!-- CARD 1: DADOS PESSOAIS DO TITULAR -->
            <div class="client-modular-card">
              <div class="client-card-head">
                <div class="client-card-head-left">
                  <div class="client-card-icon-bubble">👤</div>
                  <div>
                    <h4>Titular da Conta (Pessoa Física)</h4>
                    <p>Responsável legal pelos pedidos, chave Pix e concorrência no sorteio</p>
                  </div>
                </div>
                <span class="client-stat-tag" style="background:#F1F5F9; color:#475569;">Obrigatório</span>
              </div>

              <div class="ludic-field">
                <label>
                  <span>Nome Completo do Titular *</span>
                  <span class="ludic-field-badge">Como no documento oficial</span>
                </label>
                <div class="ludic-input-wrap">
                  <span class="ludic-input-icon">👤</span>
                  <input type="text" name="edit_nome" class="ludic-input" value="${nomeSeguro}" placeholder="Nome Completo do Titular" required />
                </div>
              </div>

              <div class="ludic-grid-2">
                <div class="ludic-field">
                  <label>
                    <span>WhatsApp / Celular com DDD *</span>
                    <span class="ludic-field-badge">Envio de atualizações</span>
                  </label>
                  <div class="ludic-input-wrap">
                    <span class="ludic-input-icon">📱</span>
                    <input type="tel" name="edit_whatsapp" class="ludic-input" value="${whatsappSeguro}" placeholder="(44) 99999-9999" required />
                  </div>
                </div>

                <div class="ludic-field">
                  <label>
                    <span>CPF do Titular *</span>
                    <span class="ludic-field-badge">11 dígitos (apenas titular)</span>
                  </label>
                  <div class="ludic-input-wrap">
                    <span class="ludic-input-icon">🪪</span>
                    <input type="text" name="edit_cpf" class="ludic-input" value="${cpfSeguro}" placeholder="000.000.000-00" required inputmode="numeric" />
                  </div>
                </div>
              </div>

              <div class="ludic-field" style="margin-bottom:0;">
                <label>
                  <span>E-mail de Login *</span>
                  <span class="ludic-field-badge">🔒 Chave de Acesso Única</span>
                </label>
                <div class="ludic-input-wrap">
                  <span class="ludic-input-icon">📧</span>
                  <input type="email" name="edit_email" class="ludic-input" value="${emailSeguro}" disabled />
                </div>
              </div>
            </div>

            <!-- CARD 2: FATURAMENTO EMPRESARIAL & NOTA FISCAL (CNPJ) -->
            <div class="client-modular-card">
              <div class="client-card-head">
                <div class="client-card-head-left">
                  <div class="client-card-icon-bubble" style="background:#EFF6FF; color:#0284C7; border-color:#DBEAFE;">🏢</div>
                  <div>
                    <h4>Faturamento Empresarial &amp; CNPJ (Opcional)</h4>
                    <p>Emissão de Nota Fiscal em nome de Pessoa Jurídica com busca na Receita</p>
                  </div>
                </div>
                <span class="client-stat-tag" style="background:#EFF6FF; color:#0284C7;">Receita Federal</span>
              </div>

              <!-- Switch Lúdico para Ativar/Desativar Faturamento Empresarial -->
              <label class="ludic-switch-card" for="chk-edit-precisa-nf">
                <div class="ludic-switch-left">
                  <div class="ludic-switch-icon">🧾</div>
                  <div>
                    <strong>Desejo cadastrar Empresa (CNPJ) e emitir Nota Fiscal</strong>
                    <p>Ative para preencher Razão Social, Nome Fantasia e buscar dados automáticos da Receita Federal.</p>
                  </div>
                </div>
                <div class="ludic-switch-toggle">
                  <input type="checkbox" name="edit_precisa_nf" id="chk-edit-precisa-nf" ${precisaNfSegura ? "checked" : ""} />
                  <span class="ludic-switch-slider"></span>
                </div>
              </label>

              <!-- Bloco Expansível de CNPJ -->
              <div id="edit-nf-fields-wrap" style="display:${precisaNfSegura ? "block" : "none"}; margin-top:16px;">
                <div class="ludic-field">
                  <label>
                    <span style="font-weight:800; color:#0F172A;">CNPJ da Empresa (Preenchimento Turbo)</span>
                    <span class="ludic-field-badge">Consulta oficial BrasilAPI</span>
                  </label>
                  <div style="display:flex; gap:10px;">
                    <div class="ludic-input-wrap" style="flex:1;">
                      <span class="ludic-input-icon">🏢</span>
                      <input type="text" name="edit_cnpj" id="edit-cnpj-input" class="ludic-input" value="${cnpjSeguro}" placeholder="00.000.000/0000-00" inputmode="numeric" />
                    </div>
                    <button type="button" id="btn-buscar-cnpj-edit" class="btn-ludic-turbo" title="Consultar dados da empresa na Receita Federal">
                      <span id="spinner-cnpj-edit" style="display:none;">⏳</span>
                      <span>🔍 Consultar CNPJ</span>
                    </button>
                  </div>
                  <div id="status-cnpj-edit" style="display:none; margin-top:8px; font-size:0.8rem; padding:8px 12px; border-radius:10px; font-weight:700;"></div>
                </div>

                <div class="ludic-grid-2">
                  <div class="ludic-field">
                    <label>Razão Social (Nome Oficial) *</label>
                    <div class="ludic-input-wrap">
                      <span class="ludic-input-icon">🏛️</span>
                      <input type="text" name="edit_razao_social" class="ludic-input" value="${razaoSocialSegura}" placeholder="Razão Social da Empresa" />
                    </div>
                  </div>
                  <div class="ludic-field">
                    <label>Nome Fantasia (Nome Comercial)</label>
                    <div class="ludic-input-wrap">
                      <span class="ludic-input-icon">🏷️</span>
                      <input type="text" name="edit_nome_fantasia" class="ludic-input" value="${nomeFantasiaSeguro}" placeholder="Nome Fantasia" />
                    </div>
                  </div>
                </div>

                <div class="ludic-field" style="margin-bottom:0;">
                  <label>Inscrição Estadual (IE)</label>
                  <div class="ludic-input-wrap">
                    <span class="ludic-input-icon">📑</span>
                    <input type="text" name="edit_ie" class="ludic-input" value="${escaparHtml(c.inscricaoEstadual || "")}" placeholder="Nº da Inscrição Estadual ou ISENTO" />
                  </div>
                </div>
              </div>
            </div>

            <!-- CARD 3: ENDEREÇO DE ENTREGA DAS IMPRESSORAS E FILAMENTOS -->
            <div class="client-modular-card">
              <div class="client-card-head">
                <div class="client-card-head-left">
                  <div class="client-card-icon-bubble" style="background:#ECFDF5; color:#059669; border-color:#D1FAE5;">📍</div>
                  <div>
                    <h4>Endereço de Entrega &amp; Logística</h4>
                    <p>Onde você receberá suas impressoras 3D, filamentos e peças com agilidade</p>
                  </div>
                </div>
                <span class="client-stat-tag" style="background:#ECFDF5; color:#059669;">Entrega Rápida</span>
              </div>

              <div class="ludic-grid-2">
                <div class="ludic-field">
                  <label>
                    <span>CEP *</span>
                    <span class="ludic-field-badge">Busca automática ViaCEP</span>
                  </label>
                  <div class="ludic-input-wrap">
                    <span class="ludic-input-icon">📫</span>
                    <input type="text" name="edit_cep" class="ludic-input" value="${escaparHtml(c.cep || "")}" placeholder="87501-000" inputmode="numeric" />
                  </div>
                </div>

                <div class="ludic-field">
                  <label>Número *</label>
                  <div class="ludic-input-wrap">
                    <span class="ludic-input-icon">🔢</span>
                    <input type="text" name="edit_numero" class="ludic-input" value="${escaparHtml(c.numero || "")}" placeholder="Ex: 6759" />
                  </div>
                </div>
              </div>

              <div class="ludic-field">
                <label>Endereço (Rua / Avenida) *</label>
                <div class="ludic-input-wrap">
                  <span class="ludic-input-icon">🛣️</span>
                  <input type="text" name="edit_logradouro" class="ludic-input" value="${escaparHtml(c.logradouro || "")}" placeholder="Ex: Av. Portugal" />
                </div>
              </div>

              <div class="ludic-grid-2">
                <div class="ludic-field">
                  <label>Bairro *</label>
                  <div class="ludic-input-wrap">
                    <span class="ludic-input-icon">🏘️</span>
                    <input type="text" name="edit_bairro" class="ludic-input" value="${escaparHtml(c.bairro || "")}" placeholder="Ex: Zona I-A" />
                  </div>
                </div>

                <div class="ludic-field">
                  <label>Complemento (Opcional)</label>
                  <div class="ludic-input-wrap">
                    <span class="ludic-input-icon">🚪</span>
                    <input type="text" name="edit_complemento" class="ludic-input" value="${escaparHtml(c.complemento || "")}" placeholder="Sala, Apto, Galpão..." />
                  </div>
                </div>
              </div>

              <div class="ludic-grid-2-1" style="margin-bottom:0;">
                <div class="ludic-field" style="margin-bottom:0;">
                  <label>Cidade *</label>
                  <div class="ludic-input-wrap">
                    <span class="ludic-input-icon">🏙️</span>
                    <input type="text" name="edit_cidade_nome" class="ludic-input" value="${escaparHtml(c.cidade || "Umuarama")}" placeholder="Umuarama" />
                  </div>
                </div>

                <div class="ludic-field" style="margin-bottom:0;">
                  <label>UF (Estado) *</label>
                  <div class="ludic-input-wrap">
                    <span class="ludic-input-icon">🇧🇷</span>
                    <input type="text" name="edit_uf" class="ludic-input" value="${escaparHtml(c.uf || "PR")}" placeholder="PR" maxlength="2" style="text-transform:uppercase;" />
                  </div>
                </div>
              </div>
            </div>

            <!-- CARD 4: PRIVACIDADE & LGPD -->
            <div class="client-modular-card">
              <div class="client-card-head">
                <div class="client-card-head-left">
                  <div class="client-card-icon-bubble" style="background:#FEF3C7; color:#D97706; border-color:#FDE68A;">🛡️</div>
                  <div>
                    <h4>Privacidade &amp; Gestão de Consentimentos (LGPD)</h4>
                    <p>Lei Geral de Proteção de Dados (Lei 13.709/2018) • Art. 8º e 18</p>
                  </div>
                </div>
                <span class="client-stat-tag" style="background:#FEF3C7; color:#D97706;">Art. 8º LGPD</span>
              </div>

              <p style="margin:0 0 16px; font-size:0.8rem; color:#64748B; line-height:1.5;">
                Você tem autonomia total para revogar autorizações a qualquer momento com um único clique.
                <a href="#modal-privacy-policy" id="link-abrir-privacidade-dados" style="color:#F04E23; text-decoration:underline; font-weight:700;">Ver Política de Privacidade Completa da Loja SJ 3D</a>.
              </p>

              <div style="display:flex; justify-content:space-between; align-items:center; gap:16px; background:#F8FAFC; border:1.5px solid #E2E8F0; border-radius:14px; padding:16px 18px; flex-wrap:wrap;">
                <div>
                  <strong style="font-size:0.88rem; color:#0F172A; display:block; margin-bottom:2px;">Comunicações e Ofertas (WhatsApp / E-mail)</strong>
                  <span style="font-size:0.78rem; color:#64748B;" id="txt-status-consent-mkt">Verificando status de consentimento...</span>
                </div>
                <button type="button" id="btn-toggle-consent-marketing" class="btn-ludic-turbo" style="height:40px; padding:0 16px; font-size:0.8rem;">
                  Alternar Autorização
                </button>
              </div>
            </div>

            <!-- BOTÃO PRINCIPAL DE SALVAR DADOS -->
            <button type="submit" class="btn-ludic-submit">
              <span>💾 Salvar Meus Dados Cadastrais &amp; Aprovar</span>
            </button>

            <!-- SELO DE SEGURANÇA E BLINDAGEM -->
            <div class="client-security-badge-footer">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
                <path d="m9 12 2 2 4-4"></path>
              </svg>
              <span>Seus dados são protegidos com hash criptográfico, isolamento estrito (RLS) e regras oficiais de blindagem e segurança da Loja SJ 3D.</span>
            </div>
          </form>
        </div>
      </div>
    `;

    // Eventos das Abas Internas da Área do Cliente
    container.querySelectorAll("[data-target-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        renderizarAreaCliente(btn.dataset.targetTab);
      });
    });

    // Evento de Voltar para a Loja
    container.querySelector("#btn-cliente-voltar-loja")?.addEventListener("click", () => {
      navegarParaCategoria("home");
    });

    // Evento de Logout do Cliente
    container.querySelector("#btn-cliente-sair")?.addEventListener("click", async () => {
      try {
        await window.SJ_SUPABASE?.auth?.logout?.();
      } catch (_) { }
      state.supabaseStoreUser = null;
      salvarClienteLocal(null);
      await sincronizarClienteLojaSupabase();
      mostrarToast("Você saiu da sua conta.", "info");
      navegarParaCategoria("home");
    });

    // Evento de Remoção de Favorito
    container.querySelectorAll("[data-del-fav]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleFavorito(btn.dataset.delFav);
      });
    });

    // Ação: Carregar Pedido Salvo de Volta no Carrinho
    container.querySelectorAll("[data-reload-order]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pedId = btn.dataset.reloadOrder;
        const pedido = pedidosCliente.find((p) => p.id === pedId);
        if (!pedido || !Array.isArray(pedido.itens) || pedido.itens.length === 0) {
          mostrarToast("Não foi possível carregar os itens deste pedido.", "warning");
          return;
        }

        if (state.itensCaixa.length > 0) {
          const confirma = confirm(
            `Seu carrinho já contém ${state.itensCaixa.length} item(ns). Deseja substituir pelo pedido ${pedId}?`
          );
          if (!confirma) return;
        }

        state.itensCaixa = JSON.parse(JSON.stringify(pedido.itens));
        atualizarCaixaLateral();
        abrirGavetaPedido();
        mostrarToast(
          `🛒 Pedido <strong>${pedId}</strong> carregado no seu carrinho! Você pode adicionar mais itens ou finalizar.`,
          "success"
        );
      });
    });

    // Ação: Excluir Pedido do Histórico do Cliente
    container.querySelectorAll("[data-del-order]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const pedId = btn.dataset.delOrder;
        if (!confirm(`Deseja realmente remover o pedido ${pedId} do seu histórico?`)) {
          return;
        }

        // Remove do localStorage do cliente
        if (c.id) {
          const list = obterPedidosClienteSalvos(c.id).filter((p) => p.id !== pedId);
          persistirPedidosClienteSalvos(c.id, list);
        }

        // Remove de window.SJ_DB.orcamentos se existir
        if (window.SJ_DB?.orcamentos?.excluir) {
          try {
            await window.SJ_DB.orcamentos.excluir(pedId);
          } catch (_) { }
        }

        mostrarToast(`🗑️ Pedido ${pedId} removido do histórico.`, "info");
        renderizarAreaCliente("pedidos");
      });
    });

    // Eventos de Explorar Catálogo
    container.querySelector("#btn-fav-explorar-catalogo")?.addEventListener("click", () => {
      navegarParaCategoria("todos");
    });
    container.querySelector("#btn-pedidos-explorar")?.addEventListener("click", () => {
      navegarParaCategoria("todos");
    });

    // Formulário de Edição de Perfil e Dados de Nota Fiscal
    const formEdit = container.querySelector("#form-client-edit-profile");
    if (formEdit) {
      aplicarMascaraTelefone(formEdit.querySelector('input[name="edit_whatsapp"]'));
      aplicarMascaraCpfApenas(formEdit.querySelector('input[name="edit_cpf"]'));

      const chkEditNf = formEdit.querySelector("#chk-edit-precisa-nf");
      const wrapEditNf = formEdit.querySelector("#edit-nf-fields-wrap");
      chkEditNf?.addEventListener("change", () => {
        if (wrapEditNf) wrapEditNf.style.display = chkEditNf.checked ? "grid" : "none";
      });

      aplicarMascaraCnpjComAutoBusca(
        formEdit.querySelector('input[name="edit_cnpj"]'),
        (dados) => {
          if (!dados) return;
          const razaoInp = formEdit.querySelector('input[name="edit_razao_social"]');
          const fantInp = formEdit.querySelector('input[name="edit_nome_fantasia"]');
          const cepInp = formEdit.querySelector('input[name="edit_cep"]');
          const logInp = formEdit.querySelector('input[name="edit_logradouro"]');
          const numInp = formEdit.querySelector('input[name="edit_numero"]');
          const baiInp = formEdit.querySelector('input[name="edit_bairro"]');
          const compInp = formEdit.querySelector('input[name="edit_complemento"]');
          const cidInp = formEdit.querySelector('input[name="edit_cidade_nome"]');
          const ufInp = formEdit.querySelector('input[name="edit_uf"]');
          const zapInp = formEdit.querySelector('input[name="edit_whatsapp"]');

          if (razaoInp && dados.razao_social) razaoInp.value = dados.razao_social;
          if (fantInp && (dados.nome_fantasia || dados.razao_social)) fantInp.value = dados.nome_fantasia || dados.razao_social;
          if (cepInp && dados.cep) cepInp.value = formatarCep(dados.cep);
          if (logInp && dados.logradouro) {
            logInp.value = dados.descricao_tipo_de_logradouro
              ? `${dados.descricao_tipo_de_logradouro} ${dados.logradouro}`.trim()
              : dados.logradouro;
          }
          if (numInp && dados.numero) numInp.value = dados.numero;
          if (baiInp && dados.bairro) baiInp.value = dados.bairro;
          if (compInp && dados.complemento) compInp.value = dados.complemento;
          if (cidInp && dados.municipio) cidInp.value = dados.municipio;
          if (ufInp && dados.uf) ufInp.value = dados.uf;
          if (zapInp && !zapInp.value && dados.ddd_telefone_1) {
            zapInp.value = dados.ddd_telefone_1;
            aplicarMascaraTelefone(zapInp);
          }
        },
        formEdit.querySelector("#btn-buscar-cnpj-edit"),
        formEdit.querySelector("#status-cnpj-edit"),
        formEdit.querySelector("#spinner-cnpj-edit")
      );

      aplicarMascaraCep(formEdit.querySelector('input[name="edit_cep"]'), (dadosCep) => {
        const logInp = formEdit.querySelector('input[name="edit_logradouro"]');
        const baiInp = formEdit.querySelector('input[name="edit_bairro"]');
        const cidInp = formEdit.querySelector('input[name="edit_cidade_nome"]');
        const ufInp = formEdit.querySelector('input[name="edit_uf"]');
        if (logInp && dadosCep.logradouro) logInp.value = dadosCep.logradouro;
        if (baiInp && dadosCep.bairro) baiInp.value = dadosCep.bairro;
        if (cidInp && dadosCep.localidade) cidInp.value = dadosCep.localidade;
        if (ufInp && dadosCep.uf) ufInp.value = dadosCep.uf;
      });

      formEdit.addEventListener("submit", async (e) => {
        e.preventDefault();
        const nome = String(formEdit.querySelector('input[name="edit_nome"]')?.value || "").trim();
        const whatsapp = String(formEdit.querySelector('input[name="edit_whatsapp"]')?.value || "").trim();
        const cpf = String(formEdit.querySelector('input[name="edit_cpf"]')?.value || "").trim();
        const precisaNotaFiscal = Boolean(formEdit.querySelector('input[name="edit_precisa_nf"]')?.checked);
        const cnpj = String(formEdit.querySelector('input[name="edit_cnpj"]')?.value || "").trim();
        const razaoSocial = String(formEdit.querySelector('input[name="edit_razao_social"]')?.value || "").trim();
        const nomeFantasia = String(formEdit.querySelector('input[name="edit_nome_fantasia"]')?.value || "").trim();
        const cep = String(formEdit.querySelector('input[name="edit_cep"]')?.value || "").trim();
        const inscricaoEstadual = String(formEdit.querySelector('input[name="edit_ie"]')?.value || "").trim();
        const logradouro = String(formEdit.querySelector('input[name="edit_logradouro"]')?.value || "").trim();
        const numero = String(formEdit.querySelector('input[name="edit_numero"]')?.value || "").trim();
        const bairro = String(formEdit.querySelector('input[name="edit_bairro"]')?.value || "").trim();
        const complemento = String(formEdit.querySelector('input[name="edit_complemento"]')?.value || "").trim();
        const cidade = String(formEdit.querySelector('input[name="edit_cidade_nome"]')?.value || "Umuarama").trim();
        const uf = String(formEdit.querySelector('input[name="edit_uf"]')?.value || "PR").trim().toUpperCase();

        const checkCpfEdit = validarCpfOficial(cpf);
        if (!checkCpfEdit) {
          const inpCpf = formEdit.querySelector('input[name="edit_cpf"]');
          atualizarFeedbackVisualCpf(inpCpf, true);
          inpCpf?.focus();
          const msg = "CPF do Titular inválido. Digite um CPF válido com 11 dígitos.";
          mostrarToast(msg, "error");
          alert(msg);
          return;
        }

        if (precisaNotaFiscal && cnpj) {
          const checkCnpjEdit = validarCnpjOficial(cnpj);
          if (!checkCnpjEdit) {
            const inpCnpj = formEdit.querySelector('input[name="edit_cnpj"]');
            inpCnpj?.focus();
            const msg = "CNPJ informado inválido. Verifique os 14 dígitos da empresa.";
            mostrarToast(msg, "error");
            alert(msg);
            return;
          }
        }

        const atualizado = {
          ...state.clienteLogado,
          nome,
          whatsapp,
          cpf,
          cnpjCpf: cpf,
          cnpj,
          razaoSocial,
          nomeFantasia,
          precisaNotaFiscal,
          cep,
          inscricaoEstadual,
          logradouro,
          numero,
          bairro,
          complemento,
          cidade,
          uf,
          cidadeUf: `${cidade} / ${uf}`
        };

        const validacao = validarDadosCliente(atualizado, precisaNotaFiscal);
        if (!validacao.valido) {
          mostrarToast(validacao.mensagem, "error");
          alert(validacao.mensagem);
          return;
        }

        atualizado.cadastroAprovado = true;
        state.precisaNotaFiscalPedido = precisaNotaFiscal;
        salvarClienteLocal(atualizado);

        // Atualiza na nuvem
        if (window.SJ_SUPABASE?.clientes?.cadastrar) {
          try {
            await window.SJ_SUPABASE.clientes.cadastrar({
              id: atualizado.id,
              nome,
              cnpjCpf: cnpj ? `${cpf} | CNPJ: ${cnpj}` : cpf,
              whatsapp,
              email: atualizado.email,
              endereco: formatarEnderecoCompletoCliente(atualizado),
              bairroCidadeUf: `${bairro ? bairro + " - " : ""}${cidade}/${uf}`
            });
          } catch (_) { }
        }

        mostrarToastNotificacao("✅ Dados cadastrais e fiscais aprovados e salvos com sucesso!", "sucesso");
        renderizarAreaCliente("dados");
      });
    }

    // Gestão de Consentimento LGPD (Área do Cliente)
    const linkPrivacidadeDados = container.querySelector("#link-abrir-privacidade-dados");
    linkPrivacidadeDados?.addEventListener("click", (e) => {
      e.preventDefault();
      abrirModalPoliticaPrivacidade();
    });

    const txtStatusConsent = container.querySelector("#txt-status-consent-mkt");
    const btnToggleConsent = container.querySelector("#btn-toggle-consent-marketing");

    if (txtStatusConsent && btnToggleConsent && c.email) {
      let consentimentoAtivo = false;
      const verificarConsentimento = async () => {
        if (window.SJ_SUPABASE?.consentimentos?.listar) {
          try {
            const lista = await window.SJ_SUPABASE.consentimentos.listar(c.email);
            const mkt = lista.find((item) => item.finalidade === "comunicacoes_marketing");
            consentimentoAtivo = Boolean(mkt && mkt.consentimento_concedido && !mkt.revogado_em);
          } catch (_) {
            consentimentoAtivo = false;
          }
        }
        if (consentimentoAtivo) {
          txtStatusConsent.innerHTML = '<span style="color:#059669; font-weight:700;">🟢 Ativo</span> — Você autorizou o recebimento de promoções e novidades.';
          btnToggleConsent.textContent = "Revogar Consentimento";
          btnToggleConsent.style.background = "#DC2626";
        } else {
          txtStatusConsent.innerHTML = '<span style="color:#64748B; font-weight:700;">⚪ Desativado</span> — Nenhuma mensagem comercial não solicitada será enviada.';
          btnToggleConsent.textContent = "Autorizar Recebimento";
          btnToggleConsent.style.background = "#0F172A";
        }
      };

      verificarConsentimento();

      btnToggleConsent.addEventListener("click", async () => {
        btnToggleConsent.disabled = true;
        btnToggleConsent.textContent = "Aguarde...";
        try {
          if (consentimentoAtivo) {
            await window.SJ_SUPABASE.consentimentos.revogar(c.email, "comunicacoes_marketing", "Revogado pelo cliente na aba Meus Dados");
            mostrarToast("Consentimento revogado com sucesso. Você não receberá mais ofertas.", "info");
          } else {
            await window.SJ_SUPABASE.consentimentos.registrar({
              titularIdentificador: c.email,
              titularTipo: "cliente",
              finalidade: "comunicacoes_marketing",
              versaoTermo: "v1.0",
              consentimentoConcedido: true,
              canal: "web"
            });
            mostrarToast("Consentimento concedido com sucesso!", "success");
          }
        } catch (err) {
          mostrarToast("Erro ao atualizar consentimento: " + err.message, "error");
        } finally {
          btnToggleConsent.disabled = false;
          await verificarConsentimento();
        }
      });
    }
  }

  // Handler Global para Cliques de Favoritar e Minha Conta
  document.addEventListener("click", (e) => {
    // Clique no coração de favoritar
    const btnFav = e.target.closest("[data-toggle-fav]");
    if (btnFav) {
      e.preventDefault();
      e.stopPropagation();
      toggleFavorito(btnFav.dataset.toggleFav);
      return;
    }

    // Clique no botão Favoritos do Header -> abre aba Favoritos em /conta
    const btnHeaderFav = e.target.closest("#header-fav-btn");
    if (btnHeaderFav) {
      e.preventDefault();
      window.location.href = "/conta?aba=favoritos";
      return;
    }

    // Clique no botão Minha Conta / Entrar do Header
    const btnHeaderAcc = e.target.closest("#header-account-btn");
    if (btnHeaderAcc) {
      e.preventDefault();
      const usuarioAtivo = state.supabaseStoreUser || state.clienteLogado;
      const pop = document.getElementById("store-user-popover");
      if (!usuarioAtivo || !pop) {
        window.location.href = "/conta";
        return;
      }
      const abrir = !pop.classList.contains("is-open");
      pop.classList.toggle("is-open", abrir);
      btnHeaderAcc.setAttribute("aria-expanded", abrir ? "true" : "false");
      return;
    }

    // Fechar menu compacto da conta ao clicar fora
    const storePop = document.getElementById("store-user-popover");
    if (storePop?.classList.contains("is-open") && !e.target.closest("#store-acct-anchor")) {
      storePop.classList.remove("is-open");
      document.getElementById("header-account-btn")?.setAttribute("aria-expanded", "false");
    }

    // Logout direto pelo menu compacto da conta na loja
    if (e.target.closest("#btn-store-menu-logout")) {
      e.preventDefault();
      if (storePop) storePop.classList.remove("is-open");
      document.getElementById("header-account-btn")?.setAttribute("aria-expanded", "false");
      (async () => {
        try {
          await window.SJ_SUPABASE?.auth?.logout?.();
        } catch (_) { }
        state.supabaseStoreUser = null;
        salvarClienteLocal(null);
        await sincronizarClienteLojaSupabase();
        if (state.categoriaMenu === "minha-conta") {
          navegarParaCategoria("home");
        }
        mostrarToast("Você saiu da sua conta.", "info");
      })();
      return;
    }

    // Botões no carrinho ou banner que convidam ao cadastro -> abre /conta
    const btnOpenCad = e.target.closest("[data-open-cadastro]");
    if (btnOpenCad) {
      e.preventDefault();
      window.location.href = "/conta";
      return;
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      const pop = document.getElementById("store-user-popover");
      const btn = document.getElementById("header-account-btn");
      if (pop?.classList.contains("is-open")) {
        pop.classList.remove("is-open");
        btn?.setAttribute("aria-expanded", "false");
        btn?.focus();
      }
    }
  });

  function gerarBannerPromocionalSecaoHtml() {
    const b = obterConfigBannerPromocao();
    if (!b.exibirBannerSecaoImpressoras) return "";

    const styleInline = gerarEstiloBgBannerPromocao(b.imagemFundo);
    const btn1Href = sanitizarUrlSegura(
      b.btn1Url,
      "https://wa.me/5544991351318?text=Ol%C3%A1%20Loja%20SJ%203D!%20Vi%20o%20banner%20do%20site%20e%20quero%20mais%20informa%C3%A7%C3%B5es%20sobre%20o%20Sorteio%20da%20Bambu%20Lab%20A1%20Mini!"
    );

    return `
      <div class="natal-raffle-banner full-bleed-raffle-banner clean-raffle-banner" style="${escaparHtml(styleInline)}">
        <button type="button" class="admin-quick-edit-btn admin-banner-edit-btn" data-admin-edit-banner="1" title="Editar este banner promocional">
          ✏️ Editar Banner de Promoção
        </button>
        <div class="natal-raffle-info-col">
          <div class="natal-raffle-badges">
            ${b.badge ? `<span class="raffle-pill-orange">${escaparHtml(b.badge)}</span>` : ""}
            ${b.dataSorteio ? `<span class="raffle-pill-date">📅 ${escaparHtml(b.dataSorteio)}</span>` : ""}
          </div>
          <div class="raffle-hero-heading-block">
            ${b.tituloKicker ? `<span class="raffle-kicker-line">${escaparHtml(b.tituloKicker)}</span>` : ""}
            <h3 class="raffle-big-model">${sanitizarHtmlBasico(b.tituloPrincipal || "SORTEIO <em>BAMBU LAB A1 MINI</em>")}</h3>
            ${b.subtituloPremio ? `<span class="raffle-sub-prize">${escaparHtml(b.subtituloPremio)}</span>` : ""}
          </div>

          <div class="raffle-clean-summary-pill">
            <span>🎟️ ${escaparHtml(b.precoDestaque || "1 Filamento = 1 Cupom • 1 Impressora = 10 Cupons • Cupons Grátis na Loja Física")}</span>
          </div>

          <div class="natal-raffle-actions">
            <a
              href="${escaparHtml(btn1Href)}"
              target="_blank"
              rel="noopener noreferrer"
              class="btn-raffle-whatsapp"
            >
              ${escaparHtml(b.btn1Texto || "Garantir Cupons no WhatsApp →")}
            </a>
            <button type="button" class="btn-raffle-saiba-mais" data-open-raffle-modal="1">
              ℹ️ Saiba Mais &amp; Regulamento
            </button>
          </div>
          <div class="raffle-clean-store-footnote">
            📍 Showroom em Umuarama: Av. Portugal, 6759 • Participe também presencialmente!
          </div>
        </div>
      </div>
    `;
  }

  // Extrai o valor numérico e texto do parcelamento (10x) das impressoras 3D
  function extrairDadosParcelamentoImpressora(item) {
    const vistaStr = item.precoVista || "";
    const vistaVal = Number(item.precoVistaValor || 0);
    const parcRaw = String(item.precoParcelado || "").replace(/^ou\s+/i, "").trim();

    // Ex: "10x de R$ 217,90" -> extrai 10 e 217,90
    const match = parcRaw.match(/(\d+)\s*x\s*(?:de\s*)?R\$\s*([\d.]+,\d{2})/i);
    if (match) {
      const qtdParcelas = Number(match[1]) || 10;
      const valParcela = Number(match[2].replace(/\./g, "").replace(",", ".")) || 0;
      const totalPrazo = Math.round(qtdParcelas * valParcela * 100) / 100;
      return {
        vistaTexto: vistaStr,
        vistaValor: vistaVal,
        vistaSub: item.precoParcelado || "",
        parceladoMain: `${qtdParcelas}x de R$ ${match[2]}`,
        parceladoSub: `Total a prazo: ${formatarMoedaBR(totalPrazo)} (ou ${vistaStr} à vista)`,
        parceladoValorTotal: totalPrazo,
        parceladoTextoCurto: `${qtdParcelas}x de R$ ${match[2]} (${formatarMoedaBR(totalPrazo)})`
      };
    }

    return {
      vistaTexto: vistaStr,
      vistaValor: vistaVal,
      vistaSub: item.precoParcelado || "",
      parceladoMain: parcRaw || vistaStr,
      parceladoSub: vistaStr ? `À vista: ${vistaStr}` : "",
      parceladoValorTotal: vistaVal,
      parceladoTextoCurto: parcRaw || vistaStr
    };
  }

  // Modal Comparador Oficial das Impressoras 3D ("Qual Impressora Escolher?")
  function abrirModalCompararImpressoras() {
    const modal = document.getElementById("modal-printer-compare");
    const bodyEl = document.getElementById("printer-compare-dynamic-body");
    if (!modal || !bodyEl) return;

    const impressoras = (window.SITE_DATA.catalogo || []).filter((i) => i.categoria === "impressoras");

    const metadadosExtras = {
      "imp-bambu-a1-mini": {
        volume: "180 × 180 × 180 mm³",
        multicor: "1 Cor (Expansível c/ AMS Lite)",
        estrutura: "Aberta Compacta",
        perfil: "Iniciantes, Hobbistas & Presente"
      },
      "imp-bambu-a1-mini-combo": {
        volume: "180 × 180 × 180 mm³",
        multicor: "Até 4 Cores (AMS Lite Incluso)",
        estrutura: "Aberta Compacta + AMS Lite",
        perfil: "Miniaturas Coloridas & Chaveiros"
      },
      "imp-bambu-a1-normal": {
        volume: "256 × 256 × 256 mm³",
        multicor: "1 Cor (Expansível c/ AMS Lite)",
        estrutura: "Aberta Grande Volume",
        perfil: "Peças Maiores, Cosplay & Produção"
      },
      "imp-bambu-a1-combo": {
        volume: "256 × 256 × 256 mm³",
        multicor: "Até 4 Cores (AMS Lite Incluso)",
        estrutura: "Aberta Grande Volume + AMS",
        perfil: "Campeã de Vendas • Produção Multicor"
      },
      "imp-bambu-p2s": {
        volume: "256 × 256 × 256 mm³",
        multicor: "Até 4 Cores (AMS Fechado Incluso)",
        estrutura: "CoreXY Fechada (ABS/ASA/Nylon)",
        perfil: "Engenharia & Uso Profissional"
      },
      "imp-snapmaker": {
        volume: "Grande Volume Industrial",
        multicor: "4 Cabeçotes Independentes Reais",
        estrutura: "Multicabeçote Alta Velocidade",
        perfil: "Multicor Zero Desperdício"
      }
    };

    bodyEl.innerHTML = `
      <div class="raffle-modal-hero-summary">
        <span class="raffle-modal-kicker">Guia rápido de escolha • Pronta entrega em Umuarama</span>
        <h2 id="printer-compare-title" class="raffle-modal-main-title">Compare nossas Impressoras 3D lado a lado</h2>
        <p class="raffle-modal-subtitle">Nota fiscal, garantia oficial e suporte técnico especializado da Loja SJ 3D.</p>
      </div>

      <div class="printer-compare-table-wrap">
        <table class="printer-compare-table">
          <thead>
            <tr>
              <th>Modelo</th>
              <th>Volume de Impressão</th>
              <th>Sistema Multicor (AMS)</th>
              <th>Estrutura</th>
              <th>Ideal Para</th>
              <th>Valor (À Vista / 10x)</th>
              <th>Ação</th>
            </tr>
          </thead>
          <tbody>
            ${impressoras
        .map((imp) => {
          const extra = metadadosExtras[imp.id] || {};
          const ft = imp.fichaTecnica || {};
          const vol = ft["Volume de Impressão"] || extra.volume || "256 × 256 × 256 mm³";
          const multi = ft["Sistema Multicor"] || extra.multicor || "Multicor";
          const estr = ft["Arquitetura"] || extra.estrutura || "Alta Velocidade";
          const ideal = extra.perfil || imp.subtitulo || "Produção 3D";
          return `
                  <tr>
                    <td>
                      <div class="compare-model-cell" data-compare-open="${imp.id}">
                        <img src="${imp.imagem}" alt="${imp.nome}" />
                        <div>
                          <span class="compare-brand-tag">${imp.marca}</span>
                          <strong>${imp.nome}</strong>
                        </div>
                      </div>
                    </td>
                    <td><strong>${vol}</strong></td>
                    <td>${multi}</td>
                    <td>${estr}</td>
                    <td><span class="compare-ideal-pill">${ideal}</span></td>
                    <td>
                      <strong class="compare-price-vista">${imp.precoVista || "Sob consulta"}</strong>
                      <small class="compare-price-parc">${imp.precoParcelado || ""}</small>
                    </td>
                    <td>
                      <button type="button" class="compare-open-btn" data-compare-open="${imp.id}">
                        Ver Detalhes →
                      </button>
                    </td>
                  </tr>
                `;
        })
        .join("")}
          </tbody>
        </table>
      </div>

      <div class="raffle-modal-footer-actions">
        <a href="https://wa.me/5544991351318?text=Ol%C3%A1%20Loja%20SJ%203D!%20Estou%20comparando%20as%20impressoras%203D%20no%20site%20e%20gostaria%20de%20ajuda%20para%20escolher%20o%20melhor%20modelo!" target="_blank" rel="noopener" class="btn-raffle-whatsapp">
          💬 Tirar Dúvida com Especialista no WhatsApp
        </a>
        <button type="button" class="raffle-modal-btn-done" id="btn-close-compare-footer">
          Fechar Comparativo
        </button>
      </div>
    `;

    bodyEl.querySelector("#btn-close-compare-footer")?.addEventListener("click", fecharModalCompararImpressoras);
    bodyEl.querySelectorAll("[data-compare-open]").forEach((el) => {
      el.addEventListener("click", () => {
        const id = el.dataset.compareOpen;
        fecharModalCompararImpressoras();
        abrirPaginaProduto(id);
      });
    });

    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function fecharModalCompararImpressoras() {
    const modal = document.getElementById("modal-printer-compare");
    if (!modal) return;
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  document.getElementById("btn-close-printer-compare")?.addEventListener("click", fecharModalCompararImpressoras);
  document.getElementById("modal-printer-compare")?.addEventListener("click", (e) => {
    if (e.target.id === "modal-printer-compare") fecharModalCompararImpressoras();
  });
  document.addEventListener("click", (e) => {
    const btnComp = e.target.closest("[data-open-printer-compare]");
    if (btnComp) {
      e.preventDefault();
      abrirModalCompararImpressoras();
    }
  });

  function encurtarOpcaoVariacaoImpressora(opRaw) {
    const op = String(opRaw || "").trim();
    const low = op.toLowerCase();
    if (low.startsWith("somente impressora")) return "Somente impressora";
    if (low.includes("ams lite")) return "Com AMS Lite";
    if (low.includes("fechada + ams")) return "P2S + AMS";
    if (low.includes("4 cabeçotes")) return "4 cabeçotes";
    if (low.includes("filamento pla a escolher")) return "+ PLA";
    if (low.includes("filamentos masterprint")) return "+ Masterprint";
    if (low.includes("filamentos bambu lab rfid")) return "+ Bambu RFID";
    if (low.includes("pla / petg / abs")) return "+ Kit filamentos";
    if (low.includes("filamentos multicores")) return "+ Kit multicores";
    if (low.includes("sorteio")) return "Cupom sorteio";
    if (low.includes("retirada / envio")) return "Retirada / envio";
    return op.length > 22 ? `${op.slice(0, 20).trim()}…` : op;
  }

  // 2. Renderiza um Card Ultra-Clean na Grade Principal (Design System Unificado SJ 3D)
  function gerarCardHTML(item) {
    const marcaAtual = state.marcaNoCardOverride[item.id] || item.marca;
    const isBambu = marcaAtual === "Bambu Lab";

    let imagemBase = item.imagem;
    let imagemCard = item.imagem;
    let tituloCard = item.nome;
    let listaCores = null;
    let opcoesSelect1 = item.select1Opcoes || ["Padrão"];

    if (item.tipoFilamento) {
      if (!item.imagemCustomizada) {
        imagemBase = isBambu
          ? "assets/produtos/pla-bambulab.jpg"
          : "assets/produtos/pla-maxprint.jpg";
        imagemCard = imagemBase;
      }
      listaCores = obterPaletaPorChave(item.usaCoresDinamicas, isBambu);

      // Rótulos curtos para o primeiro select não cortar o texto ("1KG" / "Refil")
      opcoesSelect1 =
        Array.isArray(item.select1Opcoes) && item.select1Opcoes.length > 0 && item.opcoesCustomizadas
          ? item.select1Opcoes
          : isBambu
            ? ["1KG", "Refil"]
            : ["1KG"];

      if (!item.nomeCustomizado) {
        if (item.id === "fil-pla-bambulab") {
          tituloCard = "PLA Bambu Lab";
        } else if (item.id === "fil-pla-maxprint") {
          tituloCard = "PLA Masterprint";
        } else if (item.id.includes("silk")) {
          tituloCard = "PLA Silk Masterprint";
        } else if (item.id.includes("petg")) {
          tituloCard = "PETG Masterprint";
        } else if (item.id.includes("tpu")) {
          tituloCard = "TPU Flexível Masterprint";
        } else if (item.id.includes("abs")) {
          tituloCard = "ABS & Especiais Masterprint";
        }
      }
    } else if (item.categoria === "impressoras" && !item.opcoesCustomizadas) {
      opcoesSelect1 =
        Number(item.precoVistaValor || 0) > 0
          ? ["À Vista", "10x"]
          : (Array.isArray(item.select1Opcoes) && item.select1Opcoes.length > 0
            ? item.select1Opcoes
            : ["Consultar condições no WhatsApp"]);
    }

    const select1Html = opcoesSelect1
      .map((op) => `<option value="${op}">${op}</option>`)
      .join("");

    let select2Html = "";
    let filtroInicial = "none";
    let corInicialObj = null;
    let swatchesHtml = "";

    if (item.tipoFilamento && listaCores && listaCores.length > 0) {
      const idxInicial =
        item.corInicialIndex && listaCores[item.corInicialIndex] ? item.corInicialIndex : 0;
      corInicialObj = listaCores[idxInicial];
      filtroInicial = corInicialObj?.filtroCss || "none";
      if (item.imagemCustomizada) {
        imagemCard = item.imagem;
        filtroInicial = "none";
      } else if (corInicialObj?.usaFotoCatalogoDireta && corInicialObj?.imgCatalogo) {
        imagemCard = corInicialObj.imgCatalogo;
        filtroInicial = "none";
      }

      select2Html = listaCores
        .map((cor, idx) => {
          const nomeLimpo = (cor.nome || "").replace(/\s*1kg$/i, "");
          const codStr = cor.cod ? ` — CÓD. ${cor.cod}` : "";
          const stCor = cor.estoqueStatus || "disponivel";
          const tagEst = stCor === "esgotado" ? " [ESGOTADO]" : stCor === "poucas_unidades" ? " [POUCAS UNID.]" : "";
          return `<option value="${idx}" data-hex="${cor.hex}" data-nome="${cor.nome}" data-cod="${cor.cod || ""
            }" data-preco="${cor.preco || ""}" data-valor="${cor.valor || 0}" data-filtro="${cor.filtroCss
            }" data-img-catalogo="${cor.imgCatalogo || ""}" data-foto-direta="${cor.usaFotoCatalogoDireta ? "1" : "0"
            }" data-img-base="${imagemBase}" data-estoque="${stCor}" ${idx === idxInicial ? "selected" : ""
            }>${nomeLimpo}${codStr} (${cor.preco || ""})${tagEst}</option>`;
        })
        .join("");

      const maxDots = 7;
      const coresVisiveis = listaCores.slice(0, maxDots);
      const restantes = Math.max(0, listaCores.length - maxDots);
      swatchesHtml = `
        <div class="color-swatches-strip" id="swatches-${item.id}" aria-label="Troca rápida de cor">
          ${coresVisiveis
          .map(
            (cor, idx) => `
              <button
                type="button"
                class="color-swatch-dot ${idx === idxInicial ? "active" : ""}"
                style="background-color: ${cor.hex};"
                data-swatch-card="${item.id}"
                data-swatch-index="${idx}"
                title="${cor.nome} — CÓD. ${cor.cod} (${cor.preco})"
                aria-label="Selecionar cor ${cor.nome}"
              ></button>
            `
          )
          .join("")}
          ${restantes > 0
          ? `<button type="button" class="color-swatch-more" data-open-modal="${item.id}" title="Ver todas as ${listaCores.length} cores disponíveis">+${restantes} cores</button>`
          : ""
        }
        </div>
      `;
    } else {
      select2Html = (item.select2Opcoes || ["Padrão"])
        .map((op) => `<option value="${op}">${op}</option>`)
        .join("");
    }

    const dadosImp = item.categoria === "impressoras" ? extrairDadosParcelamentoImpressora(item) : null;
    const precoInicialExibicao = corInicialObj?.preco || item.precoVista || "";
    const parcelaCurta =
      !item.tipoFilamento && item.precoParcelado
        ? `<span class="clean-price-sub" id="price-sub-${item.id}">${item.precoParcelado}</span>`
        : "";

    const ehPecaSobConsulta =
      item.categoria === "pecas" &&
      (Number(item.precoVistaValor || 0) <= 0 ||
        String(item.precoVista || "Sob consulta").toLowerCase().includes("consulta"));

    const ehImpressoraCard = item.categoria === "impressoras";
    const ehImpressoraSobConsulta =
      ehImpressoraCard &&
      (Number(item.precoVistaValor || 0) <= 0 ||
        String(item.precoVista || "").toLowerCase().includes("consulta"));

    function formatarPrecoGrandeImpressora(precoStr) {
      const limpo = String(precoStr || "").trim();
      const m = limpo.match(/^R\$\s*([\d.]+)(,\d{2})?$/i);
      if (!m) return escaparHtml(limpo);
      const inteiro = m[1];
      const dec = m[2] || "";
      return `<span class="printer-price-rs">R$</span><span class="printer-price-int">${escaparHtml(inteiro)}</span>${dec ? `<span class="printer-price-dec">${escaparHtml(dec)}</span>` : ""}`;
    }

    const priceLineHtml = item.categoria === "pecas"
      ? `
        <div class="combo-card-peca-clean-meta">
          <span class="peca-clean-sub">${escaparHtml(item.compatibilidade || item.marca || "Bambu Lab Original")}</span>
          <div class="combo-card-clean-price">
            <strong id="price-val-${item.id}">${escaparHtml(item.precoVista || "Sob consulta")}</strong>
          </div>
        </div>
      `
      : ehImpressoraCard
        ? (
          ehImpressoraSobConsulta
            ? `
              <div class="printer-price-showcase is-consult">
                <span class="printer-consult-pill">💬 ATENDIMENTO EXCLUSIVO</span>
                <strong class="printer-price-consult-title" id="price-val-${item.id}">Sob Consulta</strong>
                <span class="printer-parc-line">Condições especiais no WhatsApp</span>
              </div>
            `
            : `
              <div class="printer-price-showcase">
                <span class="printer-pix-pill">⚡ NO PIX À VISTA</span>
                <strong class="printer-price-big" id="price-val-${item.id}">${formatarPrecoGrandeImpressora(precoInicialExibicao)}</strong>
                ${item.precoParcelado ? `<span class="printer-parc-line" id="price-sub-${item.id}">💳 ${escaparHtml(item.precoParcelado)} no cartão</span>` : ""}
              </div>
            `
        )
        : (precoInicialExibicao
          ? `
        <div class="combo-card-clean-price">
          <strong id="price-val-${item.id}">${precoInicialExibicao}</strong>
          ${parcelaCurta}
        </div>
      `
          : "");

    const codBadgeHtml =
      item.tipoFilamento && corInicialObj?.cod
        ? `<span class="card-cod-badge" id="cod-badge-${item.id}">CÓD. ${corInicialObj.cod}</span>`
        : "";

    const statusInicial = (corInicialObj && corInicialObj.estoqueStatus)
      ? corInicialObj.estoqueStatus
      : (item.estoqueStatus || "disponivel");
    const ehEsgotado = statusInicial === "esgotado";
    const ehPoucas = statusInicial === "poucas_unidades";

    const stockBadgeCardHtml = `<span class="card-stock-badge status-${statusInicial}" id="stock-badge-${item.id}" style="${statusInicial === "disponivel" ? "display:none;" : ""}">${ehEsgotado ? "Esgotado" : ehPoucas ? "Poucas unidades" : ""}</span>`;

    const opcoesSelect2 = item.select2Opcoes || ["Padrão"];
    const mostrarSel1 =
      item.categoria !== "impressoras" &&
      item.categoria !== "pecas" &&
      !item.variantesDiametro &&
      Array.isArray(opcoesSelect1) &&
      opcoesSelect1.length > 1;
    const usarChipsImpressora = false;
    const mostrarSel2 =
      item.categoria !== "pecas" &&
      !ehImpressoraCard &&
      !item.variantesDiametro &&
      !usarChipsImpressora &&
      (Boolean(item.tipoFilamento) ||
        (Array.isArray(opcoesSelect2) &&
          opcoesSelect2.length > 1 &&
          !(opcoesSelect2.length === 1 && opcoesSelect2[0] === "Padrão")));
    const ocultarLinhaSelects = !mostrarSel1 && !mostrarSel2;

    const chipsVariacaoImpressoraHtml = usarChipsImpressora
      ? `
        <div class="sj-card-chips-group" role="group" aria-label="Opções de ${escaparHtml(tituloCard)}">
          ${opcoesSelect2
        .map(
          (op, idx) => `
              <button
                type="button"
                class="sj-card-var-chip ${idx === 0 ? "active" : ""}"
                data-var-chip="${item.id}"
                data-var-val="${escaparHtml(op)}"
                aria-pressed="${idx === 0 ? "true" : "false"}"
                title="${escaparHtml(op)}"
              >${escaparHtml(encurtarOpcaoVariacaoImpressora(op))}</button>
            `
        )
        .join("")}
        </div>
      `
      : "";

    const waPecaUrl = `https://wa.me/5544991351318?text=${encodeURIComponent(
      `Olá Loja SJ 3D! Gostaria de consultar disponibilidade e valor de: ${tituloCard}`
    )}`;

    const galeriaHoverCard =
      !item.tipoFilamento && Array.isArray(item.galeria) && item.galeria.length > 1
        ? String(item.galeria[1] || "").trim()
        : "";

    const tagDestaqueCardHtml =
      ehImpressoraCard && item.tagDestaque
        ? `<span class="printer-card-pill-badge">${escaparHtml(item.tagDestaque)}</span>`
        : "";

    return `
      <article
        class="combo-filament-card ${ehImpressoraCard ? "is-printer-card" : ""} ${ehEsgotado ? "is-out-of-stock" : ""}"
        data-item-id="${item.id}"
        ${dadosImp
        ? `data-vista-txt="${dadosImp.vistaTexto}" data-vista-sub="${dadosImp.vistaSub}" data-parc-main="${dadosImp.parceladoMain}" data-parc-sub="${dadosImp.parceladoSub}"`
        : ""
      }
      >
        <button type="button" class="admin-quick-edit-btn" data-admin-edit-prod="${item.id}" title="Editar foto, preço, estoque e descrição deste produto">
          Editar
        </button>

        <div class="combo-image-wrap ${galeriaHoverCard ? "has-hover-gallery" : ""}" data-open-modal="${item.id}" title="Ver detalhes de ${escaparHtml(tituloCard)}">
          ${tagDestaqueCardHtml}
          <button type="button" class="card-fav-btn ${isFavorito(item.id) ? "active" : ""}" data-toggle-fav="${item.id}" aria-label="Favoritar ${escaparHtml(tituloCard)}" title="Guardar nos Favoritos">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="${isFavorito(item.id) ? "#f04e23" : "none"}" stroke="${isFavorito(item.id) ? "#f04e23" : "#64748b"}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
            </svg>
          </button>
          ${codBadgeHtml}
          ${stockBadgeCardHtml}
          <img
            src="${imagemCard}"
            alt="${escaparHtml(tituloCard)}"
            id="img-${item.id}"
            width="400"
            height="400"
            class="${item.tipoFilamento ? "cover-img" : ""}${galeriaHoverCard ? " card-img-primary" : ""}"
            style="filter: ${filtroInicial};"
            loading="lazy"
          />
          ${galeriaHoverCard
        ? `<img src="${escaparHtml(galeriaHoverCard)}" alt="" aria-hidden="true" width="400" height="400" class="card-img-secondary" loading="lazy" />`
        : ""
      }
        </div>

        <h3 class="combo-card-title" data-open-modal="${item.id}">${tituloCard}</h3>

        ${priceLineHtml}
        ${swatchesHtml}
        ${chipsVariacaoImpressoraHtml}

        <div class="combo-selects-row ${mostrarSel1 && mostrarSel2 ? "" : "single-select-row"}" style="${ocultarLinhaSelects ? "display:none;" : ""}">
          <select class="combo-select" id="sel1-${item.id}" data-type-select="${item.id}" aria-label="Primeira opção" style="${mostrarSel1 ? "" : "display:none;"}">
            ${select1Html}
          </select>

          <select
            class="combo-select ${usarChipsImpressora ? "sj-sr-only-select" : ""}"
            id="sel2-${item.id}"
            ${item.tipoFilamento ? `data-color-select="${item.id}"` : ""}
            aria-label="Variação ou cor"
            style="${mostrarSel2 ? "" : "display:none;"}"
          >
            ${select2Html}
          </select>
        </div>

        ${item.categoria === "pecas"
        ? (
          ehPecaSobConsulta
            ? `<a href="${waPecaUrl}" target="_blank" rel="noopener noreferrer" class="btn-add-to-box btn-peca-clean-details btn-peca-consult-direct">Consultar</a>`
            : `<button type="button" class="btn-add-to-box ${ehEsgotado ? "btn-out-of-stock" : ""}" id="btn-add-${item.id}" data-add-item="${item.id}" ${ehEsgotado ? "disabled" : ""}>${ehEsgotado ? "Esgotado" : "Adicionar ao pedido"}</button>`
        )
        : ehImpressoraSobConsulta
          ? `<a href="${waPecaUrl}" target="_blank" rel="noopener noreferrer" class="btn-add-to-box btn-printer-consult-wa">Consultar no WhatsApp</a>`
          : `
            <button type="button" class="btn-add-to-box ${ehEsgotado ? "btn-out-of-stock" : ""}" id="btn-add-${item.id}" data-add-item="${item.id}" data-default-txt="${item.botaoTexto || "Adicionar ao pedido"}" ${ehEsgotado ? "disabled" : ""}>
              ${ehEsgotado ? "Esgotado" : "Adicionar ao pedido"}
            </button>
          `
      }
      </article>
    `;
  }

  // Limpa prefixos redundantes no nome da cor quando o cliente já selecionou a linha/material
  function formatarNomeCorClean(nomeBruto, matId = "") {
    let n = String(nomeBruto || "").replace(/\s*1kg$/i, "").trim();
    if (matId === "fil-petg-maxprint") {
      n = n.replace(/^PETG\s+/i, "");
    } else if (matId === "fil-tpu-maxprint") {
      n = n.replace(/^TPU(\s+Flex[íi]vel)?(\s+95A)?\s+/i, "");
    } else if (matId === "fil-silk-maxprint") {
      n = n.replace(/^PLA\s+Silk\s+/i, "Silk ");
    } else if (matId === "fil-abs-especiais") {
      n = n.replace(/^Filamento\s+/i, "");
    } else if (matId === "bambu") {
      n = n
        .replace(/^Bambu\s+Lab\s+/i, "")
        .replace(/\s*\(Refil\s*s\/?\s*Bobina\)/i, "")
        .replace(/\s*Refil\s*RFID/i, "");
    }
    return n || nomeBruto || "Cor";
  }

  function classificarFamiliaCorHex(hex, nome) {
    const n = String(nome || "").toLowerCase();
    if (/(dual|tri|arco|rainbow|glitter|galaxy|chameleon|camale|m[aá]rmore|madeira|wood|silk|neon|fosco|transparente|cristal|natural|skin|pele)/.test(n)) {
      if (/(preto|branco|cinza|prata|chumbo|grafite)/.test(n) && !/(dual|tri|glitter|galaxy)/.test(n)) {
        return "neutros";
      }
      if (/(dual|tri|rainbow|glitter|galaxy|chameleon|camale|m[aá]rmore|madeira|transparente|cristal|neon|silk)/.test(n)) {
        return "especiais";
      }
    }
    const clean = String(hex || "").replace("#", "").trim();
    if (!/^[0-9a-f]{6}$/i.test(clean)) return "neutros";
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const d = max - min;
    const l = (max + min) / 2;
    const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
    if (s < 0.16 || l < 0.11 || l > 0.92) return "neutros";
    let h = 0;
    if (d !== 0) {
      if (max === r) h = ((g - b) / d) % 6;
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h = Math.round(h * 60);
      if (h < 0) h += 360;
    }
    if (h >= 72 && h <= 168) return "verdes";
    if (h > 168 && h <= 272) return "frios";
    return "quentes";
  }

  function renderInlineActionControlHtml(opts) {
    const dbId = escaparHtml(opts.dbProductId || "");
    const itemId = escaparHtml(opts.itemId || "");
    const corIdx = Number.isFinite(Number(opts.corIdx)) ? Number(opts.corIdx) : -1;
    const marca = escaparHtml(opts.marca || "MaxPrint");
    const isEsg = Boolean(opts.isEsgotado);
    const isConsulta = Boolean(opts.isConsulta);
    const fullWidth = Boolean(opts.fullWidth);
    const qtdNoCarrinho = isEsg || isConsulta ? 0 : obterQtdNoCarrinhoProduto(opts.dbProductId);

    if (isEsg) {
      return `
        <button type="button" class="sj-fil-add-btn is-full btn-out-of-stock" disabled>
          Esgotado
        </button>
      `;
    }

    if (isConsulta) {
      const msgWa = encodeURIComponent(`Olá Loja SJ 3D! Gostaria de consultar o valor e disponibilidade de "${opts.itemNome || "produto"}".`);
      return `
        <a href="https://wa.me/5544991351318?text=${msgWa}" target="_blank" rel="noopener" class="sj-fil-consult-btn">
          Consultar
        </a>
      `;
    }

    const clsBtn = fullWidth ? "sj-fil-add-btn is-full" : "sj-fil-add-btn";
    return `
      <div class="sj-card-action-wrap ${fullWidth ? "is-full" : ""}"
        data-cart-action-wrap="${dbId}"
        data-item-id="${itemId}"
        data-cor-idx="${corIdx}"
        data-marca="${marca}"
        data-is-esgotado="0"
        data-is-consulta="0">
        <button
          type="button"
          class="${clsBtn}"
          data-action-role="add"
          ${opts.isQuickFilament ? `data-hub-quick-add="${itemId}" data-hub-color-idx="${corIdx}" data-hub-brand="${marca}"` : `data-add-item="${itemId}"`}
          style="display: ${qtdNoCarrinho > 0 ? "none" : "inline-flex"};"
        >
          Adicionar
        </button>
        <div
          class="sj-qty-stepper-inline ${fullWidth ? "is-full" : ""}"
          data-action-role="stepper"
          aria-label="Quantidade no carrinho"
          style="display: ${qtdNoCarrinho > 0 ? "inline-flex" : "none"};"
        >
          <button type="button" data-stepper-delta="-1" aria-label="Remover 1 unidade">−</button>
          <span data-stepper-qty>${qtdNoCarrinho}</span>
          <button type="button" data-stepper-delta="1" aria-label="Adicionar 1 unidade">+</button>
        </div>
      </div>
    `;
  }

  function abrirModalFichaTecnicaFilamento(itemId) {
    const item = window.SITE_DATA.catalogo.find((i) => i.id === itemId);
    if (!item) return;
    const ft = item.fichaTecnica || {};
    const specsEntries = Object.entries(ft);
    const html = `
      <div class="sj-dialog-card">
        <div class="sj-dialog-head">
          <div>
            <span class="sj-dialog-kicker">Ficha técnica • 1,75 mm (1 kg)</span>
            <h2 id="sj-spec-title">${escaparHtml(item.nome)}</h2>
          </div>
          <button type="button" class="sj-dialog-close" data-close-native-dialog aria-label="Fechar ficha técnica">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>
        <p class="sj-dialog-lead">${escaparHtml(item.subtitulo || "Filamento lacrado a vácuo com controle rigoroso de diâmetro.")}</p>
        <div class="sj-dialog-spec-grid">
          ${specsEntries.map(([k, v]) => `
            <div class="sj-dialog-spec-item">
              <span>${escaparHtml(k)}</span>
              <strong>${escaparHtml(v)}</strong>
            </div>
          `).join("")}
        </div>
        <div class="sj-dialog-foot">
          <button type="button" class="sj-btn-outline" data-close-native-dialog>Fechar</button>
          <button type="button" class="sj-btn-primary" data-spec-open-pdp="${escaparHtml(item.id)}">Ver página completa →</button>
        </div>
      </div>
    `;
    abrirDialogoNativo("sj-fil-spec-dialog", html, (dlg) => {
      dlg.querySelector("[data-spec-open-pdp]")?.addEventListener("click", (e) => {
        const id = e.currentTarget.getAttribute("data-spec-open-pdp");
        dlg.close();
        if (id) abrirPaginaProduto(id);
      });
    });
  }

  function abrirQuickViewFilamento(itemId, corIdx, marcaOverride) {
    const item = window.SITE_DATA.catalogo.find((i) => i.id === itemId);
    if (!item) return;
    const isBambu = (marcaOverride || item.marca) === "Bambu Lab";
    const paleta = obterPaletaPorChave(item.usaCoresDinamicas, isBambu) || [];
    const cor = paleta[corIdx] || paleta[0];
    if (!cor) return;

    const chavePaleta = obterChavePaletaPorChave(item.usaCoresDinamicas, isBambu);
    const dbProductId = resolverIdCorBanco(cor, chavePaleta, corIdx);
    const imgSrc = cor.usaFotoCatalogoDireta && cor.imgCatalogo ? cor.imgCatalogo : item.imagem;
    const filtro = cor.usaFotoCatalogoDireta ? "none" : (cor.filtroCss || "none");
    const stCor = cor.estoqueStatus || item.estoqueStatus || "disponivel";
    const isEsg = stCor === "esgotado";
    const preco = Number(cor.valor || 0) > 0 ? (cor.preco || formatarMoedaBR(cor.valor)) : "Sob consulta";
    const tempBico = item.fichaTecnica?.["Temperatura do Bico"] || "190–225 °C";
    const tempMesa = item.fichaTecnica?.["Temperatura da Mesa"] || "50–65 °C";
    const ehFav = isFavorito(dbProductId);

    const html = `
      <div class="sj-dialog-card sj-qv-card">
        <div class="sj-dialog-head">
          <div>
            <span class="sj-dialog-kicker">${isBambu ? "Bambu Lab RFID" : "Masterprint"} • Cód. #${escaparHtml(cor.cod || "—")}</span>
            <h2 id="sj-qv-title">${escaparHtml(cor.nome)}</h2>
          </div>
          <button type="button" class="sj-dialog-close" data-close-native-dialog aria-label="Fechar visualização rápida">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>

        <div class="sj-qv-body">
          <div class="sj-qv-media ${isEsg ? "tile-is-esgotado" : ""}" style="--fil-tint: ${escaparHtml(cor.hex || "#e2e8f0")};">
            ${renderizarSeloEstoqueHtml(stCor, false)}
            <img src="${escaparHtml(imgSrc)}" alt="${escaparHtml(cor.nome)}" style="filter: ${escaparHtml(filtro)};${isEsg ? " opacity:0.6;" : ""}" />
          </div>
          <div class="sj-qv-info">
            <div class="sj-qv-swatch-row">
              <span class="sj-fil-dot lg" style="background: ${escaparHtml(cor.hex || "#94a3b8")};"></span>
              <strong>${escaparHtml(item.nome)}</strong>
            </div>
            <div class="sj-qv-price-row">
              <strong>${escaparHtml(preco)}</strong>
              <span>1 kg • 1,75 mm</span>
            </div>
            <div class="sj-qv-specs-mini">
              <span>Bico: <strong>${escaparHtml(tempBico)}</strong></span>
              <span>Mesa: <strong>${escaparHtml(tempMesa)}</strong></span>
            </div>

            <div class="sj-qv-actions">
              ${renderInlineActionControlHtml({
      dbProductId,
      itemId: item.id,
      corIdx,
      marca: isBambu ? "Bambu Lab" : "MaxPrint",
      isEsgotado: isEsg,
      isConsulta: Number(cor.valor || 0) <= 0,
      isQuickFilament: true,
      itemNome: cor.nome,
      fullWidth: true
    })}
              <button type="button" class="sj-btn-outline ${ehFav ? "active" : ""}" data-toggle-fav="${escaparHtml(dbProductId)}" aria-label="Favoritar ${escaparHtml(cor.nome)}">
                ${ehFav ? "♥ Favoritado" : "♡ Favoritar"}
              </button>
            </div>
            <button type="button" class="sj-qv-pdp-link" data-qv-open-pdp="1">
              Ver página completa do produto →
            </button>
          </div>
        </div>
      </div>
    `;

    abrirDialogoNativo("sj-fil-quickview-dialog", html, (dlg) => {
      dlg.querySelectorAll("[data-hub-quick-add]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const apresentacao = isBambu
            ? ((cor.nome || "").toLowerCase().includes("refil") ? "1KG Refil RFID" : "1KG Carretel RFID")
            : "1KG";
          adicionarItemNaCaixa(item.id, btn, {
            marca: isBambu ? "Bambu Lab" : "MaxPrint",
            detalhe1: apresentacao,
            corObj: cor,
            qtd: 1
          });
        });
      });
      dlg.querySelectorAll("[data-stepper-delta]").forEach((stepBtn) => {
        stepBtn.addEventListener("click", () => {
          const delta = Number(stepBtn.getAttribute("data-stepper-delta") || 0);
          alterarQuantidadeStepperProduto(dbProductId, delta, item.id, corIdx, isBambu ? "Bambu Lab" : "MaxPrint");
        });
      });
      dlg.querySelector("[data-toggle-fav]")?.addEventListener("click", (e) => {
        toggleFavorito(e.currentTarget.getAttribute("data-toggle-fav"));
      });
      dlg.querySelector("[data-qv-open-pdp]")?.addEventListener("click", () => {
        dlg.close();
        abrirPaginaProduto(item.id, { corIdxInicial: corIdx });
      });
    });
  }

  // 2.5 PÁGINA REDESENHADA DE FILAMENTOS 3D (BUSCA GLOBAL, ÍNDICE PRÉ-CALCULADO, SELO COMPACTO, URL SYNC)
  const FILAMENTO_MATERIAIS_MASTER = [
    { id: "fil-pla-maxprint", slug: "pla", curto: "PLA", chavePaleta: "coresMaxPrint" },
    { id: "fil-silk-maxprint", slug: "silk", curto: "PLA Silk", chavePaleta: "coresPlaSilk" },
    { id: "fil-petg-maxprint", slug: "petg", curto: "PETG", chavePaleta: "coresPetg" },
    { id: "fil-tpu-maxprint", slug: "tpu", curto: "TPU Flex", chavePaleta: "coresTpu" },
    { id: "fil-abs-especiais", slug: "abs", curto: "ABS & Glitter", chavePaleta: "coresAbsEspeciais" }
  ];

  const FAMILIA_COR_LABELS = {
    neutros: "neutros branco preto cinza",
    quentes: "quentes vermelho laranja amarelo rosa",
    frios: "frios azul roxo ciano lilas",
    verdes: "verdes verde",
    especiais: "especiais silk dual tri rainbow glitter marmore madeira fosco transparente"
  };

  function normFilTexto(str) {
    return String(str || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  }

  function distanciaEdicaoMax1(a, b) {
    if (a === b) return true;
    const la = a.length;
    const lb = b.length;
    if (Math.abs(la - lb) > 1) return false;
    let i = 0;
    let j = 0;
    let diffs = 0;
    while (i < la && j < lb) {
      if (a[i] === b[j]) {
        i++;
        j++;
      } else {
        diffs++;
        if (diffs > 1) return false;
        if (la > lb) i++;
        else if (lb > la) j++;
        else { i++; j++; }
      }
    }
    if (i < la || j < lb) diffs++;
    return diffs <= 1;
  }

  const SINONIMOS_COR_FILAMENTO = {
    preto: "black",
    branco: "white",
    vermelho: "red",
    azul: "blue",
    verde: "green",
    amarelo: "yellow",
    laranja: "orange",
    cinza: "gray grey gris",
    gris: "cinza claro",
    rosa: "pink sakura",
    roxo: "purple violeta",
    marrom: "brown brownie coco",
    brownie: "coco marrom",
    coco: "brownie marrom",
    dourado: "gold ouro",
    prata: "silver",
    transparente: "natural clear",
    bege: "beige",
    fosco: "matte",
    brilhante: "silk glossy",
    silk: "slik",
    rainbow: "raibow",
    fosforescente: "fosforecente florescente",
    glitter: "glit glitch",
    glitch: "glitter"
  };

  function expandirSinonimosCor(normTexto) {
    const extras = [];
    Object.keys(SINONIMOS_COR_FILAMENTO).forEach((chave) => {
      if (normTexto.includes(chave)) extras.push(SINONIMOS_COR_FILAMENTO[chave]);
    });
    return extras.join(" ");
  }

  function extrairCodigoFilamento(cor) {
    if (!cor) return { codTexto: "", codDigits: "", skuTexto: "" };
    const bruto = cor.cod ?? cor.codigo ?? cor.code ?? "";
    const codTexto = String(bruto).trim();
    const codDigits = codTexto.replace(/\D/g, "");
    const skuTexto = String(cor.sku || "").trim();
    return { codTexto, codDigits, skuTexto };
  }

  let cacheIndiceFilamentos = { sig: "", lista: [] };

  function obterIndiceFilamentosGlobal() {
    const sd = window.SITE_DATA || {};
    const palKeys = ["coresMaxPrint", "coresPlaSilk", "coresPetg", "coresTpu", "coresAbsEspeciais", "coresBambuLab"];
    const sig = palKeys
      .map((k) => {
        const arr = sd[k] || [];
        return `${k}:${arr.length}:${arr.map((c) => `${c.cod ?? c.codigo ?? c.code ?? ""}|${c.sku || ""}|${c.nome || ""}|${c.estoqueStatus || ""}|${c.valor || ""}`).join(",")}`;
      })
      .join(";");

    if (cacheIndiceFilamentos.sig === sig && cacheIndiceFilamentos.lista.length > 0) {
      return cacheIndiceFilamentos.lista;
    }

    const lista = [];
    const cat = sd.catalogo || [];

    // 1. Masterprint (5 linhas de material)
    FILAMENTO_MATERIAIS_MASTER.forEach((mat) => {
      const itemProd = cat.find((p) => p.id === mat.id) || cat.find((p) => p.id === "fil-pla-maxprint") || { id: mat.id, nome: mat.curto, imagem: "assets/produtos/pla-maxprint.jpg" };
      const paleta = sd[mat.chavePaleta] || [];
      paleta.forEach((cor, idx) => {
        if (cor.arquivado || cor.oculto || cor.metadata?.oculto) return;
        if (mat.chavePaleta === "coresAbsEspeciais" && ["55", "80", "90", "107", "149"].includes(String(cor.cod || "").replace(/\D/g, ""))) return;
        const nomeLimpo = formatarNomeCorClean(cor.nome, mat.id);
        const { codTexto, codDigits, skuTexto } = extrairCodigoFilamento(cor);
        const fam = classificarFamiliaCorHex(cor.hex, cor.nome);
        const stCor = cor.estoqueStatus || itemProd.estoqueStatus || "disponivel";
        const precoNum = Number(cor.valor || 0) > 0 ? Number(cor.valor) : extrairNumeroDePrecoBR(cor.preco || itemProd.precoVista);
        const precoExibir = precoNum > 0 ? (cor.preco || formatarMoedaBR(precoNum)) : "Sob consulta";
        const normNome = normFilTexto(`${nomeLimpo} ${cor.nome || ""}`);
        const sinonimos = expandirSinonimosCor(normNome);
        const codBlocos = codDigits ? `${codDigits} #${codDigits} cod ${codDigits} codigo ${codDigits}` : "";
        const textoBusca = normFilTexto(
          `${codBlocos} ${codTexto} ${skuTexto} ${nomeLimpo} ${cor.nome || ""} ${itemProd.nome || ""} masterprint maxprint ${mat.curto} ${mat.slug} ${FAMILIA_COR_LABELS[fam] || ""} ${sinonimos}`
        );
        const textoSemMedidas = normFilTexto(
          `${codBlocos} ${codTexto} ${skuTexto} ${nomeLimpo} ${String(cor.nome || "").replace(/\b1\s*kg\b|\b1[,.]75\s*mm\b/gi, " ")} masterprint maxprint ${mat.curto} ${mat.slug} ${FAMILIA_COR_LABELS[fam] || ""} ${sinonimos}`
        );
        const normTokens = [...new Set(textoBusca.split(/[^a-z0-9]+/).filter((t) => t.length >= 2))];

        lista.push({
          cor,
          originalIdx: idx,
          item: itemProd,
          itemId: itemProd.id,
          chavePaleta: mat.chavePaleta,
          dbProductId: resolverIdCorBanco(cor, mat.chavePaleta, idx),
          marcaKey: "MaxPrint",
          marcaLabel: "Masterprint",
          materialId: mat.id,
          materialSlug: mat.slug,
          materialLabel: mat.curto,
          bambuTipo: null,
          nomeLimpo,
          codTexto,
          codDigits,
          skuTexto,
          familiaCor: fam,
          stCor,
          precoNum,
          precoExibir,
          imgUrl: cor.usaFotoCatalogoDireta && cor.imgCatalogo ? cor.imgCatalogo : itemProd.imagem,
          imgFilter: cor.usaFotoCatalogoDireta ? "none" : (cor.filtroCss || "none"),
          normNome,
          textoBusca,
          textoSemMedidas,
          normFull: textoBusca,
          normTokens,
          ordemGlobal: lista.length
        });
      });
    });

    // 2. Bambu Lab RFID
    const itemBambu = cat.find((p) => p.id === "fil-pla-bambulab") || { id: "fil-pla-bambulab", nome: "PLA Bambu Lab RFID", imagem: "assets/produtos/pla-bambulab.jpg" };
    const paletaBambu = sd.coresBambuLab || [];
    paletaBambu.forEach((cor, idx) => {
      if (cor.arquivado || cor.oculto || cor.metadata?.oculto) return;
      const nomeLimpo = formatarNomeCorClean(cor.nome, "bambu");
      const { codTexto, codDigits, skuTexto } = extrairCodigoFilamento(cor);
      const fam = classificarFamiliaCorHex(cor.hex, cor.nome);
      const stCor = cor.estoqueStatus || itemBambu.estoqueStatus || "disponivel";
      const ehRefil = ((cor.nome || "") + " " + (cor.tipo || "")).toLowerCase().includes("refil");
      const bambuTipo = ehRefil ? "refil" : "carretel";
      const matLabel = ehRefil ? "PLA Refil RFID" : "PLA Bobina RFID";
      const precoNum = Number(cor.valor || 0) > 0 ? Number(cor.valor) : extrairNumeroDePrecoBR(cor.preco || itemBambu.precoVista);
      const precoExibir = precoNum > 0 ? (cor.preco || formatarMoedaBR(precoNum)) : "Sob consulta";
      const normNome = normFilTexto(`${nomeLimpo} ${cor.nome || ""}`);
      const sinonimos = expandirSinonimosCor(normNome);
      const codBlocos = codDigits ? `${codDigits} #${codDigits} cod ${codDigits} codigo ${codDigits}` : "";
      const textoBusca = normFilTexto(
        `${codBlocos} ${codTexto} ${skuTexto} ${nomeLimpo} ${cor.nome || ""} ${itemBambu.nome || ""} bambu lab rfid pla ${matLabel} ${bambuTipo} ${FAMILIA_COR_LABELS[fam] || ""} ${sinonimos}`
      );
      const textoSemMedidas = normFilTexto(
        `${codBlocos} ${codTexto} ${skuTexto} ${nomeLimpo} ${String(cor.nome || "").replace(/\b1\s*kg\b|\b1[,.]75\s*mm\b/gi, " ")} bambu lab rfid pla ${matLabel} ${bambuTipo} ${FAMILIA_COR_LABELS[fam] || ""} ${sinonimos}`
      );
      const normTokens = [...new Set(textoBusca.split(/[^a-z0-9]+/).filter((t) => t.length >= 2))];

      lista.push({
        cor,
        originalIdx: idx,
        item: itemBambu,
        itemId: itemBambu.id,
        chavePaleta: "coresBambuLab",
        dbProductId: resolverIdCorBanco(cor, "coresBambuLab", idx),
        marcaKey: "Bambu Lab",
        marcaLabel: "Bambu Lab",
        materialId: "fil-pla-bambulab",
        materialSlug: "bambu",
        materialLabel: matLabel,
        bambuTipo,
        nomeLimpo,
        codTexto,
        codDigits,
        skuTexto,
        familiaCor: fam,
        stCor,
        precoNum,
        precoExibir,
        imgUrl: cor.usaFotoCatalogoDireta && cor.imgCatalogo ? cor.imgCatalogo : itemBambu.imagem,
        imgFilter: cor.usaFotoCatalogoDireta ? "none" : (cor.filtroCss || "none"),
        normNome,
        textoBusca,
        textoSemMedidas,
        normFull: textoBusca,
        normTokens,
        ordemGlobal: lista.length
      });
    });

    cacheIndiceFilamentos = { sig, lista };
    return lista;
  }

  function analisarBuscaFilamento(rawQuery) {
    const raw = String(rawQuery || "").trim();
    const qNorm = normFilTexto(raw)
      .replace(/\bglitch\b/g, "glitter")
      .replace(/^#+(?=\d)/, "")
      .replace(/\s+#(?=\d)/g, " ");
    const codMatch = qNorm.match(/^(?:cod(?:igo)?\.?\s*)?#?(\d+)$/i);
    const digitsOnly = codMatch ? codMatch[1] : qNorm.replace(/\D/g, "");
    const isNumericQuery = Boolean(codMatch);
    const ativa = qNorm.length >= 2 || (isNumericQuery && digitsOnly.length >= 1);
    const tokens = qNorm
      .split(/\s+/)
      .filter(Boolean)
      .map((t) => t.replace(/^#/, "").replace(/\.$/, ""))
      .filter(Boolean);
    return { raw, qNorm, digitsOnly, isNumericQuery, ativa, tokens };
  }

  function avaliarMatchFilamento(entry, parsed) {
    if (!parsed.ativa) return { ok: true, score: 10 };

    // Busca exclusiva por código (ex.: "110", "#110", "cod 110")
    if (parsed.isNumericQuery && parsed.digitsOnly) {
      const qDig = parsed.digitsOnly;
      if (entry.codDigits && entry.codDigits === qDig) {
        return { ok: true, score: 0 }; // 1º Código exato
      }
      if (entry.codDigits && entry.codDigits.startsWith(qDig)) {
        return { ok: true, score: 1 }; // 2º Código começando com o número
      }
      if (entry.codDigits && entry.codDigits.includes(qDig)) {
        return { ok: true, score: 2 }; // 3º Código contendo o número
      }
      // Só busca no restante do texto (sem 1kg / 1,75mm) se tiver 2+ dígitos
      if (qDig.length >= 2 && entry.textoSemMedidas.includes(qDig)) {
        return { ok: true, score: 4 };
      }
      return { ok: false, score: 99 };
    }

    let bateuCodigoExato = false;
    for (const tok of parsed.tokens) {
      if (/^\d+$/.test(tok)) {
        if (entry.codDigits && entry.codDigits === tok) {
          bateuCodigoExato = true;
          continue;
        }
        if (entry.codDigits && entry.codDigits.startsWith(tok)) continue;
        if (entry.textoSemMedidas.includes(tok)) continue;
        return { ok: false, score: 99 };
      }
      if (entry.textoBusca.includes(tok)) continue;
      if (tok.length >= 4) {
        const fuzzy = entry.normTokens.some((w) => Math.abs(w.length - tok.length) <= 1 && distanciaEdicaoMax1(w, tok));
        if (fuzzy) continue;
      }
      return { ok: false, score: 99 };
    }

    if (bateuCodigoExato) return { ok: true, score: 0 };
    if (entry.normNome.startsWith(parsed.qNorm)) return { ok: true, score: 1 };
    const firstTok = parsed.tokens[0] || "";
    if (firstTok && entry.normNome.split(/\s+/).some((w) => w.startsWith(firstTok))) {
      return { ok: true, score: 2 };
    }
    return { ok: true, score: 3 };
  }

  function destacarTrechoBuscaSeguro(textoOriginal, rawQuery) {
    const str = String(textoOriginal || "");
    const parsed = analisarBuscaFilamento(rawQuery);
    if (!parsed.ativa || parsed.tokens.length === 0) return escaparHtml(str);

    // Mapeia cada índice da string normalizada (sem acento) de volta ao índice original
    const chars = Array.from(str);
    const normChars = [];
    const origIdxMap = [];
    chars.forEach((ch, idx) => {
      const n = ch.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
      for (let k = 0; k < n.length; k++) {
        normChars.push(n[k]);
        origIdxMap.push(idx);
      }
    });
    const normStr = normChars.join("");
    const marks = new Array(chars.length).fill(false);

    parsed.tokens.forEach((tok) => {
      if (!tok) return;
      let pos = normStr.indexOf(tok);
      while (pos !== -1) {
        for (let p = pos; p < pos + tok.length && p < origIdxMap.length; p++) {
          marks[origIdxMap[p]] = true;
        }
        pos = normStr.indexOf(tok, pos + tok.length);
      }
    });

    let out = "";
    let inMark = false;
    chars.forEach((ch, idx) => {
      if (marks[idx] && !inMark) {
        out += '<mark class="sj-search-hl">';
        inMark = true;
      } else if (!marks[idx] && inMark) {
        out += "</mark>";
        inMark = false;
      }
      out += escaparHtml(ch);
    });
    if (inMark) out += "</mark>";
    return out;
  }

  function resolverSlugParaMaterialId(slug) {
    const s = String(slug || "").toLowerCase().trim();
    if (!s || s === "todos") return "todos";
    const found = FILAMENTO_MATERIAIS_MASTER.find((m) => m.slug === s || m.id === s);
    return found ? found.id : "todos";
  }

  function resolverMaterialIdParaSlug(matId) {
    if (!matId || matId === "todos") return "todos";
    const found = FILAMENTO_MATERIAIS_MASTER.find((m) => m.id === matId || m.slug === matId);
    return found ? found.slug : "todos";
  }

  function sincronizarUrlFiltrosFilamento(usePush = false) {
    if (ehPaginaAdminAtual() || state.categoriaMenu !== "filamentos" || !window.history) return;
    const params = new URLSearchParams();
    params.set("categoria", "filamentos");
    const qTrim = String(state.busca || "").trim();
    if (qTrim) params.set("q", qTrim);

    const parsed = analisarBuscaFilamento(qTrim);
    const marcaAt = parsed.ativa ? state.hubFilamentoBuscaMarca : state.hubFilamentoMarcaAtiva;
    const matAt = parsed.ativa ? state.hubFilamentoBuscaMaterial : state.hubFilamentoMaterialMaxPrint;

    if (marcaAt === "Bambu Lab") params.set("marca", "bambu");
    else if (parsed.ativa && marcaAt === "MaxPrint") params.set("marca", "masterprint");

    const matSlug = resolverMaterialIdParaSlug(matAt);
    if (matSlug !== "todos") params.set("material", matSlug);
    if (!parsed.ativa && state.hubFilamentoMarcaAtiva === "Bambu Lab" && state.hubFilamentoFiltroBambu !== "todos") {
      params.set("tipo", state.hubFilamentoFiltroBambu);
    }
    const familiaAt = parsed.ativa ? state.hubFilamentoBuscaFamilia : state.hubFilamentoFamiliaCor;
    if (familiaAt && familiaAt !== "todas") {
      params.set("cor", familiaAt);
    }
    if (state.hubFilamentoSomenteDisponiveis === false) {
      params.set("disp", "0");
    }
    if (state.hubFilamentoOrdenacao && state.hubFilamentoOrdenacao !== "padrao") {
      params.set("ordem", state.hubFilamentoOrdenacao);
    }

    const nextUrl = `/?${params.toString()}`;
    if (usePush && window.history.pushState) {
      window.history.pushState({ view: "cat", cat: "filamentos" }, "", nextUrl);
    } else if (window.history.replaceState) {
      window.history.replaceState({ view: "cat", cat: "filamentos" }, "", nextUrl);
    }
  }

  function aplicarFiltrosFilamentoDaUrl(params) {
    if (!params) return false;
    const q = params.get("q") || "";
    const mat = params.get("material");
    const marca = (params.get("marca") || "").toLowerCase();
    const tipo = (params.get("tipo") || "").toLowerCase();
    const cor = (params.get("cor") || "").toLowerCase();
    const disp = params.get("disp");
    const ordem = (params.get("ordem") || "").toLowerCase();

    const temAlgumParam = Boolean(q || mat || marca || tipo || cor || disp !== null || ordem);
    if (!temAlgumParam) return false;

    state.busca = q;
    const parsed = analisarBuscaFilamento(q);
    if (parsed.ativa) {
      state.hubFilamentoBuscaMarca = marca === "bambu" ? "Bambu Lab" : marca === "masterprint" ? "MaxPrint" : "todas";
      state.hubFilamentoBuscaMaterial = resolverSlugParaMaterialId(mat);
      state.hubFilamentoBuscaFamilia = ["todas", "neutros", "quentes", "frios", "verdes", "especiais"].includes(cor) ? cor : "todas";
    } else {
      state.hubFilamentoBuscaMarca = "todas";
      state.hubFilamentoBuscaMaterial = "todos";
      state.hubFilamentoBuscaFamilia = "todas";
      if (marca === "bambu") state.hubFilamentoMarcaAtiva = "Bambu Lab";
      else if (marca === "masterprint") state.hubFilamentoMarcaAtiva = "MaxPrint";
      if (mat) state.hubFilamentoMaterialMaxPrint = resolverSlugParaMaterialId(mat);
      if (["todos", "carretel", "refil"].includes(tipo)) state.hubFilamentoFiltroBambu = tipo;
      if (["todas", "neutros", "quentes", "frios", "verdes", "especiais"].includes(cor)) {
        state.hubFilamentoFamiliaCor = cor;
      }
    }
    if (disp === "0" || disp === "false") state.hubFilamentoSomenteDisponiveis = false;
    else if (disp === "1" || disp === "true") state.hubFilamentoSomenteDisponiveis = true;
    if (["padrao", "menor-preco", "maior-preco", "az"].includes(ordem)) {
      state.hubFilamentoOrdenacao = ordem;
    }
    state.hubFilamentoPagina = 1;
    return true;
  }

  function gerarHubFilamentosHtml(contexto = "catalogo") {
    const todosItens = obterIndiceFilamentosGlobal();
    const parsed = analisarBuscaFilamento(state.busca);
    const buscaAtiva = parsed.ativa;

    const familiasCor = [
      { id: "todas", label: "Todas", hex: "conic-gradient(#ef4444, #f59e0b, #10b981, #3b82f6, #8b5cf6, #ef4444)" },
      { id: "neutros", label: "Neutros", hex: "#64748b" },
      { id: "quentes", label: "Quentes", hex: "#ea580c" },
      { id: "frios", label: "Frios", hex: "#2563eb" },
      { id: "verdes", label: "Verdes", hex: "#16a34a" },
      { id: "especiais", label: "Especiais", hex: "linear-gradient(135deg, #f59e0b, #ec4899, #8b5cf6)" }
    ];

    const familiaAtiva = buscaAtiva
      ? (state.hubFilamentoBuscaFamilia || "todas")
      : (state.hubFilamentoFamiliaCor || "todas");
    const ordenacaoAtiva = state.hubFilamentoOrdenacao || "padrao";
    const somenteDisp = state.hubFilamentoSomenteDisponiveis !== false;

    // 1. Filtra pela busca global (se ativa) sobre TODO o catálogo de filamentos
    const matchesComScore = [];
    todosItens.forEach((entry) => {
      const m = avaliarMatchFilamento(entry, parsed);
      if (m.ok) matchesComScore.push({ entry, score: m.score });
    });

    // 2. Contagens por marca (para abas Masterprint / Bambu Lab)
    const baseMarcaContagem = buscaAtiva ? matchesComScore.map((x) => x.entry) : todosItens;
    const qtdMarcaMaster = baseMarcaContagem.filter((e) => e.marcaKey === "MaxPrint").length;
    const qtdMarcaBambu = baseMarcaContagem.filter((e) => e.marcaKey === "Bambu Lab").length;

    const marcaAtiva = buscaAtiva
      ? (state.hubFilamentoBuscaMarca || "todas")
      : (state.hubFilamentoMarcaAtiva || "MaxPrint");
    const isBambuAtivo = marcaAtiva === "Bambu Lab";

    // 3. Base após seleção de marca (durante busca, "todas" não restringe!)
    const posMarca = matchesComScore.filter(({ entry }) => {
      if (marcaAtiva === "todas") return true;
      return entry.marcaKey === marcaAtiva;
    });

    // 4. Contagens por material/tipo para as abas opcionais
    const matAtivo = buscaAtiva
      ? (state.hubFilamentoBuscaMaterial || "todos")
      : (state.hubFilamentoMaterialMaxPrint || "todos");
    const filtroBambu = state.hubFilamentoFiltroBambu || "todos";

    let barraMateriaisHtml = "";
    let materialNomeBreadcrumb = "";
    let posMaterial = posMarca;

    if (!buscaAtiva && isBambuAtivo) {
      const qtdBambuTotal = posMarca.length;
      const qtdBambuBobina = posMarca.filter((x) => x.entry.bambuTipo === "carretel").length;
      const qtdBambuRefil = posMarca.filter((x) => x.entry.bambuTipo === "refil").length;
      const opcoesBambu = [
        { id: "todos", curto: "Todos", qtd: qtdBambuTotal },
        { id: "carretel", curto: "Bobina RFID", qtd: qtdBambuBobina },
        { id: "refil", curto: "Refil s/ Bobina", qtd: qtdBambuRefil }
      ];
      posMaterial = posMarca.filter(({ entry }) => filtroBambu === "todos" || entry.bambuTipo === filtroBambu);
      materialNomeBreadcrumb = "Bambu Lab RFID";

      barraMateriaisHtml = `
        <div class="sj-fil-line-pills" role="tablist" aria-label="Apresentação Bambu Lab">
          ${opcoesBambu.map((op) => `
            <button
              type="button"
              role="tab"
              aria-selected="${filtroBambu === op.id ? "true" : "false"}"
              class="sj-fil-line-pill ${filtroBambu === op.id ? "active" : ""} ${op.qtd === 0 ? "is-zero" : ""}"
              data-hub-bambu-filter="${op.id}"
            >
              <span class="pill-name">${op.curto}</span>
              <span class="pill-count">${op.qtd}</span>
            </button>
          `).join("")}
        </div>
      `;
    } else {
      const abasMat = [
        { id: "todos", curto: "Todos", qtd: posMarca.length },
        ...FILAMENTO_MATERIAIS_MASTER.map((m) => ({
          id: m.id,
          curto: m.curto,
          qtd: posMarca.filter((x) => x.entry.materialId === m.id).length
        }))
      ];
      if (buscaAtiva && marcaAtiva !== "MaxPrint") {
        const qtdBambuMat = posMarca.filter((x) => x.entry.marcaKey === "Bambu Lab").length;
        abasMat.push({ id: "fil-pla-bambulab", curto: "Bambu Lab RFID", qtd: qtdBambuMat });
      }

      posMaterial = posMarca.filter(({ entry }) => matAtivo === "todos" || entry.materialId === matAtivo);

      const matObj = abasMat.find((m) => m.id === matAtivo);
      materialNomeBreadcrumb = buscaAtiva
        ? `Busca: "${parsed.raw}"`
        : (matObj && matObj.id !== "todos" ? `Masterprint ${matObj.curto}` : "Masterprint (Todos)");

      barraMateriaisHtml = `
        <div class="sj-fil-line-pills ${buscaAtiva && matAtivo === "todos" ? "is-search-suspended" : ""}" role="tablist" aria-label="Filtrar por material">
          ${abasMat.map((m) => `
            <button
              type="button"
              role="tab"
              aria-selected="${matAtivo === m.id ? "true" : "false"}"
              class="sj-fil-line-pill ${matAtivo === m.id ? "active" : ""} ${m.qtd === 0 ? "is-zero" : ""}"
              data-hub-max-mat="${m.id}"
            >
              <span class="pill-name">${m.curto}</span>
              <span class="pill-count">${m.qtd}</span>
            </button>
          `).join("")}
        </div>
      `;
    }

    // 5. Refinamento por família de cor
    const posFamilia = posMaterial.filter(({ entry }) => {
      if (familiaAtiva !== "todas" && entry.familiaCor !== familiaAtiva) return false;
      return true;
    });

    // 6. Contagem de esgotados ocultos quando "Somente disponíveis" está ativo
    const ocultosEsgotadosCount = somenteDisp
      ? posFamilia.filter(({ entry }) => entry.stCor === "esgotado").length
      : 0;

    let filtradosFinal = somenteDisp
      ? posFamilia.filter(({ entry }) => entry.stCor !== "esgotado")
      : [...posFamilia];

    // 7. Ordenação (na busca: código exato -> nome começando -> demais; depois disponibilidade e ordem escolhida)
    filtradosFinal.sort((a, b) => {
      if (buscaAtiva && a.score !== b.score) return a.score - b.score;
      const esgA = a.entry.stCor === "esgotado" ? 1 : 0;
      const esgB = b.entry.stCor === "esgotado" ? 1 : 0;
      if (esgA !== esgB) return esgA - esgB;
      if (ordenacaoAtiva === "menor-preco") return a.entry.precoNum - b.entry.precoNum;
      if (ordenacaoAtiva === "maior-preco") return b.entry.precoNum - a.entry.precoNum;
      if (ordenacaoAtiva === "az") return a.entry.nomeLimpo.localeCompare(b.entry.nomeLimpo, "pt-BR");
      return a.entry.ordemGlobal - b.entry.ordemGlobal;
    });

    // 8. Paginação (máximo 48 cartões no DOM por vez para desempenho)
    const porPagina = Math.min(48, Math.max(24, Number(state.hubFilamentoPorPagina || 24)));
    const totalResultados = filtradosFinal.length;
    const totalPaginas = Math.max(1, Math.ceil(totalResultados / porPagina));
    let paginaAtual = Math.max(1, Math.min(totalPaginas, Number(state.hubFilamentoPagina || 1)));
    state.hubFilamentoPagina = paginaAtual;

    const inicioIdx = (paginaAtual - 1) * porPagina;
    const visiveis = filtradosFinal.slice(inicioIdx, inicioIdx + porPagina);

    // Contagem de filtros ativos
    let filtrosAtivosCount = 0;
    if (buscaAtiva) filtrosAtivosCount++;
    if (buscaAtiva && marcaAtiva !== "todas") filtrosAtivosCount++;
    if (matAtivo !== "todos") filtrosAtivosCount++;
    if (!buscaAtiva && isBambuAtivo && filtroBambu !== "todos") filtrosAtivosCount++;
    if (familiaAtiva !== "todas") filtrosAtivosCount++;
    if (!somenteDisp) filtrosAtivosCount++;
    if (ordenacaoAtiva !== "padrao") filtrosAtivosCount++;

    const idFichaTecnicaAtiva = isBambuAtivo
      ? "fil-pla-bambulab"
      : (matAtivo && matAtivo !== "todos" ? matAtivo : "fil-pla-maxprint");

    const mostrarOrigemNoCard = buscaAtiva || matAtivo === "todos" || marcaAtiva === "todas";

    const topoPaginaHtml = `
      <nav class="sj-breadcrumb" aria-label="Você está em">
        <button type="button" data-breadcrumb-go="home">Início</button>
        <span aria-hidden="true">›</span>
        <span class="sj-bc-node">Filamentos 3D</span>
        <span aria-hidden="true">›</span>
        <strong aria-current="page">${escaparHtml(materialNomeBreadcrumb)}</strong>
      </nav>

      <header class="sj-catalog-page-head">
        <div class="sj-catalog-head-copy">
          <h1>Filamentos 3D</h1>
          <p>Bobinas de 1 kg, 1,75 mm. Masterprint (universal) ou Bambu Lab (chip RFID).</p>
        </div>
        <div class="sj-catalog-head-actions">
          <button type="button" class="sj-spec-trigger-btn" data-hub-open-spec="${escaparHtml(idFichaTecnicaAtiva)}">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line></svg>
            <span>Ficha técnica</span>
          </button>
        </div>
      </header>

      <!-- 1. BUSCA SEMPRE VISÍVEL NO TOPO (PESQUISA EM TODO O CATÁLOGO) -->
      <div class="sj-fil-search-row">
        <div class="sj-fil-search-top-bar" role="search">
          <span class="sj-fil-search-icon" aria-hidden="true">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
          </span>
          <label for="sj-fil-search-input" class="sr-only">Buscar cor, código, material ou marca em todo o catálogo de filamentos</label>
          <input
            type="search"
            id="sj-fil-search-input"
            value="${escaparHtml(state.busca || "")}"
            placeholder="Buscar cor, código (ex: 110, 162), material ou marca..."
            aria-label="Buscar cor, código, material ou marca em todo o catálogo de filamentos"
            autocomplete="off"
          />
          ${state.busca
        ? `<button type="button" class="sj-toolbar-clear" id="sj-fil-search-clear" aria-label="Limpar busca">×</button>`
        : `<kbd class="sj-fil-search-kbd" title="Pressione / para buscar">/</kbd>`}
        </div>
        <div class="sj-fil-quick-terms" aria-label="Buscas rápidas">
          <span class="sj-fil-quick-label">Populares:</span>
          <button type="button" class="sj-fil-quick-chip" data-hub-sugg-query="PLA Silk">PLA Silk</button>
          <button type="button" class="sj-fil-quick-chip" data-hub-sugg-query="TPU">TPU Flex</button>
          <button type="button" class="sj-fil-quick-chip" data-hub-sugg-query="Bambu Lab">Bambu Lab</button>
          <button type="button" class="sj-fil-quick-chip" data-hub-sugg-query="Preto">Preto</button>
        </div>
      </div>

      <!-- 2. ABAS DE MARCA (OPCIONAIS NA BUSCA, COM CONTAGENS AO VIVO) -->
      ${buscaAtiva ? `<div class="sj-search-suspended-hint" aria-live="polite"><span>Busca em todo o catálogo</span> — clique em uma marca, material ou cor abaixo apenas se quiser refinar os resultados.</div>` : ""}
      <div class="sj-fil-brand-tabs ${buscaAtiva && marcaAtiva === "todas" ? "is-search-suspended" : ""}" role="tablist" aria-label="Escolher marca de filamento">
        <button
          type="button"
          role="tab"
          aria-selected="${marcaAtiva === "MaxPrint" ? "true" : "false"}"
          class="sj-fil-brand-tab ${marcaAtiva === "MaxPrint" ? "active" : ""} ${qtdMarcaMaster === 0 ? "is-zero" : ""}"
          data-hub-select-brand="MaxPrint"
        >
          <div class="sj-fil-brand-tab-head">
            <strong>Masterprint</strong>
            <span class="sj-fil-brand-count">${qtdMarcaMaster} ${qtdMarcaMaster === 1 ? "cor" : "cores"}</span>
          </div>
          <span class="sj-fil-brand-tab-desc">Universal, funciona em qualquer impressora 3D</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected="${marcaAtiva === "Bambu Lab" ? "true" : "false"}"
          class="sj-fil-brand-tab is-bambu ${marcaAtiva === "Bambu Lab" ? "active" : ""} ${qtdMarcaBambu === 0 ? "is-zero" : ""}"
          data-hub-select-brand="Bambu Lab"
        >
          <div class="sj-fil-brand-tab-head">
            <strong>Bambu Lab RFID</strong>
            <span class="sj-fil-brand-count">${qtdMarcaBambu} ${qtdMarcaBambu === 1 ? "cor" : "cores"}</span>
          </div>
          <span class="sj-fil-brand-tab-desc">Leitura automática no AMS e AMS Lite</span>
        </button>
      </div>

      <!-- 3. ABAS DE MATERIAL (OPCIONAIS, COM "TODOS" COMO PADRÃO) -->
      ${barraMateriaisHtml}

      <!-- 4. FAMÍLIA DE COR + SOMENTE DISPONÍVEIS + ORDENAÇÃO + FILTRAR MOBILE -->
      <div class="sj-catalog-toolbar" role="region" aria-label="Refinar filamentos">
        <div class="sj-color-family-pills ${buscaAtiva && familiaAtiva === "todas" ? "is-search-suspended" : ""}" role="group" aria-label="Família de cor">
          ${familiasCor.map((fam) => `
            <button
              type="button"
              class="sj-color-family-btn ${familiaAtiva === fam.id ? "active" : ""}"
              data-hub-color-family="${fam.id}"
              aria-pressed="${familiaAtiva === fam.id ? "true" : "false"}"
            >
              <span class="sj-cf-dot" style="background: ${fam.hex};" aria-hidden="true"></span>
              <span>${fam.label}</span>
            </button>
          `).join("")}
        </div>

        <div class="sj-toolbar-right">
          <label class="sj-avail-toggle">
            <input type="checkbox" id="sj-fil-avail-toggle" ${somenteDisp ? "checked" : ""} />
            <span>Somente disponíveis</span>
          </label>

          <select id="sj-fil-sort-select" class="sj-toolbar-select" aria-label="Ordenar cores">
            <option value="padrao" ${ordenacaoAtiva === "padrao" ? "selected" : ""}>Ordem padrão</option>
            <option value="menor-preco" ${ordenacaoAtiva === "menor-preco" ? "selected" : ""}>Menor preço</option>
            <option value="maior-preco" ${ordenacaoAtiva === "maior-preco" ? "selected" : ""}>Maior preço</option>
            <option value="az" ${ordenacaoAtiva === "az" ? "selected" : ""}>A–Z</option>
          </select>

          <button type="button" class="sj-mobile-filter-btn" id="sj-fil-open-sheet-btn">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon></svg>
            <span>Filtrar${filtrosAtivosCount > 0 ? ` (${filtrosAtivosCount})` : ""}</span>
          </button>
        </div>
      </div>

      ${buscaAtiva ? `
        <div class="sj-fil-search-banner" role="status" aria-live="polite">
          <span>Mostrando <strong>${totalResultados}</strong> ${totalResultados === 1 ? "resultado" : "resultados"} para "<strong>${escaparHtml(parsed.raw)}</strong>" em todo o catálogo</span>
          <button type="button" class="sj-inline-reset-link" id="sj-fil-banner-clear-search">Limpar busca</button>
        </div>
      ` : ""}

      ${ocultosEsgotadosCount > 0 && (buscaAtiva || totalResultados === 0) ? `
        <div class="sj-hidden-oos-bar" role="status">
          <span>${ocultosEsgotadosCount} ${ocultosEsgotadosCount === 1 ? "resultado esgotado oculto" : "resultados esgotados ocultos"} pelo filtro "Somente disponíveis".</span>
          <button type="button" class="sj-hidden-oos-btn" id="sj-fil-show-hidden-oos">Mostrar</button>
        </div>
      ` : ""}

      <div class="sj-catalog-results-meta" aria-live="polite">
        <span>
          Mostrando <strong>${visiveis.length}</strong> de <strong>${totalResultados}</strong> ${totalResultados === 1 ? "cor" : "cores"}
          ${filtrosAtivosCount > 0 ? ` • <strong>${filtrosAtivosCount}</strong> ${filtrosAtivosCount === 1 ? "filtro ativo" : "filtros ativos"}` : ""}
        </span>
        ${filtrosAtivosCount > 0
        ? `<button type="button" class="sj-inline-reset-link" data-hub-reset-filters="1">Limpar filtros</button>`
        : ""}
      </div>
    `;

    let gradeCoresHtml = "";
    if (visiveis.length === 0) {
      gradeCoresHtml = `
        <div class="sj-empty-state">
          <div class="sj-empty-icon" aria-hidden="true">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
          </div>
          <h3>${buscaAtiva ? `Nada encontrado para "${escaparHtml(parsed.raw)}"` : "Nenhuma cor encontrada"}</h3>
          <p>${buscaAtiva ? "Tente outro código ou nome, ou escolha uma das sugestões rápidas abaixo." : "Nenhuma cor corresponde aos filtros selecionados."}</p>
          <div class="sj-empty-suggestions">
            <button type="button" class="sj-empty-sugg-chip" data-hub-sugg-query="verde">Ver todos os verdes</button>
            <button type="button" class="sj-empty-sugg-chip" data-hub-sugg-query="silk">Ver PLA Silk</button>
            <button type="button" class="sj-empty-sugg-chip" data-hub-sugg-query="tpu">Ver TPU Flex</button>
            <button type="button" class="sj-empty-sugg-chip" data-hub-sugg-query="bambu">Ver Bambu Lab</button>
          </div>
          ${buscaAtiva
          ? `<button type="button" class="sj-btn-primary" id="sj-fil-empty-clear-search">Limpar busca</button>`
          : `<button type="button" class="sj-btn-primary" data-hub-reset-filters="1">Limpar filtros</button>`}
        </div>
      `;
    } else {
      gradeCoresHtml = `
        <div class="sj-fil-clean-grid">
          ${visiveis.map(({ entry }) => {
        const isEsg = entry.stCor === "esgotado";
        const ehFavCor = isFavorito(entry.dbProductId);
        const seloHtml = renderizarSeloEstoqueHtml(entry.stCor, false);
        const nomeHtml = buscaAtiva ? destacarTrechoBuscaSeguro(entry.nomeLimpo, parsed.raw) : escaparHtml(entry.nomeLimpo);
        const originLabel = `${entry.marcaLabel} · ${entry.materialLabel}${entry.codDigits ? ` · #${entry.codDigits}` : ""}`;

        return `
              <article class="sj-fil-card ${isEsg ? "tile-is-esgotado" : ""}">
                <div
                  class="sj-fil-card-media"
                  style="--fil-tint: ${escaparHtml(entry.cor.hex || "#e2e8f0")};"
                  data-hub-open-qv="${escaparHtml(entry.itemId)}"
                  data-hub-color-idx="${entry.originalIdx}"
                  data-hub-brand="${escaparHtml(entry.marcaKey)}"
                  role="button"
                  tabindex="0"
                  aria-label="Visualizar ${escaparHtml(entry.nomeLimpo)}"
                >
                  ${seloHtml}
                  <button
                    type="button"
                    class="card-fav-btn fil-fav-btn ${ehFavCor ? "active" : ""}"
                    data-toggle-fav="${escaparHtml(entry.dbProductId)}"
                    aria-label="Favoritar ${escaparHtml(entry.nomeLimpo)}"
                    title="Favoritar esta cor"
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="${ehFavCor ? "#f04e23" : "none"}" stroke="${ehFavCor ? "#f04e23" : "#64748b"}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
                    </svg>
                  </button>
                  <img
                    src="${escaparHtml(entry.imgUrl)}"
                    alt="${escaparHtml(`${entry.nomeLimpo} — ${entry.marcaLabel} ${entry.materialLabel}`)}"
                    style="filter: ${escaparHtml(entry.imgFilter)};"
                    loading="lazy"
                    width="240"
                    height="240"
                  />
                </div>

                <div class="sj-fil-card-body">
                  <button
                    type="button"
                    class="sj-fil-name-row"
                    data-hub-open-qv="${escaparHtml(entry.itemId)}"
                    data-hub-color-idx="${entry.originalIdx}"
                    data-hub-brand="${escaparHtml(entry.marcaKey)}"
                  >
                    <span class="sj-fil-dot" style="background: ${escaparHtml(entry.cor.hex || "#94a3b8")};" aria-hidden="true"></span>
                    <strong class="sj-fil-name">${nomeHtml}</strong>
                  </button>
                  ${mostrarOrigemNoCard ? `<span class="sj-fil-origin-tag">${escaparHtml(originLabel)}</span>` : ""}

                  <div class="sj-fil-card-bottom">
                    <strong class="sj-fil-price ${entry.precoNum <= 0 ? "is-consulta" : ""}">${escaparHtml(entry.precoExibir)}</strong>
                    ${renderInlineActionControlHtml({
          dbProductId: entry.dbProductId,
          itemId: entry.itemId,
          corIdx: entry.originalIdx,
          marca: entry.marcaKey,
          isEsgotado: isEsg,
          isConsulta: entry.precoNum <= 0,
          isQuickFilament: true,
          itemNome: entry.cor.nome,
          fullWidth: true
        })}
                  </div>
                </div>
              </article>
            `;
      }).join("")}
        </div>
        ${totalPaginas > 1 ? `
          <nav class="sj-fil-pagination" aria-label="Paginação de filamentos">
            <button type="button" class="sj-fil-page-btn" id="sj-fil-page-prev" ${paginaAtual <= 1 ? "disabled" : ""}>← Anterior</button>
            <span style="font-size:0.84rem; font-weight:700; color:#475569;">Página ${paginaAtual} de ${totalPaginas}</span>
            <button type="button" class="sj-fil-page-btn" id="sj-fil-page-next" ${paginaAtual >= totalPaginas ? "disabled" : ""}>Próxima →</button>
            ${porPagina < 48 && totalResultados > 24 ? `<button type="button" class="sj-fil-page-btn" id="sj-fil-page-48">Mostrar 48 por página</button>` : ""}
          </nav>
        ` : ""}
      `;
    }

    const bannerVipHtml = window.SJ_SITE_CHROME?.renderizarBannerVipInternoHtml?.() || "";

    return `
      <div class="filament-brand-hub-wrapper sj-fil-studio" data-filament-hub="${contexto}" id="filament-ext-box-${contexto}">
        ${topoPaginaHtml}
        ${gradeCoresHtml}
        ${bannerVipHtml}
      </div>
    `;
  }

  function vincularEventosHubFilamentos(rootEl, contexto = "catalogo") {
    if (!rootEl) return;

    const reRenderizarHub = (preservarFocoBusca = false, pushUrl = false) => {
      const wrapper = rootEl.querySelector(`[data-filament-hub="${contexto}"]`);
      if (!wrapper) return;
      wrapper.outerHTML = gerarHubFilamentosHtml(contexto);
      vincularEventosHubFilamentos(rootEl, contexto);
      window.SJ_SITE_CHROME?.vincularBannerVipInterno?.(rootEl);
      sincronizarUrlFiltrosFilamento(pushUrl);
      if (preservarFocoBusca) {
        const inp = document.getElementById("sj-fil-search-input");
        if (inp) {
          inp.focus();
          const len = inp.value.length;
          inp.setSelectionRange?.(len, len);
        }
      }
    };

    const aplicarNovoTermoBusca = (novoTermo, preservarFoco = true) => {
      const antesAtiva = analisarBuscaFilamento(state.busca).ativa;
      const depoisAtiva = analisarBuscaFilamento(novoTermo).ativa;

      if (!antesAtiva && depoisAtiva) {
        // Salva estado anterior das abas e família de cor antes de iniciar busca global
        state.hubFilamentoEstadoAntesBusca = {
          marca: state.hubFilamentoMarcaAtiva,
          mat: state.hubFilamentoMaterialMaxPrint,
          bambu: state.hubFilamentoFiltroBambu,
          familia: state.hubFilamentoFamiliaCor
        };
        state.hubFilamentoBuscaMarca = "todas";
        state.hubFilamentoBuscaMaterial = "todos";
        state.hubFilamentoBuscaFamilia = "todas";
      } else if (antesAtiva && !depoisAtiva) {
        // Restaura exatamente marca, material e família de cor escolhidos antes da busca
        if (state.hubFilamentoEstadoAntesBusca) {
          state.hubFilamentoMarcaAtiva = state.hubFilamentoEstadoAntesBusca.marca || "MaxPrint";
          state.hubFilamentoMaterialMaxPrint = state.hubFilamentoEstadoAntesBusca.mat || "todos";
          state.hubFilamentoFiltroBambu = state.hubFilamentoEstadoAntesBusca.bambu || "todos";
          state.hubFilamentoFamiliaCor = state.hubFilamentoEstadoAntesBusca.familia || "todas";
          state.hubFilamentoEstadoAntesBusca = null;
        }
        state.hubFilamentoBuscaMarca = "todas";
        state.hubFilamentoBuscaMaterial = "todos";
        state.hubFilamentoBuscaFamilia = "todas";
      }

      state.busca = novoTermo;
      state.hubFilamentoPagina = 1;
      const sGlobal = document.getElementById("global-search-input");
      const sInline = document.getElementById("inline-search-input");
      if (sGlobal && sGlobal.value !== state.busca) sGlobal.value = state.busca;
      if (sInline && sInline.value !== state.busca) sInline.value = state.busca;
      reRenderizarHub(preservarFoco, false);
    };

    if (!state.hubFilamentoAtalhoTecladoVinculado) {
      state.hubFilamentoAtalhoTecladoVinculado = true;
      document.addEventListener("keydown", (e) => {
        if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
        if (state.categoriaMenu !== "filamentos") return;
        const tag = String(document.activeElement?.tagName || "").toUpperCase();
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
        const inp = document.getElementById("sj-fil-search-input");
        if (inp) {
          e.preventDefault();
          inp.focus();
          inp.select?.();
        }
      });
    }

    window.SJ_SITE_CHROME?.vincularBannerVipInterno?.(rootEl);

    rootEl.querySelectorAll("[data-breadcrumb-go]").forEach((btn) => {
      btn.addEventListener("click", () => navegarParaCategoria(btn.getAttribute("data-breadcrumb-go") || "home"));
    });

    rootEl.querySelectorAll("[data-hub-select-brand]").forEach((el) => {
      el.addEventListener("click", () => {
        const pickedBrand = el.getAttribute("data-hub-select-brand") || "MaxPrint";
        if (analisarBuscaFilamento(state.busca).ativa) {
          state.hubFilamentoBuscaMarca = state.hubFilamentoBuscaMarca === pickedBrand ? "todas" : pickedBrand;
          state.hubFilamentoBuscaMaterial = "todos";
        } else {
          state.hubFilamentoMarcaAtiva = pickedBrand;
        }
        state.hubFilamentoPagina = 1;
        reRenderizarHub(false, true);
      });
    });

    rootEl.querySelectorAll("[data-hub-max-mat]").forEach((tabBtn) => {
      tabBtn.addEventListener("click", () => {
        const pickedMat = tabBtn.getAttribute("data-hub-max-mat") || "todos";
        if (analisarBuscaFilamento(state.busca).ativa) {
          state.hubFilamentoBuscaMaterial = pickedMat;
        } else {
          state.hubFilamentoMaterialMaxPrint = pickedMat;
        }
        state.hubFilamentoPagina = 1;
        reRenderizarHub(false, true);
      });
    });

    rootEl.querySelectorAll("[data-hub-bambu-filter]").forEach((tabBtn) => {
      tabBtn.addEventListener("click", () => {
        state.hubFilamentoFiltroBambu = tabBtn.getAttribute("data-hub-bambu-filter") || "todos";
        state.hubFilamentoPagina = 1;
        reRenderizarHub(false, true);
      });
    });

    rootEl.querySelectorAll("[data-hub-color-family]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pickedFam = btn.getAttribute("data-hub-color-family") || "todas";
        if (analisarBuscaFilamento(state.busca).ativa) {
          state.hubFilamentoBuscaFamilia = pickedFam;
        } else {
          state.hubFilamentoFamiliaCor = pickedFam;
        }
        state.hubFilamentoPagina = 1;
        reRenderizarHub(false, true);
      });
    });

    rootEl.querySelector("#sj-fil-avail-toggle")?.addEventListener("change", (e) => {
      state.hubFilamentoSomenteDisponiveis = Boolean(e.target.checked);
      state.hubFilamentoPagina = 1;
      reRenderizarHub(false, true);
    });

    rootEl.querySelector("#sj-fil-show-hidden-oos")?.addEventListener("click", () => {
      state.hubFilamentoSomenteDisponiveis = false;
      state.hubFilamentoPagina = 1;
      reRenderizarHub(false, true);
    });

    rootEl.querySelector("#sj-fil-sort-select")?.addEventListener("change", (e) => {
      state.hubFilamentoOrdenacao = e.target.value || "padrao";
      state.hubFilamentoPagina = 1;
      reRenderizarHub(false, true);
    });

    const searchInp = rootEl.querySelector("#sj-fil-search-input");
    if (searchInp) {
      let timerBusca = null;
      searchInp.addEventListener("input", () => {
        clearTimeout(timerBusca);
        timerBusca = setTimeout(() => {
          aplicarNovoTermoBusca(searchInp.value || "", true);
        }, 200);
      });
    }

    const limparApenasBusca = () => {
      aplicarNovoTermoBusca("", true);
    };
    rootEl.querySelector("#sj-fil-search-clear")?.addEventListener("click", limparApenasBusca);
    rootEl.querySelector("#sj-fil-banner-clear-search")?.addEventListener("click", limparApenasBusca);
    rootEl.querySelector("#sj-fil-empty-clear-search")?.addEventListener("click", limparApenasBusca);

    rootEl.querySelectorAll("[data-hub-sugg-query]").forEach((chip) => {
      chip.addEventListener("click", () => {
        aplicarNovoTermoBusca(chip.getAttribute("data-hub-sugg-query") || "", false);
      });
    });

    rootEl.querySelectorAll("[data-hub-reset-filters]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.hubFilamentoEstadoAntesBusca = null;
        state.busca = "";
        state.hubFilamentoMarcaAtiva = "MaxPrint";
        state.hubFilamentoMaterialMaxPrint = "todos";
        state.hubFilamentoFiltroBambu = "todos";
        state.hubFilamentoBuscaMarca = "todas";
        state.hubFilamentoBuscaMaterial = "todos";
        state.hubFilamentoBuscaFamilia = "todas";
        state.hubFilamentoFamiliaCor = "todas";
        state.hubFilamentoOrdenacao = "padrao";
        state.hubFilamentoSomenteDisponiveis = true;
        state.hubFilamentoPagina = 1;
        const sGlobal = document.getElementById("global-search-input");
        const sInline = document.getElementById("inline-search-input");
        if (sGlobal) sGlobal.value = "";
        if (sInline) sInline.value = "";
        reRenderizarHub(false, true);
      });
    });

    rootEl.querySelector("#sj-fil-page-prev")?.addEventListener("click", () => {
      state.hubFilamentoPagina = Math.max(1, Number(state.hubFilamentoPagina || 1) - 1);
      reRenderizarHub(false, false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
    rootEl.querySelector("#sj-fil-page-next")?.addEventListener("click", () => {
      state.hubFilamentoPagina = Number(state.hubFilamentoPagina || 1) + 1;
      reRenderizarHub(false, false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
    rootEl.querySelector("#sj-fil-page-48")?.addEventListener("click", () => {
      state.hubFilamentoPorPagina = 48;
      state.hubFilamentoPagina = 1;
      reRenderizarHub(false, false);
    });

    rootEl.querySelectorAll("[data-hub-open-spec]").forEach((btn) => {
      btn.addEventListener("click", () => {
        abrirModalFichaTecnicaFilamento(btn.getAttribute("data-hub-open-spec"));
      });
    });

    // Bottom sheet mobile de filtros (<dialog closedby="any">)
    rootEl.querySelector("#sj-fil-open-sheet-btn")?.addEventListener("click", () => {
      const sheetHtml = `
        <div class="sj-sheet-panel">
          <div class="sj-sheet-head">
            <h2 id="sj-filter-sheet-title">Filtrar filamentos</h2>
            <button type="button" class="sj-dialog-close" data-close-native-dialog aria-label="Fechar filtros">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
            </button>
          </div>

          <div class="sj-sheet-body">
            <label class="sj-sheet-field">
              <span>Marca</span>
              <select id="sj-sheet-brand">
                <option value="MaxPrint" ${state.hubFilamentoMarcaAtiva === "MaxPrint" ? "selected" : ""}>Masterprint (Universal)</option>
                <option value="Bambu Lab" ${state.hubFilamentoMarcaAtiva === "Bambu Lab" ? "selected" : ""}>Bambu Lab (Chip RFID)</option>
              </select>
            </label>

            <label class="sj-sheet-field">
              <span>Material (Masterprint)</span>
              <select id="sj-sheet-material">
                <option value="todos" ${state.hubFilamentoMaterialMaxPrint === "todos" ? "selected" : ""}>Todos os materiais</option>
                ${FILAMENTO_MATERIAIS_MASTER.map((m) => `<option value="${m.id}" ${state.hubFilamentoMaterialMaxPrint === m.id ? "selected" : ""}>${m.curto}</option>`).join("")}
              </select>
            </label>

            <label class="sj-sheet-field">
              <span>Família de cor</span>
              <select id="sj-sheet-color">
                <option value="todas" ${state.hubFilamentoFamiliaCor === "todas" ? "selected" : ""}>Todas</option>
                <option value="neutros" ${state.hubFilamentoFamiliaCor === "neutros" ? "selected" : ""}>Neutros (Branco, Preto, Cinza)</option>
                <option value="quentes" ${state.hubFilamentoFamiliaCor === "quentes" ? "selected" : ""}>Quentes (Vermelho, Laranja, Amarelo)</option>
                <option value="frios" ${state.hubFilamentoFamiliaCor === "frios" ? "selected" : ""}>Frios (Azul, Roxo, Ciano)</option>
                <option value="verdes" ${state.hubFilamentoFamiliaCor === "verdes" ? "selected" : ""}>Verdes</option>
                <option value="especiais" ${state.hubFilamentoFamiliaCor === "especiais" ? "selected" : ""}>Especiais (Silk, Dual, Glitter)</option>
              </select>
            </label>

            <label class="sj-sheet-field">
              <span>Ordenar por</span>
              <select id="sj-sheet-sort">
                <option value="padrao" ${state.hubFilamentoOrdenacao === "padrao" ? "selected" : ""}>Ordem padrão</option>
                <option value="menor-preco" ${state.hubFilamentoOrdenacao === "menor-preco" ? "selected" : ""}>Menor preço</option>
                <option value="maior-preco" ${state.hubFilamentoOrdenacao === "maior-preco" ? "selected" : ""}>Maior preço</option>
                <option value="az" ${state.hubFilamentoOrdenacao === "az" ? "selected" : ""}>A–Z</option>
              </select>
            </label>

            <label class="sj-avail-toggle sj-sheet-toggle">
              <input type="checkbox" id="sj-sheet-avail" ${state.hubFilamentoSomenteDisponiveis !== false ? "checked" : ""} />
              <span>Somente disponíveis</span>
            </label>
          </div>

          <div class="sj-sheet-foot">
            <button type="button" class="sj-btn-outline" id="sj-sheet-reset">Limpar</button>
            <button type="button" class="sj-btn-primary" id="sj-sheet-apply">Aplicar filtros</button>
          </div>
        </div>
      `;
      abrirDialogoNativo("sj-fil-filter-sheet", sheetHtml, (dlg) => {
        dlg.querySelector("#sj-sheet-reset")?.addEventListener("click", () => {
          state.hubFilamentoMaterialMaxPrint = "todos";
          state.hubFilamentoFamiliaCor = "todas";
          state.hubFilamentoOrdenacao = "padrao";
          state.hubFilamentoSomenteDisponiveis = true;
          state.hubFilamentoPagina = 1;
          dlg.close();
          reRenderizarHub(false, true);
        });
        dlg.querySelector("#sj-sheet-apply")?.addEventListener("click", () => {
          state.hubFilamentoMarcaAtiva = dlg.querySelector("#sj-sheet-brand")?.value || "MaxPrint";
          state.hubFilamentoMaterialMaxPrint = dlg.querySelector("#sj-sheet-material")?.value || "todos";
          state.hubFilamentoFamiliaCor = dlg.querySelector("#sj-sheet-color")?.value || "todas";
          state.hubFilamentoOrdenacao = dlg.querySelector("#sj-sheet-sort")?.value || "padrao";
          state.hubFilamentoSomenteDisponiveis = Boolean(dlg.querySelector("#sj-sheet-avail")?.checked);
          state.hubFilamentoPagina = 1;
          dlg.close();
          reRenderizarHub(false, true);
        });
      });
    });

    // Favoritar cor (continua liberado mesmo em produto esgotado!)
    rootEl.querySelectorAll(".fil-fav-btn[data-toggle-fav]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleFavorito(btn.getAttribute("data-toggle-fav"));
      });
    });

    // Abrir visualização rápida (Quick View) ao clicar na foto ou no nome da cor
    rootEl.querySelectorAll("[data-hub-open-qv]").forEach((el) => {
      const handler = (e) => {
        if (e.target.closest("[data-toggle-fav]")) return;
        const itemId = el.getAttribute("data-hub-open-qv");
        const corIdx = Number(el.getAttribute("data-hub-color-idx") || 0);
        const marca = el.getAttribute("data-hub-brand") || "MaxPrint";
        abrirQuickViewFilamento(itemId, corIdx, marca);
      };
      el.addEventListener("click", handler);
      if (el.getAttribute("role") === "button") {
        el.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handler(e);
          }
        });
      }
    });

    // Adicionar / Stepper "- Qtd +" direto no cartão
    rootEl.querySelectorAll("[data-hub-quick-add]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const itemId = btn.getAttribute("data-hub-quick-add");
        const corIdx = Number(btn.getAttribute("data-hub-color-idx") || 0);
        const marca = btn.getAttribute("data-hub-brand") || "MaxPrint";
        const item = window.SITE_DATA.catalogo.find((i) => i.id === itemId);
        if (!item) return;
        const isBambu = marca === "Bambu Lab";
        const paleta = obterPaletaPorChave(item.usaCoresDinamicas, isBambu) || [];
        const corObj = paleta[corIdx] || paleta[0];
        if (!corObj) return;
        if ((corObj.estoqueStatus || item.estoqueStatus) === "esgotado") {
          mostrarToast("Produto esgotado.", "warning");
          return;
        }

        const apresentacao = isBambu
          ? ((corObj.nome || "").toLowerCase().includes("refil") ? "1KG Refil RFID" : "1KG Carretel RFID")
          : "1KG";

        adicionarItemNaCaixa(item.id, btn, {
          marca,
          detalhe1: apresentacao,
          corObj,
          qtd: 1
        });
      });
    });

    rootEl.querySelectorAll(".sj-card-action-wrap [data-stepper-delta]").forEach((stepBtn) => {
      stepBtn.addEventListener("click", () => {
        const wrap = stepBtn.closest("[data-cart-action-wrap]");
        if (!wrap) return;
        const dbId = wrap.dataset.cartActionWrap;
        const itemId = wrap.dataset.itemId;
        const corIdx = Number(wrap.dataset.corIdx ?? -1);
        const marca = wrap.dataset.marca || "MaxPrint";
        const delta = Number(stepBtn.getAttribute("data-stepper-delta") || 0);
        alterarQuantidadeStepperProduto(dbId, delta, itemId, corIdx, marca);
      });
    });
  }

  function obterSvgServico(itemId) {
    if (String(itemId).includes("revisao")) {
      return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>`;
    }
    if (String(itemId).includes("upgrade")) {
      return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>`;
    }
    return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"></path></svg>`;
  }

  function detectarCompatibilidadePeca(item, filtro) {
    if (filtro === "todos") return true;
    const texto = `${item.compatibilidade || ""} ${(item.select2Opcoes || []).join(" ")} ${item.nome || ""}`.toLowerCase();
    if (filtro === "A1") return /\ba1\b/.test(texto) || texto.includes("série a1") || texto.includes("a1 / a1 mini");
    if (filtro === "A1 Mini") return texto.includes("a1 mini") || texto.includes("série a1");
    if (filtro === "P1/X1/P2S") return /(p1s|p1p|x1c|p2s|corexy|ams|h2d|x1)/.test(texto);
    if (filtro === "Universal") return /(universal|fmd|fdm|qualquer|snapmaker|geral|spray|lubrificante|adesivo)/.test(texto);
    return true;
  }

  // 3. Renderiza as páginas internas (Filamentos, Impressoras, Peças, Serviços e Catálogo Completo)
  // =========================================================================
  // CATEGORIA DE FILAMENTOS — CARDS POR COR (ESPELHO DA PRÉVIA OFICIAL SJ 3D)
  // =========================================================================
  const FILAMENTO_ATALHOS_CAT = [
    { id: "todos", nome: "Todos" },
    { id: "bambu-carretel", nome: "Carretel RFID", marca: "bambu", apres: "Carretel RFID", logo: "bambu" },
    { id: "bambu-refil", nome: "Refil RFID", marca: "bambu", apres: "Refil RFID", logo: "bambu" },
    { id: "mp-pla", nome: "PLA", marca: "masterprint", linha: "PLA", logo: "masterprint" },
    { id: "mp-silk", nome: "PLA Silk", marca: "masterprint", linha: "PLA Silk", logo: "masterprint" },
    { id: "mp-petg", nome: "PETG", marca: "masterprint", linha: "PETG", logo: "masterprint" },
    { id: "mp-tpu", nome: "TPU Flexível", marca: "masterprint", linha: "TPU Flexível", logo: "masterprint" },
    { id: "mp-abs", nome: "ABS", marca: "masterprint", linha: "ABS", logo: "masterprint" }
  ];

  const FILAMENTO_ATALHOS_SEO = {
    "bambu-carretel": {
      titulo: "PLA Bambu Lab — Carretel RFID",
      desc: "Filamentos originais PLA Bambu Lab 1 kg com carretel reutilizável e chip RFID."
    },
    "bambu-refil": {
      titulo: "PLA Bambu Lab — Refil RFID",
      desc: "Filamentos originais PLA Bambu Lab 1 kg em Refil com chip RFID para AMS."
    },
    "mp-pla": {
      titulo: "PLA Masterprint 1 kg",
      desc: "Mais de 50 cores de filamento PLA Masterprint 1.75 mm lacrado a vácuo."
    },
    "mp-silk": {
      titulo: "PLA Silk Masterprint 1 kg",
      desc: "Filamentos PLA Silk Masterprint com acabamento acetinado metálico e bicolor."
    },
    "mp-petg": {
      titulo: "PETG Masterprint 1 kg",
      desc: "Filamentos PETG Masterprint 1.75 mm de alta resistência mecânica e térmica."
    },
    "mp-tpu": {
      titulo: "TPU Flexível Masterprint 1 kg",
      desc: "Filamentos TPU Flexível Masterprint 1.75 mm para peças elásticas e resistentes."
    },
    "mp-abs": {
      titulo: "ABS Masterprint 1 kg",
      desc: "Filamentos ABS Masterprint 1.75 mm para peças técnicas de alta resistência."
    }
  };

  const FILAMENTO_FAMILIAS_CAT = [
    ["neutros", "Preto, branco e cinza", "linear-gradient(135deg,#18181b 50%,#f4f4f5 50%)"],
    ["vermelhos", "Vermelhos e rosas", "#dc2626"],
    ["laranjas", "Laranjas e amarelos", "#f59e0b"],
    ["verdes", "Verdes", "#16a34a"],
    ["azuis", "Azuis", "#2563eb"],
    ["roxos", "Roxos", "#7c3aed"],
    ["marrons", "Marrons e beges", "#92400e"]
  ];

  const filCatEstado = {
    atalho: "todos",
    marca: new Set(),
    linha: new Set(),
    apres: new Set(),
    familia: new Set(),
    min: null,
    max: null,
    ordem: "destaque"
  };

  function familiaDaCorFilamento(hex) {
    const clean = String(hex || "#888888").replace(/^#/, "");
    const n = parseInt(clean.length === 3 ? clean.split("").map((x) => x + x).join("") : clean, 16);
    if (!Number.isFinite(n)) return "neutros";
    const r = ((n >> 16) & 255) / 255;
    const g = ((n >> 8) & 255) / 255;
    const b = (n & 255) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    const d = max - min;
    const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
    if (s < 0.16 || l < 0.11 || l > 0.92) return "neutros";
    let h = d === 0 ? 0 : max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
    if (h >= 320 || h < 10) return "vermelhos";
    if (h < 45) return (l < 0.45 || s < 0.45) ? "marrons" : "laranjas";
    if (h < 65) return "laranjas";
    if (h < 170) return "verdes";
    if (h < 255) return "azuis";
    return "roxos";
  }

  function coletarItensFilamentosPorCor() {
    const sd = window.SITE_DATA || {};
    const fontes = [
      { paleta: "coresBambuLab", marca: "bambu", marcaNome: "Bambu Lab", marcaInterna: "Bambu Lab", linha: "PLA RFID", produtoId: "fil-pla-bambulab" },
      { paleta: "coresMaxPrint", marca: "masterprint", marcaNome: "Masterprint", marcaInterna: "MaxPrint", linha: "PLA", produtoId: "fil-pla-maxprint" },
      { paleta: "coresPlaSilk", marca: "masterprint", marcaNome: "Masterprint", marcaInterna: "MaxPrint", linha: "PLA Silk", produtoId: "fil-silk-maxprint" },
      { paleta: "coresPetg", marca: "masterprint", marcaNome: "Masterprint", marcaInterna: "MaxPrint", linha: "PETG", produtoId: "fil-petg-maxprint" },
      { paleta: "coresTpu", marca: "masterprint", marcaNome: "Masterprint", marcaInterna: "MaxPrint", linha: "TPU Flexível", produtoId: "fil-tpu-maxprint" },
      { paleta: "coresAbsEspeciais", marca: "masterprint", marcaNome: "Masterprint", marcaInterna: "MaxPrint", linha: "ABS", produtoId: "fil-abs-especiais" }
    ];

    const lista = [];
    fontes.forEach((f) => {
      const arr = Array.isArray(sd[f.paleta]) ? sd[f.paleta] : [];
      arr.forEach((c0, idx) => {
        if (!c0) return;
        const nomeRaw = String(c0.nome || "");
        const nomeLimpo = nomeRaw.replace(/^Refil\s+/i, "").trim();
        const ehRefil =
          f.marca === "bambu" &&
          (String(c0.tipo || "").toLowerCase().includes("refil") || nomeRaw.toLowerCase().includes("refil"));
        const apresentacao =
          f.marca === "bambu"
            ? (ehRefil ? "Refil RFID" : "Carretel RFID")
            : "Carretel 1 kg";
        const titulo =
          f.marca === "bambu"
            ? `PLA Bambu Lab ${nomeLimpo} 1 kg — ${apresentacao}`
            : `${f.linha} Masterprint ${nomeLimpo} 1 kg`;
        const valorNum = Number(c0.valor || 0);
        const imgSrc = c0.imgCatalogo || (f.marca === "bambu" ? "assets/produtos/pla-bambulab.jpg" : "assets/produtos/pla-maxprint.jpg");

        lista.push({
          paleta: f.paleta,
          indice: idx,
          produtoId: f.produtoId,
          marca: f.marca,
          marcaNome: f.marcaNome,
          marcaInterna: f.marcaInterna,
          linha: f.linha,
          apresentacao,
          nome: nomeLimpo,
          cod: String(c0.cod || ""),
          hex: String(c0.hex || "#94a3b8"),
          valor: valorNum,
          preco: c0.preco || formatarMoedaBR(valorNum),
          img: imgSrc,
          estoqueStatus: c0.estoqueStatus || "disponivel",
          familia: c0.familia || familiaDaCorFilamento(c0.hex),
          titulo,
          corObj: c0
        });
      });
    });
    return lista;
  }

  function aplicarLinhaFilamentoDaUrl(params) {
    if (!params) return false;
    const linha = (params.get("linha") || "").toLowerCase().trim();
    const validIds = new Set(FILAMENTO_ATALHOS_CAT.map((a) => a.id));
    if (linha && validIds.has(linha)) {
      filCatEstado.atalho = linha;
      return true;
    }
    const marca = (params.get("marca") || "").toLowerCase();
    const mat = (params.get("material") || "").toLowerCase();
    const tipo = (params.get("tipo") || "").toLowerCase();
    if (marca === "bambu") {
      filCatEstado.atalho = tipo === "refil" ? "bambu-refil" : tipo === "carretel" ? "bambu-carretel" : "todos";
      if (filCatEstado.atalho === "todos") filCatEstado.marca.add("bambu");
      return true;
    }
    if (mat === "pla") { filCatEstado.atalho = "mp-pla"; return true; }
    if (mat === "silk" || mat === "pla-silk") { filCatEstado.atalho = "mp-silk"; return true; }
    if (mat === "petg") { filCatEstado.atalho = "mp-petg"; return true; }
    if (mat === "tpu") { filCatEstado.atalho = "mp-tpu"; return true; }
    if (mat === "abs") { filCatEstado.atalho = "mp-abs"; return true; }
    filCatEstado.atalho = "todos";
    return false;
  }

  function sincronizarUrlCategoriaFilamentos(usePush = false) {
    if (ehPaginaAdminAtual() || state.categoriaMenu !== "filamentos" || !window.history) return;
    const params = new URLSearchParams();
    params.set("categoria", "filamentos");
    if (filCatEstado.atalho && filCatEstado.atalho !== "todos") {
      params.set("linha", filCatEstado.atalho);
    }
    const nextUrl = `/?${params.toString()}`;
    const statePayload = { view: "cat", cat: "filamentos", linha: filCatEstado.atalho };
    if (usePush && window.history.pushState) {
      window.history.pushState(statePayload, "", nextUrl);
    } else if (window.history.replaceState) {
      window.history.replaceState(statePayload, "", nextUrl);
    }
    atualizarSeoDinamico({ view: "cat", cat: "filamentos", linha: filCatEstado.atalho });
  }

  function renderizarCategoriaFilamentosPorCor(container) {
    const PIX_DESCONTO = 0.05;
    const PARCELAS_MAX = 10;
    const LOGOS = {
      bambu: "assets/img/marcas/bambulab-logo.svg",
      masterprint: "assets/img/marcas/masterprint-logo.png"
    };
    const itens = coletarItensFilamentosPorCor();

    function casaAtalho(i, a) {
      if (!a) return true;
      return (
        (!a.marca || i.marca === a.marca) &&
        (!a.apres || i.apresentacao === a.apres) &&
        (!a.linha || i.linha === a.linha)
      );
    }

    const contar = (campo, valor) => itens.filter((i) => i[campo] === valor).length;
    const linhasUnicas = [...new Set(itens.map((i) => i.linha))];
    const apresUnicas = [...new Set(itens.map((i) => i.apresentacao))];

    const checkboxesHtml = (campo, valores, rotulo = (v) => v) =>
      valores
        .map((v) => {
          const checked = filCatEstado[campo].has(v) ? "checked" : "";
          const campoItem = campo === "apres" ? "apresentacao" : campo;
          return `<label class="fil-check"><input type="checkbox" data-fil-campo="${campo}" value="${escaparHtml(v)}" ${checked}> ${escaparHtml(rotulo(v))} <small>(${contar(campoItem, v)})</small></label>`;
        })
        .join("");

    const atalhosHtml = FILAMENTO_ATALHOS_CAT.map((a) => {
      const n = itens.filter((i) => casaAtalho(i, a)).length;
      const logo = a.logo ? `<img src="${LOGOS[a.logo]}" alt="" loading="lazy">` : "";
      const sel = a.id === filCatEstado.atalho ? "true" : "false";
      return `<button type="button" class="fil-atalho" role="tab" data-fil-atalho="${escaparHtml(a.id)}" aria-selected="${sel}">${logo}${escaparHtml(a.nome)} <small>${n}</small></button>`;
    }).join("");

    const familiasHtml = FILAMENTO_FAMILIAS_CAT.map(([id, nome, bg]) => {
      const pressed = filCatEstado.familia.has(id) ? "true" : "false";
      return `<button type="button" class="fil-familia" data-fil-familia="${escaparHtml(id)}" aria-pressed="${pressed}" title="${escaparHtml(nome)}" aria-label="${escaparHtml(nome)}" style="background:${bg}"></button>`;
    }).join("");

    container.innerHTML = `
      <div class="fil-page" id="sj-fil-cat-page">
        <nav class="fil-breadcrumb" aria-label="Você está em">
          <button type="button" data-fil-nav="home">Início</button>
          <span aria-hidden="true">›</span>
          <button type="button" data-fil-nav="todos">Filamentos</button>
          <span aria-hidden="true">›</span>
          <span id="fil-bc-atual">Todos</span>
        </nav>

        <h1 class="fil-titulo" id="fil-titulo">Filamentos</h1>

        <div class="fil-atalhos" id="fil-atalhos" role="tablist" aria-label="Linhas de filamento">
          ${atalhosHtml}
        </div>

        <div class="fil-layout">
          <aside class="fil-filtros" id="fil-filtros" aria-label="Filtros">
            <div class="fil-filtros-topo">
              <strong>Filtros</strong>
              <button type="button" class="fil-fechar" id="fil-fechar-filtros" aria-label="Fechar filtros">✕</button>
            </div>
            <form id="fil-form-filtros">
              <fieldset><legend>Marca</legend><div id="fil-f-marca">${checkboxesHtml("marca", ["bambu", "masterprint"], (v) => (v === "bambu" ? "Bambu Lab" : "Masterprint"))}</div></fieldset>
              <fieldset><legend>Linha</legend><div id="fil-f-linha">${checkboxesHtml("linha", linhasUnicas)}</div></fieldset>
              <fieldset><legend>Apresentação</legend><div id="fil-f-apres">${checkboxesHtml("apres", apresUnicas)}</div></fieldset>
              <fieldset><legend>Cor</legend><div id="fil-f-familia" class="fil-familias">${familiasHtml}</div></fieldset>
              <fieldset>
                <legend>Preço</legend>
                <div class="fil-preco">
                  <label>De<input type="number" id="fil-preco-min" inputmode="decimal" min="0" value="${filCatEstado.min ?? ""}"></label>
                  <label>Até<input type="number" id="fil-preco-max" inputmode="decimal" min="0" value="${filCatEstado.max ?? ""}"></label>
                </div>
              </fieldset>
              <button type="button" class="fil-limpar" id="fil-limpar">Limpar filtros</button>
            </form>
          </aside>

          <section class="fil-resultados" aria-live="polite">
            <div class="fil-barra">
              <button type="button" class="fil-abrir-filtros" id="fil-abrir-filtros">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg>
                Filtros
              </button>
              <span class="fil-contagem" id="fil-contagem"></span>
              <label class="fil-ordenar">
                <span>Ordenar por</span>
                <select id="fil-ordenar">
                  <option value="destaque" ${filCatEstado.ordem === "destaque" ? "selected" : ""}>Destaque</option>
                  <option value="menor" ${filCatEstado.ordem === "menor" ? "selected" : ""}>Menor preço</option>
                  <option value="maior" ${filCatEstado.ordem === "maior" ? "selected" : ""}>Maior preço</option>
                  <option value="nome" ${filCatEstado.ordem === "nome" ? "selected" : ""}>Nome (A–Z)</option>
                </select>
              </label>
            </div>
            <ul class="fil-grade" id="fil-grade"></ul>
            <p class="fil-vazio" id="fil-vazio" hidden>Nenhum filamento com esses filtros. <button type="button" id="fil-limpar-2">Limpar filtros</button></p>
          </section>
        </div>
      </div>
      <div class="fil-overlay" id="fil-overlay"></div>
    `;

    const iconeCarrinho = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 4h2l2.4 11h11l2-8H6.2"/><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/></svg>`;

    function filtrarLista() {
      const a = FILAMENTO_ATALHOS_CAT.find((x) => x.id === filCatEstado.atalho) || FILAMENTO_ATALHOS_CAT[0];
      const qTerm = String(state.busca || "").trim().toLowerCase();
      let lista = itens.filter(
        (i) =>
          casaAtalho(i, a) &&
          (!filCatEstado.marca.size || filCatEstado.marca.has(i.marca)) &&
          (!filCatEstado.linha.size || filCatEstado.linha.has(i.linha)) &&
          (!filCatEstado.apres.size || filCatEstado.apres.has(i.apresentacao)) &&
          (!filCatEstado.familia.size || filCatEstado.familia.has(i.familia)) &&
          (filCatEstado.min == null || i.valor >= filCatEstado.min) &&
          (filCatEstado.max == null || i.valor <= filCatEstado.max) &&
          (!qTerm || `${i.titulo} ${i.nome} ${i.cod} ${i.marcaNome} ${i.linha} ${i.apresentacao}`.toLowerCase().includes(qTerm))
      );
      if (filCatEstado.ordem === "menor") lista = [...lista].sort((x, y) => x.valor - y.valor);
      if (filCatEstado.ordem === "maior") lista = [...lista].sort((x, y) => y.valor - x.valor);
      if (filCatEstado.ordem === "nome") lista = [...lista].sort((x, y) => x.titulo.localeCompare(y.titulo, "pt-BR"));
      return lista;
    }

    function montarCardFilamento(i) {
      const pix = i.valor * (1 - PIX_DESCONTO);
      const rotulo = i.marca === "bambu" ? i.apresentacao.replace(" RFID", "") : i.linha;
      const ehEsgotado = i.estoqueStatus === "esgotado";
      const ehPoucas = i.estoqueStatus === "poucas_unidades";
      const selo = ehEsgotado
        ? `<span class="fcard-selo esgotado">Esgotado</span>`
        : ehPoucas
          ? `<span class="fcard-selo poucas">Últimas</span>`
          : "";
      const hrefProduto = `/?produto=${encodeURIComponent(i.produtoId)}`;

      return `
        <li class="fcard ${ehEsgotado ? "is-out-of-stock" : ""}" style="--cor:${escaparHtml(i.hex)}">
          <a class="fcard-arte" href="${hrefProduto}" data-fil-abrir="${escaparHtml(i.produtoId)}" data-fil-cor="${i.indice}" aria-label="${escaparHtml(i.titulo)}">
            ${selo}
            <span class="fcard-logo ${escaparHtml(i.marca)}"><img src="${LOGOS[i.marca]}" alt="${escaparHtml(i.marcaNome)}" loading="lazy"></span>
            <span class="fcard-foto"><img src="${escaparHtml(i.img)}" alt="${escaparHtml(i.titulo)}" loading="lazy" width="220" height="180"></span>
            <span class="fcard-rotulo">${escaparHtml(rotulo)}</span>
          </a>
          <div class="fcard-info">
            <span class="fcard-cor"><span class="fcard-bolinha"></span>${escaparHtml(i.nome)}<span class="fcard-cod">CÓD. ${escaparHtml(i.cod)}</span></span>
            <h3 class="fcard-nome"><a href="${hrefProduto}" data-fil-abrir="${escaparHtml(i.produtoId)}" data-fil-cor="${i.indice}">${escaparHtml(i.titulo)}</a></h3>
            <div class="fcard-preco">${escaparHtml(formatarMoedaBR(i.valor))}</div>
            <div class="fcard-parcela">ou em até ${PARCELAS_MAX}x no cartão</div>
            <div class="fcard-pix"><span aria-hidden="true">⚡</span><b>${escaparHtml(formatarMoedaBR(pix))}</b><span>no PIX (5% OFF)</span></div>
            <div class="fcard-acoes">
              <button type="button" class="fcard-comprar" data-fil-abrir="${escaparHtml(i.produtoId)}" data-fil-cor="${i.indice}">COMPRAR</button>
              <button type="button" class="fcard-carrinho" data-fil-add-paleta="${escaparHtml(i.paleta)}" data-fil-add-prod="${escaparHtml(i.produtoId)}" data-fil-add-cor="${i.indice}" data-fil-add-marca="${escaparHtml(i.marcaInterna)}" aria-label="Adicionar ${escaparHtml(i.titulo)} ao pedido" ${ehEsgotado ? "disabled" : ""}>${iconeCarrinho}</button>
            </div>
          </div>
        </li>
      `;
    }

    function atualizarGradeFilamentos() {
      const lista = filtrarLista();
      const a = FILAMENTO_ATALHOS_CAT.find((x) => x.id === filCatEstado.atalho) || FILAMENTO_ATALHOS_CAT[0];
      const titulo = a.id === "todos" ? "Filamentos" : a.marca === "bambu" ? `PLA Bambu Lab — ${a.nome}` : `${a.nome} Masterprint`;

      const tituloEl = container.querySelector("#fil-titulo");
      const bcAtualEl = container.querySelector("#fil-bc-atual");
      const contagemEl = container.querySelector("#fil-contagem");
      const gradeEl = container.querySelector("#fil-grade");
      const vazioEl = container.querySelector("#fil-vazio");

      if (tituloEl) tituloEl.textContent = titulo;
      if (bcAtualEl) bcAtualEl.textContent = a.id === "todos" ? "Todos" : titulo;
      if (contagemEl) contagemEl.textContent = `${lista.length} ${lista.length === 1 ? "cor" : "cores"}`;
      if (gradeEl) gradeEl.innerHTML = lista.map(montarCardFilamento).join("");
      if (vazioEl) vazioEl.hidden = lista.length > 0;

      container.querySelectorAll(".fil-atalho").forEach((b) => {
        b.setAttribute("aria-selected", b.dataset.filAtalho === filCatEstado.atalho ? "true" : "false");
      });
    }

    // Eventos de breadcrumb e chips de atalho
    container.querySelectorAll("[data-fil-nav]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const dest = btn.dataset.filNav;
        if (dest === "home") {
          navegarParaCategoria("home", true);
        } else {
          filCatEstado.atalho = "todos";
          sincronizarUrlCategoriaFilamentos(true);
          atualizarGradeFilamentos();
        }
      });
    });

    container.querySelector("#fil-atalhos")?.addEventListener("click", (e) => {
      const b = e.target.closest("[data-fil-atalho]");
      if (!b) return;
      filCatEstado.atalho = b.dataset.filAtalho || "todos";
      sincronizarUrlCategoriaFilamentos(true);
      atualizarGradeFilamentos();
    });

    // Filtros laterais
    container.querySelector("#fil-form-filtros")?.addEventListener("change", (e) => {
      const campo = e.target.dataset.filCampo;
      if (!campo || !filCatEstado[campo]) return;
      if (e.target.checked) filCatEstado[campo].add(e.target.value);
      else filCatEstado[campo].delete(e.target.value);
      atualizarGradeFilamentos();
    });

    container.querySelector("#fil-f-familia")?.addEventListener("click", (e) => {
      const b = e.target.closest("[data-fil-familia]");
      if (!b) return;
      const f = b.dataset.filFamilia;
      const on = !filCatEstado.familia.has(f);
      if (on) filCatEstado.familia.add(f);
      else filCatEstado.familia.delete(f);
      b.setAttribute("aria-pressed", on ? "true" : "false");
      atualizarGradeFilamentos();
    });

    const lerPreco = (v) => (v === "" ? null : Number(v));
    container.querySelector("#fil-preco-min")?.addEventListener("input", (e) => {
      filCatEstado.min = lerPreco(e.target.value);
      atualizarGradeFilamentos();
    });
    container.querySelector("#fil-preco-max")?.addEventListener("input", (e) => {
      filCatEstado.max = lerPreco(e.target.value);
      atualizarGradeFilamentos();
    });
    container.querySelector("#fil-ordenar")?.addEventListener("change", (e) => {
      filCatEstado.ordem = e.target.value || "destaque";
      atualizarGradeFilamentos();
    });

    const limparFiltrosFilamentos = () => {
      filCatEstado.atalho = "todos";
      filCatEstado.min = null;
      filCatEstado.max = null;
      filCatEstado.ordem = "destaque";
      ["marca", "linha", "apres", "familia"].forEach((k) => filCatEstado[k].clear());
      state.busca = "";
      container.querySelector("#fil-form-filtros")?.reset();
      container.querySelectorAll(".fil-familia").forEach((b) => b.setAttribute("aria-pressed", "false"));
      const ordEl = container.querySelector("#fil-ordenar");
      if (ordEl) ordEl.value = "destaque";
      sincronizarUrlCategoriaFilamentos(true);
      atualizarGradeFilamentos();
    };
    container.querySelector("#fil-limpar")?.addEventListener("click", limparFiltrosFilamentos);
    container.querySelector("#fil-limpar-2")?.addEventListener("click", limparFiltrosFilamentos);

    // Gaveta mobile de filtros
    const filtrosAside = container.querySelector("#fil-filtros");
    const filtrosOverlay = container.querySelector("#fil-overlay");
    const toggleGavetaFiltros = (abrir) => {
      filtrosAside?.classList.toggle("aberto", abrir);
      filtrosOverlay?.classList.toggle("aberto", abrir);
      document.body.style.overflow = abrir ? "hidden" : "";
    };
    container.querySelector("#fil-abrir-filtros")?.addEventListener("click", () => toggleGavetaFiltros(true));
    container.querySelector("#fil-fechar-filtros")?.addEventListener("click", () => toggleGavetaFiltros(false));
    filtrosOverlay?.addEventListener("click", () => toggleGavetaFiltros(false));

    // Ações nos cards: COMPRAR (abre PDP na cor certa) e Carrinho (adiciona ao pedido)
    container.querySelector("#fil-grade")?.addEventListener("click", (e) => {
      const btnAbrir = e.target.closest("[data-fil-abrir]");
      if (btnAbrir) {
        e.preventDefault();
        const prodId = btnAbrir.dataset.filAbrir;
        const corIdx = Number(btnAbrir.dataset.filCor || 0);
        if (prodId) abrirPaginaProduto(prodId, { corIdxInicial: corIdx }, true);
        return;
      }

      const btnAdd = e.target.closest("[data-fil-add-prod]");
      if (btnAdd) {
        const prodId = btnAdd.dataset.filAddProd;
        const paletaKey = btnAdd.dataset.filAddPaleta;
        const corIdx = Number(btnAdd.dataset.filAddCor || 0);
        const marca = btnAdd.dataset.filAddMarca || "MaxPrint";
        const paleta = (window.SITE_DATA && window.SITE_DATA[paletaKey]) || [];
        const corObj = paleta[corIdx] || paleta[0];
        if (!corObj) return;
        if (corObj.estoqueStatus === "esgotado") {
          mostrarToast("Produto esgotado.", "warning");
          return;
        }
        const isBambu = marca === "Bambu Lab";
        const apresentacao = isBambu
          ? ((corObj.nome || "").toLowerCase().includes("refil") || String(corObj.tipo || "").toLowerCase().includes("refil")
            ? "1KG Refil RFID"
            : "1KG Carretel RFID")
          : "1KG";
        adicionarItemNaCaixa(prodId, btnAdd, {
          marca,
          detalhe1: apresentacao,
          corObj,
          qtd: 1
        });
      }
    });

    atualizarGradeFilamentos();
    atualizarSeoDinamico({ view: "cat", cat: "filamentos", linha: filCatEstado.atalho });
  }

  function renderizarCatalogoCompleto() {
    const container = document.getElementById("catalog-sections-container");
    if (!container) return;

    const catAtiva = state.categoriaMenu || "todos";
    const vipBannerHtml = window.SJ_SITE_CHROME?.renderizarBannerVipInternoHtml?.() || "";

    // PÁGINA INTERNA EXCLUSIVA: FILAMENTOS 3D (CARDS POR COR)
    if (catAtiva === "filamentos") {
      renderizarCategoriaFilamentosPorCor(container);
      return;
    }

    // PÁGINA INTERNA EXCLUSIVA: IMPRESSORAS 3D
    if (catAtiva === "impressoras") {
      const perfis = [
        { id: "todas", label: "Todas" },
        { id: "COMECE A CRIAR", label: "Iniciantes" },
        { id: "EVOLUA SUA PRODUÇÃO", label: "Produção" },
        { id: "ALTA PERFORMANCE", label: "Alta performance" }
      ];
      const grupoAtivo = state.impressoraGrupoFiltro || "todas";
      const ordAtiva = state.impressoraOrdenacao || "padrao";
      const termo = (state.busca || "").trim().toLowerCase();

      let lista = (window.SITE_DATA.catalogo || []).filter((i) => i.categoria === "impressoras");
      if (grupoAtivo !== "todas") {
        lista = lista.filter((i) => i.grupoCatalogo === grupoAtivo);
      }
      if (termo) {
        lista = lista.filter((i) => `${i.nome} ${i.subtitulo} ${i.marca}`.toLowerCase().includes(termo));
      }
      lista.sort((a, b) => {
        const esgA = (a.estoqueStatus || "disponivel") === "esgotado" ? 1 : 0;
        const esgB = (b.estoqueStatus || "disponivel") === "esgotado" ? 1 : 0;
        if (esgA !== esgB) return esgA - esgB;
        if (ordAtiva === "menor-preco") return Number(a.precoVistaValor || 0) - Number(b.precoVistaValor || 0);
        if (ordAtiva === "maior-preco") return Number(b.precoVistaValor || 0) - Number(a.precoVistaValor || 0);
        return 0;
      });

      container.innerHTML = `
        <section class="sj-internal-page" id="sec-impressoras">
          <nav class="sj-breadcrumb" aria-label="Você está em">
            <button type="button" data-breadcrumb-go="home">Início</button>
            <span aria-hidden="true">›</span>
            <strong aria-current="page">Impressoras 3D</strong>
          </nav>

          <header class="sj-catalog-page-head">
            <div class="sj-catalog-head-copy">
              <h1>Impressoras 3D</h1>
              <p>Bambu Lab e Snapmaker com nota fiscal, garantia oficial e suporte técnico em Umuarama.</p>
            </div>
            <div class="sj-catalog-head-actions">
              <button type="button" class="sj-spec-trigger-btn" data-open-printer-compare="1">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="20" x2="18" y2="10"></line><line x1="12" y1="20" x2="12" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line></svg>
                <span>Comparar modelos</span>
              </button>
            </div>
          </header>

          <div class="sj-catalog-toolbar" role="region" aria-label="Filtros de impressoras">
            <div class="sj-toolbar-search">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
              <input type="search" id="sj-imp-search-input" value="${escaparHtml(state.busca || "")}" placeholder="Buscar modelo (ex: A1 Mini, P2S, Snapmaker)..." aria-label="Buscar impressora" autocomplete="off" />
              ${termo ? `<button type="button" class="sj-toolbar-clear" id="sj-imp-search-clear" aria-label="Limpar busca">×</button>` : ""}
            </div>

            <div class="sj-color-family-pills" role="tablist" aria-label="Perfil de uso">
              ${perfis.map((p) => `
                <button type="button" role="tab" aria-selected="${grupoAtivo === p.id ? "true" : "false"}" class="sj-color-family-btn ${grupoAtivo === p.id ? "active" : ""}" data-imp-filter-group="${escaparHtml(p.id)}">
                  <span>${escaparHtml(p.label)}</span>
                </button>
              `).join("")}
            </div>

            <div class="sj-toolbar-right">
              <select id="sj-imp-sort-select" class="sj-toolbar-select" aria-label="Ordenar impressoras">
                <option value="padrao" ${ordAtiva === "padrao" ? "selected" : ""}>Ordem padrão</option>
                <option value="menor-preco" ${ordAtiva === "menor-preco" ? "selected" : ""}>Menor preço</option>
                <option value="maior-preco" ${ordAtiva === "maior-preco" ? "selected" : ""}>Maior preço</option>
              </select>
            </div>
          </div>

          <div class="sj-catalog-results-meta">
            <span>Mostrando <strong>${lista.length}</strong> ${lista.length === 1 ? "modelo" : "modelos"}</span>
            ${(grupoAtivo !== "todas" || termo) ? `<button type="button" class="sj-inline-reset-link" id="sj-imp-reset-btn">Limpar filtros</button>` : ""}
          </div>

          ${lista.length === 0 ? `
            <div class="sj-empty-state">
              <div class="sj-empty-icon" aria-hidden="true">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
              </div>
              <h3>Nenhuma impressora encontrada</h3>
              <p>Tente outro filtro ou fale com nossos consultores pelo WhatsApp.</p>
              <button type="button" class="sj-btn-primary" id="sj-imp-reset-empty-btn">Limpar filtros</button>
            </div>
          ` : `
            <div class="combo-products-row sj-internal-cards-grid">
              ${lista.map((imp) => gerarCardHTML(imp)).join("")}
            </div>
          `}

          ${vipBannerHtml}
        </section>
      `;

      container.querySelectorAll("[data-breadcrumb-go]").forEach((b) => b.addEventListener("click", () => navegarParaCategoria("home")));
      container.querySelectorAll("[data-imp-filter-group]").forEach((b) => {
        b.addEventListener("click", () => {
          state.impressoraGrupoFiltro = b.getAttribute("data-imp-filter-group") || "todas";
          renderizarCatalogoCompleto();
        });
      });
      container.querySelector("#sj-imp-sort-select")?.addEventListener("change", (e) => {
        state.impressoraOrdenacao = e.target.value || "padrao";
        renderizarCatalogoCompleto();
      });
      const impInp = container.querySelector("#sj-imp-search-input");
      if (impInp) {
        let t = null;
        impInp.addEventListener("input", () => {
          clearTimeout(t);
          t = setTimeout(() => {
            state.busca = impInp.value || "";
            renderizarCatalogoCompleto();
            const restored = document.getElementById("sj-imp-search-input");
            restored?.focus();
          }, 160);
        });
      }
      const resetImp = () => {
        state.busca = "";
        state.impressoraGrupoFiltro = "todas";
        state.impressoraOrdenacao = "padrao";
        renderizarCatalogoCompleto();
      };
      container.querySelector("#sj-imp-search-clear")?.addEventListener("click", resetImp);
      container.querySelector("#sj-imp-reset-btn")?.addEventListener("click", resetImp);
      container.querySelector("#sj-imp-reset-empty-btn")?.addEventListener("click", resetImp);
      window.SJ_SITE_CHROME?.vincularBannerVipInterno?.(container);
      vincularEventosDosCards(container);
      return;
    }

    // PÁGINA INTERNA EXCLUSIVA: PEÇAS E UPGRADES
    if (catAtiva === "pecas") {
      const todasPecas = (window.SITE_DATA.catalogo || []).filter((i) => i.categoria === "pecas");
      const areas = Array.from(new Set(todasPecas.map((i) => i.area).filter(Boolean)));
      const compatOpts = [
        { id: "todos", label: "Todas" },
        { id: "A1", label: "Bambu A1" },
        { id: "A1 Mini", label: "A1 Mini" },
        { id: "P1/X1/P2S", label: "P1 / X1 / P2S" },
        { id: "Universal", label: "Universal" }
      ];
      const modAtivo = state.pecasFiltroModelo || "todos";
      const areaAtiva = state.pecasFiltroArea || "todas";
      const termo = (state.busca || "").trim().toLowerCase();
      const limite = Number(state.pecasLimiteVisivel || 24);

      let filtradas = todasPecas.filter((p) => {
        if (!detectarCompatibilidadePeca(p, modAtivo)) return false;
        if (areaAtiva !== "todas" && (p.area || "") !== areaAtiva) return false;
        if (termo) {
          const alvo = `${p.nome} ${p.subtitulo} ${p.compatibilidade || ""} ${p.area || ""} ${p.paraQueServe || ""}`.toLowerCase();
          if (!alvo.includes(termo)) return false;
        }
        return true;
      });

      const visiveis = filtradas.slice(0, limite);
      const restantes = Math.max(0, filtradas.length - visiveis.length);

      container.innerHTML = `
        <section class="sj-internal-page" id="sec-pecas">
          <nav class="sj-breadcrumb" aria-label="Você está em">
            <button type="button" data-breadcrumb-go="home">Início</button>
            <span aria-hidden="true">›</span>
            <strong aria-current="page">Peças e Upgrades</strong>
          </nav>

          <header class="sj-catalog-page-head">
            <div class="sj-catalog-head-copy">
              <h1>Peças e Upgrades</h1>
              <p>Hotends, extrusoras, placas PEI e componentes originais com suporte técnico.</p>
            </div>
          </header>

          <div class="sj-catalog-toolbar" role="region" aria-label="Filtros de peças">
            <div class="sj-toolbar-search">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
              <input type="search" id="sj-pecas-search-input" value="${escaparHtml(state.busca || "")}" placeholder="Buscar bico, hotend, placa PEI, extrusora..." aria-label="Buscar peça" autocomplete="off" />
              ${termo ? `<button type="button" class="sj-toolbar-clear" id="sj-pecas-search-clear" aria-label="Limpar busca">×</button>` : ""}
            </div>

            <div class="sj-color-family-pills" role="group" aria-label="Compatibilidade por impressora">
              ${compatOpts.map((c) => `
                <button type="button" class="sj-color-family-btn ${modAtivo === c.id ? "active" : ""}" data-pecas-compat="${escaparHtml(c.id)}" aria-pressed="${modAtivo === c.id ? "true" : "false"}">
                  <span>${escaparHtml(c.label)}</span>
                </button>
              `).join("")}
            </div>

            <div class="sj-toolbar-right">
              <select id="sj-pecas-area-select" class="sj-toolbar-select" aria-label="Filtrar por área">
                <option value="todas" ${areaAtiva === "todas" ? "selected" : ""}>Todas as áreas</option>
                ${areas.map((a) => `<option value="${escaparHtml(a)}" ${areaAtiva === a ? "selected" : ""}>${escaparHtml(a)}</option>`).join("")}
              </select>
            </div>
          </div>

          <div class="sj-catalog-results-meta">
            <span>Mostrando <strong>${visiveis.length}</strong> de <strong>${filtradas.length}</strong> ${filtradas.length === 1 ? "peça" : "peças"}</span>
            ${(modAtivo !== "todos" || areaAtiva !== "todas" || termo) ? `<button type="button" class="sj-inline-reset-link" id="sj-pecas-reset-btn">Limpar filtros</button>` : ""}
          </div>

          ${visiveis.length === 0 ? `
            <div class="sj-empty-state">
              <div class="sj-empty-icon" aria-hidden="true">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
              </div>
              <h3>Nenhuma peça encontrada</h3>
              <p>Experimente remover o filtro de modelo ou consultar nossa equipe para peças sob encomenda.</p>
              <button type="button" class="sj-btn-primary" id="sj-pecas-reset-empty-btn">Limpar filtros</button>
            </div>
          ` : `
            <div class="combo-products-row sj-internal-cards-grid">
              ${visiveis.map((p) => gerarCardHTML(p)).join("")}
            </div>
            ${restantes > 0 ? `
              <div class="sj-load-more-wrap">
                <button type="button" class="sj-btn-load-more" id="sj-pecas-load-more-btn">
                  Carregar mais ${Math.min(24, restantes)} (${restantes} restantes)
                </button>
              </div>
            ` : ""}
          `}
        </section>
      `;

      container.querySelectorAll("[data-breadcrumb-go]").forEach((b) => b.addEventListener("click", () => navegarParaCategoria("home")));
      container.querySelectorAll("[data-pecas-compat]").forEach((b) => {
        b.addEventListener("click", () => {
          state.pecasFiltroModelo = b.getAttribute("data-pecas-compat") || "todos";
          state.pecasLimiteVisivel = 24;
          renderizarCatalogoCompleto();
        });
      });
      container.querySelector("#sj-pecas-area-select")?.addEventListener("change", (e) => {
        state.pecasFiltroArea = e.target.value || "todas";
        state.pecasLimiteVisivel = 24;
        renderizarCatalogoCompleto();
      });
      container.querySelector("#sj-pecas-load-more-btn")?.addEventListener("click", () => {
        state.pecasLimiteVisivel = Number(state.pecasLimiteVisivel || 24) + 24;
        renderizarCatalogoCompleto();
      });
      const pecasInp = container.querySelector("#sj-pecas-search-input");
      if (pecasInp) {
        let t = null;
        pecasInp.addEventListener("input", () => {
          clearTimeout(t);
          t = setTimeout(() => {
            state.busca = pecasInp.value || "";
            state.pecasLimiteVisivel = 24;
            renderizarCatalogoCompleto();
            document.getElementById("sj-pecas-search-input")?.focus();
          }, 160);
        });
      }
      const resetPecas = () => {
        state.busca = "";
        state.pecasFiltroModelo = "todos";
        state.pecasFiltroArea = "todas";
        state.pecasLimiteVisivel = 24;
        renderizarCatalogoCompleto();
      };
      container.querySelector("#sj-pecas-search-clear")?.addEventListener("click", resetPecas);
      container.querySelector("#sj-pecas-reset-btn")?.addEventListener("click", resetPecas);
      container.querySelector("#sj-pecas-reset-empty-btn")?.addEventListener("click", resetPecas);
      vincularEventosDosCards(container);
      return;
    }

    // PÁGINA INTERNA EXCLUSIVA: SERVIÇOS E MANUTENÇÃO 3D
    if (catAtiva === "manutencao") {
      const servicos = (window.SITE_DATA.catalogo || []).filter((i) => i.categoria === "manutencao");
      container.innerHTML = `
        <section class="sj-internal-page" id="sec-manutencao">
          <nav class="sj-breadcrumb" aria-label="Você está em">
            <button type="button" data-breadcrumb-go="home">Início</button>
            <span aria-hidden="true">›</span>
            <strong aria-current="page">Serviços e Manutenção</strong>
          </nav>

          <header class="sj-catalog-page-head">
            <div class="sj-catalog-head-copy">
              <h1>Serviços e Manutenção 3D</h1>
              <p>Assistência técnica especializada em Umuarama para revisão, reparos e upgrades com garantia.</p>
            </div>
          </header>

          <div class="sj-services-grid">
            ${servicos.map((srv) => {
        const ft = srv.fichaTecnica || {};
        const prazo = ft["Prazo Médio"] || ft["Diagnóstico"] || "Diagnóstico técnico na bancada";
        const msgWa = encodeURIComponent(`Olá Loja SJ 3D! Gostaria de solicitar um orçamento de serviço para "${srv.nome}".`);
        return `
                <article class="sj-service-card">
                  <div class="sj-service-card-top">
                    <span class="sj-service-icon-wrap">${obterSvgServico(srv.id)}</span>
                    <span class="sj-service-tag">${escaparHtml(srv.marca || "Oficina SJ 3D")}</span>
                  </div>
                  <h3>${escaparHtml(srv.nome)}</h3>
                  <p class="sj-service-desc">${escaparHtml(srv.subtitulo || "")}</p>
                  <ul class="sj-service-specs">
                    ${Object.entries(ft).slice(0, 4).map(([k, v]) => `<li><strong>${escaparHtml(k)}:</strong> ${escaparHtml(v)}</li>`).join("")}
                  </ul>
                  <div class="sj-service-foot">
                    <span class="sj-service-time">${escaparHtml(prazo)}</span>
                    <div class="sj-service-btns">
                      <button type="button" class="sj-btn-outline" data-open-modal="${escaparHtml(srv.id)}">Detalhes</button>
                      <a href="https://wa.me/5544991351318?text=${msgWa}" target="_blank" rel="noopener" class="sj-btn-primary">Pedir orçamento →</a>
                    </div>
                  </div>
                </article>
              `;
      }).join("")}
          </div>
        </section>
      `;

      container.querySelectorAll("[data-breadcrumb-go]").forEach((b) => b.addEventListener("click", () => navegarParaCategoria("home")));
      container.querySelectorAll("[data-open-modal]").forEach((b) => {
        b.addEventListener("click", () => abrirPaginaProduto(b.getAttribute("data-open-modal")));
      });
      return;
    }

    // CATÁLOGO COMPLETO / BUSCA GLOBAL ("todos")
    const secoesParaExibir = secoesDefinicao;
    const htmlSecoes = secoesParaExibir
      .map((sec) => {
        const itensSecao = window.SITE_DATA.catalogo.filter((item) => {
          if (item.categoria !== sec.id) return false;

          if (
            sec.id === "filamentos" &&
            state.marcaFilamentoFiltro !== "todos" &&
            item.marca !== state.marcaFilamentoFiltro &&
            !(state.marcaFilamentoFiltro === "MaxPrint" && item.marca === "Masterprint")
          ) {
            return false;
          }

          if (state.busca.trim() !== "") {
            const termo = state.busca.toLowerCase();
            let textoCores = "";
            if (item.tipoFilamento) {
              const paleta = obterPaletaPorChave(item.usaCoresDinamicas, false) || [];
              textoCores = paleta.map((c) => `${c.nome} ${c.cod} cod ${c.cod} cód ${c.cod}`).join(" ");
            }
            const alvo = `${item.nome} ${item.subtitulo} ${item.marca} ${textoCores}`.toLowerCase();
            if (!alvo.includes(termo)) return false;
          }
          return true;
        });

        if (itensSecao.length === 0) return "";

        if (sec.id === "filamentos") {
          return `
            <section class="category-section-block" id="sec-filamentos">
              <div class="category-section-header">
                <h2>Filamentos 3D</h2>
              </div>
              ${gerarHubFilamentosHtml("catalogo")}
            </section>
          `;
        }

        let itensParaRenderizar = itensSecao;
        let rodapeSecaoHtml = "";

        if (sec.id === "pecas" && state.busca.trim() === "") {
          const idsDestaque = [
            "peca-kit-hotend-bambu-a1",
            "peca-extrusora-original-a1",
            "peca-placa-peo-pei-257"
          ];
          const filtradas = idsDestaque.map((id) => itensSecao.find((i) => i.id === id)).filter(Boolean);
          itensParaRenderizar = filtradas.length > 0 ? filtradas : itensSecao.slice(0, 3);
          rodapeSecaoHtml = `
            <div style="text-align: center; width: 100%; margin-top: 20px;">
              <button type="button" class="sj-btn-load-more" data-navegar-cat="pecas">
                Ver todas as ${itensSecao.length} peças e upgrades →
              </button>
            </div>
          `;
        }

        const btnCompararHtml =
          sec.id === "impressoras"
            ? `<button type="button" class="sj-spec-trigger-btn" data-open-printer-compare="1">Comparar modelos →</button>`
            : sec.id === "pecas" && state.busca.trim() === ""
              ? `<button type="button" class="pdp-back-btn" data-navegar-cat="pecas">Ver todas (${itensSecao.length}) →</button>`
              : "";

        return `
          <section class="category-section-block" id="sec-${sec.id}">
            <div class="category-section-header">
              <h2>${sec.id === "pecas" && state.busca.trim() === "" ? "Peças de reposição em destaque" : sec.titulo}</h2>
              <div class="category-header-right">
                ${btnCompararHtml}
                <span>${itensParaRenderizar.length} ${itensParaRenderizar.length === 1 ? "opção" : "opções"}</span>
              </div>
            </div>
            <div class="combo-products-row">
              ${itensParaRenderizar.map((item) => gerarCardHTML(item)).join("")}
            </div>
            ${rodapeSecaoHtml}
          </section>
        `;
      })
      .join("");

    const termoBuscado = state.busca.trim();
    const waConsultaUrl = `https://wa.me/5544991351318?text=${encodeURIComponent(
      `Olá Loja SJ 3D! Procurei por "${termoBuscado || "um produto"}" no site e gostaria de saber se vocês têm disponível em Umuarama!`
    )}`;

    const cabecalhoTodosHtml = `
      <nav class="sj-breadcrumb" aria-label="Você está em">
        <button type="button" data-breadcrumb-go="home">Início</button>
        <span aria-hidden="true">›</span>
        <strong aria-current="page">Catálogo completo</strong>
      </nav>
      <div class="sj-catalog-jump-pills" role="navigation" aria-label="Ir direto para categoria">
        <button type="button" class="sj-color-family-btn" data-navegar-cat="impressoras">Impressoras 3D</button>
        <button type="button" class="sj-color-family-btn" data-navegar-cat="filamentos">Filamentos 3D</button>
        <button type="button" class="sj-color-family-btn" data-navegar-cat="pecas">Peças e upgrades</button>
        <button type="button" class="sj-color-family-btn" data-navegar-cat="manutencao">Serviços e manutenção</button>
      </div>
    `;

    container.innerHTML =
      (htmlSecoes ? `${cabecalhoTodosHtml}${htmlSecoes}` : "") ||
      `
        <div class="sj-empty-state">
          <div class="sj-empty-icon" aria-hidden="true">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
          </div>
          <h3>Nenhum produto encontrado${termoBuscado ? ` para "${escaparHtml(termoBuscado)}"` : ""}</h3>
          <p>Tente buscar por outro nome, código de cor (ex: <strong>34</strong>, <strong>Silk</strong>, <strong>A1 Mini</strong>) ou fale com nossa equipe.</p>
          <div class="catalog-empty-actions">
            <button type="button" class="sj-btn-primary" id="btn-empty-reset-search">Limpar filtros</button>
            <a href="${waConsultaUrl}" target="_blank" rel="noopener" class="sj-btn-outline">Consultar no WhatsApp</a>
          </div>
        </div>
      `;

    container.querySelectorAll("[data-breadcrumb-go]").forEach((b) => b.addEventListener("click", () => navegarParaCategoria("home")));
    container.querySelector("#btn-empty-reset-search")?.addEventListener("click", () => {
      state.busca = "";
      state.marcaFilamentoFiltro = "todos";
      const s1 = document.getElementById("global-search-input");
      const s2 = document.getElementById("inline-search-input");
      const c1 = document.getElementById("global-search-clear-btn");
      const c2 = document.getElementById("inline-search-clear-btn");
      if (s1) s1.value = "";
      if (s2) s2.value = "";
      if (c1) c1.style.display = "none";
      if (c2) c2.style.display = "none";
      document.querySelectorAll("[data-filament-brand]").forEach((b) => {
        b.classList.toggle("active", b.dataset.filamentBrand === "todos");
      });
      renderizarCatalogoCompleto();
    });

    vincularEventosDosCards(container);
    vincularEventosHubFilamentos(container, "catalogo");
  }

  // 4. Eventos interativos dos cards
  function vincularEventosDosCards(container) {
    // Troca de cor nos filamentos -> atualiza foto, miniatura do catálogo, preço R$, CÓD. e bolinhas de cor
    container.querySelectorAll("select[data-color-select]").forEach((selectEl) => {
      selectEl.addEventListener("change", (e) => {
        const itemId = e.target.dataset.colorSelect;
        const selectedIndex = e.target.selectedIndex;
        const opt = e.target.options[selectedIndex];
        if (!opt) return;

        const filtro = opt.dataset.filtro || "none";
        const fotoDireta = opt.dataset.fotoDireta === "1";
        const imgCatalogo = opt.dataset.imgCatalogo || "";
        const imgBase = opt.dataset.imgBase || "";
        const preco = opt.dataset.preco || "";
        const cod = opt.dataset.cod || "";

        const imgEl = document.getElementById(`img-${itemId}`);
        if (imgEl) {
          if (fotoDireta && imgCatalogo) {
            imgEl.src = imgCatalogo;
            imgEl.style.filter = "none";
          } else {
            if (imgBase && imgEl.src.indexOf(imgBase) === -1) {
              imgEl.src = imgBase;
            }
            imgEl.style.filter = filtro;
          }
        }

        const thumbEl = document.getElementById(`thumb-${itemId}`);
        if (thumbEl && imgCatalogo) {
          thumbEl.src = imgCatalogo;
        }

        const priceValEl = document.getElementById(`price-val-${itemId}`);
        if (priceValEl && preco) {
          priceValEl.textContent = preco;
        }

        const codBadgeEl = document.getElementById(`cod-badge-${itemId}`);
        if (codBadgeEl && cod) {
          codBadgeEl.textContent = `CÓD. ${cod}`;
        }

        // Atualiza selo de estoque e botão Adicionar ao trocar a cor do filamento
        const estoqueCor = opt.dataset.estoque || "disponivel";
        const stockBadgeEl = document.getElementById(`stock-badge-${itemId}`);
        if (stockBadgeEl) {
          stockBadgeEl.className = `card-stock-badge status-${estoqueCor}`;
          if (estoqueCor === "esgotado") {
            stockBadgeEl.textContent = "Esgotado";
            stockBadgeEl.style.display = "inline-flex";
          } else if (estoqueCor === "poucas_unidades") {
            stockBadgeEl.textContent = "Poucas unidades";
            stockBadgeEl.style.display = "inline-flex";
          } else {
            stockBadgeEl.textContent = "";
            stockBadgeEl.style.display = "none";
          }
        }

        const btnAddCard = document.getElementById(`btn-add-${itemId}`);
        if (btnAddCard) {
          const itemCat = window.SITE_DATA.catalogo.find((i) => i.id === itemId);
          const defaultBtnText = itemCat ? itemCat.textoBotao || "Adicionar ao pedido" : "Adicionar ao pedido";
          if (estoqueCor === "esgotado") {
            btnAddCard.disabled = true;
            btnAddCard.classList.add("btn-out-of-stock");
            btnAddCard.textContent = "Esgotado";
          } else {
            btnAddCard.disabled = false;
            btnAddCard.classList.remove("btn-out-of-stock");
            btnAddCard.textContent = defaultBtnText;
          }
        }

        const swatchesContainer = document.getElementById(`swatches-${itemId}`);
        if (swatchesContainer) {
          swatchesContainer.querySelectorAll(".color-swatch-dot").forEach((dot) => {
            dot.classList.toggle("active", Number(dot.dataset.swatchIndex) === selectedIndex);
          });
        }
      });
    });

    // Troca rápida via chips de variação nas impressoras (sincroniza #sel2-<id>)
    container.querySelectorAll("[data-var-chip]").forEach((chipBtn) => {
      chipBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const itemId = chipBtn.dataset.varChip;
        const val = chipBtn.dataset.varVal;
        const sel2El = document.getElementById(`sel2-${itemId}`);
        if (sel2El && val !== undefined) {
          sel2El.value = val;
        }
        const group = chipBtn.closest(".sj-card-chips-group");
        if (group) {
          group.querySelectorAll("[data-var-chip]").forEach((b) => {
            const active = b === chipBtn;
            b.classList.toggle("active", active);
            b.setAttribute("aria-pressed", active ? "true" : "false");
          });
        }
      });
    });

    // Clique direto nas bolinhas de cor (Swatches UX Pro Max)
    container.querySelectorAll("[data-swatch-card]").forEach((dotBtn) => {
      dotBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const itemId = dotBtn.dataset.swatchCard;
        const idx = Number(dotBtn.dataset.swatchIndex);
        const sel2El = document.getElementById(`sel2-${itemId}`);
        if (sel2El && sel2El.options[idx]) {
          sel2El.selectedIndex = idx;
          sel2El.dispatchEvent(new Event("change"));
        }
      });
    });

    // Quando mudar no seletor 1 (Carretel vs Refil nos Filamentos OU À Vista vs 10x nas Impressoras)
    container.querySelectorAll("select[data-type-select]").forEach((sel1El) => {
      sel1El.addEventListener("change", (e) => {
        const itemId = e.target.dataset.typeSelect;
        const val = e.target.value;
        const cardEl = sel1El.closest(".combo-filament-card");

        // Se for uma Impressora 3D, atualiza o preço em destaque entre À Vista e 10x!
        if (cardEl && cardEl.hasAttribute("data-vista-txt")) {
          const priceValEl = document.getElementById(`price-val-${itemId}`);
          const priceSubEl = document.getElementById(`price-sub-${itemId}`);
          if (val.includes("10x")) {
            if (priceValEl) priceValEl.textContent = cardEl.getAttribute("data-parc-main") || "";
            if (priceSubEl) priceSubEl.textContent = cardEl.getAttribute("data-parc-sub") || "";
          } else {
            if (priceValEl) priceValEl.textContent = cardEl.getAttribute("data-vista-txt") || "";
            if (priceSubEl) priceSubEl.textContent = cardEl.getAttribute("data-vista-sub") || "";
          }
          return;
        }

        const sel2El = document.getElementById(`sel2-${itemId}`);
        if (!sel2El || !sel2El.hasAttribute("data-color-select")) return;

        if (val.includes("Refil")) {
          const idxRefil = Array.from(sel2El.options).findIndex((o) =>
            (o.dataset.nome || "").toLowerCase().includes("refil")
          );
          if (idxRefil >= 0) {
            sel2El.selectedIndex = idxRefil;
            sel2El.dispatchEvent(new Event("change"));
          }
        } else if (val === "1KG" || val.includes("Carretel")) {
          const optAtual = sel2El.options[sel2El.selectedIndex];
          if (optAtual && (optAtual.dataset.nome || "").toLowerCase().includes("refil")) {
            sel2El.selectedIndex = 0;
            sel2El.dispatchEvent(new Event("change"));
          }
        }
      });
    });

    // Alternar marca Bambu Lab <-> MaxPrint direto dentro do card de filamento
    container.querySelectorAll("[data-switch-card]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const itemId = btn.dataset.switchCard;
        const novaMarca = btn.dataset.brand;
        state.marcaNoCardOverride[itemId] = novaMarca;
        renderizarCatalogoCompleto();
      });
    });

    // Botão "Adicionar ao Pedido"
    container.querySelectorAll("[data-add-item]").forEach((btn) => {
      btn.addEventListener("click", () => {
        adicionarItemNaCaixa(btn.dataset.addItem, btn);
      });
    });

    // Troca rápida de diâmetro direto no card da peça (Hotends Bambu Lab 0.2, 0.4, 0.6, 0.8 mm)
    container.querySelectorAll("[data-card-diam-btn]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const itemId = btn.dataset.cardDiamBtn;
        const diamVal = btn.dataset.cardDiamVal;
        const diamImg = btn.dataset.cardDiamImg;

        const imgEl = document.getElementById(`img-${itemId}`);
        if (imgEl && diamImg) {
          imgEl.src = diamImg;
        }

        const sel1 = document.getElementById(`sel1-${itemId}`);
        if (sel1) {
          sel1.value = diamVal;
        }

        const cardEl = btn.closest(".combo-filament-card");
        if (cardEl) {
          cardEl.querySelectorAll("[data-card-diam-btn]").forEach((b) => {
            b.classList.toggle("active", b === btn);
          });
        }
      });
    });

    // Abrir Página Interna do Produto (estilo Anycubic) ao clicar na foto ou título do card
    container.querySelectorAll("[data-open-modal]").forEach((el) => {
      el.addEventListener("click", () => {
        const itemId = el.dataset.openModal;
        const sel1 = document.getElementById(`sel1-${itemId}`);
        const sel2 = document.getElementById(`sel2-${itemId}`);
        abrirPaginaProduto(itemId, {
          corIdxInicial: sel2 ? sel2.selectedIndex : 0,
          opcao1Inicial: sel1 ? sel1.value : null
        });
      });
    });

    // Atalho rápido Admin: Editar Produto direto pelo botão no card
    container.querySelectorAll("[data-admin-edit-prod]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const prodId = btn.dataset.adminEditProd;
        abrirPainelAdminCms("produtos", prodId);
      });
    });

    // Atalho rápido Admin: Editar Banner de Promoção direto pelo banner
    container.querySelectorAll("[data-admin-edit-banner]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        abrirPainelAdminCms("banner");
      });
    });

    // Navegar para categoria direto por botões de seção (ex: Ver Todas as Peças)
    container.querySelectorAll("[data-navegar-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        navegarParaCategoria(btn.dataset.navegarCat);
      });
    });
  }

  // 5. Adiciona qualquer item do catálogo (Filamento, Impressora, Peça ou Manutenção) ao Carrinho / Banco
  async function adicionarItemNaCaixa(itemId, btnEl, customConfig) {
    const item = window.SITE_DATA.catalogo.find((i) => i.id === itemId);
    if (!item) return;

    const marcaEfetiva =
      (customConfig && customConfig.marca) ||
      state.marcaNoCardOverride[item.id] ||
      item.marca;

    const sel1 = document.getElementById(`sel1-${item.id}`);
    const sel2 = document.getElementById(`sel2-${item.id}`);

    // Verifica se o produto ou a cor selecionada está esgotado
    let statusEstoque = item.estoqueStatus || "disponivel";
    if (customConfig && customConfig.corObj && customConfig.corObj.estoqueStatus) {
      statusEstoque = customConfig.corObj.estoqueStatus;
    } else if (item.tipoFilamento && sel2 && sel2.options[sel2.selectedIndex]) {
      statusEstoque = sel2.options[sel2.selectedIndex].dataset.estoque || statusEstoque;
    }
    if (statusEstoque === "esgotado") {
      mostrarToast("🔴 Este produto está esgotado no momento e não pode ser adicionado ao carrinho.", "warning");
      return;
    }

    const qtdAdicionar = Math.max(
      1,
      Math.min(1000, parseInt(customConfig && customConfig.qtd ? customConfig.qtd : 1, 10) || 1)
    );

    // Resolve o ID oficial do item na tabela public.products (produto principal ou cor específica de filamento)
    let dbProductId = item.id;
    if (customConfig && customConfig.corObj) {
      const chavePaleta = obterChavePaletaPorChave(item.usaCoresDinamicas, marcaEfetiva === "Bambu Lab");
      const paleta = window.SITE_DATA[chavePaleta] || [];
      const idxCor = paleta.findIndex((c) => c === customConfig.corObj || (c.cod && c.cod === customConfig.corObj.cod && c.nome === customConfig.corObj.nome));
      dbProductId = resolverIdCorBanco(customConfig.corObj, chavePaleta, idxCor >= 0 ? idxCor : 0);
    } else if (item.tipoFilamento && sel2 && sel2.selectedIndex >= 0) {
      const chavePaleta = obterChavePaletaPorChave(item.usaCoresDinamicas, marcaEfetiva === "Bambu Lab");
      const paleta = window.SITE_DATA[chavePaleta] || [];
      const idxCor = Number(sel2.value);
      const corSelecionada = paleta[idxCor] || paleta[sel2.selectedIndex];
      if (corSelecionada) {
        dbProductId = resolverIdCorBanco(corSelecionada, chavePaleta, idxCor >= 0 ? idxCor : sel2.selectedIndex);
      }
    }

    // Na loja pública: exige usuário autenticado no Supabase para salvar no carrinho (public.cart_items)
    if (!ehPaginaAdminAtual() && window.SJ_SUPABASE?.auth && window.SJ_SUPABASE?.cart) {
      const sessao = await window.SJ_SUPABASE.auth.obterSessao();
      if (!sessao?.user) {
        mostrarToast("🔐 Entre ou crie sua conta para adicionar itens ao seu carrinho!", "info");
        setTimeout(() => redirecionarParaLoginComAcao("cart", dbProductId), 350);
        return;
      }

      const textoOrigBtn = btnEl ? btnEl.textContent : "";
      if (btnEl) {
        btnEl.disabled = true;
        btnEl.textContent = "⏳ Adicionando...";
      }

      const resCart = await window.SJ_SUPABASE.cart.adicionar(dbProductId, qtdAdicionar);

      if (btnEl) {
        btnEl.disabled = false;
        btnEl.textContent = textoOrigBtn;
      }

      if (!resCart?.sucesso) {
        mostrarToast(`⚠️ ${escaparHtml(resCart?.mensagem || "Não foi possível adicionar ao carrinho.")}`, "warning");
        return;
      }

      // Atualiza badge do carrinho no header, barra mobile, mini-cart e steppers inline com o total real do banco
      const listaAtual = await window.SJ_SUPABASE.cart.listarMeu();
      if (listaAtual?.sucesso) {
        const mapa = {};
        let totalUnidades = 0;
        (listaAtual.dados || []).forEach((it) => {
          const q = Number(it.quantity) || 1;
          totalUnidades += q;
          if (it.product_id) mapa[it.product_id] = { quantity: q, itemId: it.id };
        });
        state.supabaseCartMap = mapa;
        sincronizarContadoresCarrinhoUI(totalUnidades);
        atualizarSteppersInlineNoDom();
      }

      if (btnEl) {
        btnEl.textContent = "✓ No Carrinho!";
        btnEl.classList.add("added-feedback");
        setTimeout(() => {
          btnEl.textContent = textoOrigBtn;
          btnEl.classList.remove("added-feedback");
        }, 950);
      }

      const nomeToast = customConfig?.corObj?.nome ? `${item.nome} — ${customConfig.corObj.nome}` : item.nome;
      const avisoEstoque = statusEstoque === "poucas_unidades" ? " <strong>(Últimas unidades!)</strong>" : "";
      mostrarToast(`🛒 <strong>${escaparHtml(nomeToast)}</strong> adicionado ao carrinho!${avisoEstoque}`, "success", {
        acaoTexto: "Ver Carrinho →",
        onClick: () => { window.location.href = "/conta?aba=carrinho"; }
      });
      return;
    }

    const valor1 =
      customConfig && customConfig.detalhe1 !== undefined
        ? customConfig.detalhe1
        : sel1
          ? sel1.value
          : "";

    let valor2 = "";
    let corHex = "#F04E23";
    let precoUnitario = Number(item.precoVistaValor || 0);
    let precoTexto = item.precoVista || "";
    let codItem = "";

    if (customConfig && customConfig.corObj) {
      const c = customConfig.corObj;
      codItem = c.cod || "";
      precoTexto = c.preco || item.precoVista || "";
      precoUnitario = Number(c.valor || 0);
      valor2 = `${c.nome}${codItem ? ` (CÓD. ${codItem})` : ""}`;
      corHex = c.hex || "#F04E23";
    } else if (item.tipoFilamento && sel2) {
      const opt = sel2.options[sel2.selectedIndex];
      codItem = opt?.dataset.cod || "";
      precoTexto = opt?.dataset.preco || item.precoVista || "";
      precoUnitario = Number(opt?.dataset.valor || 0);
      valor2 = `${opt.dataset.nome}${codItem ? ` (CÓD. ${codItem})` : ""}`;
      corHex = opt.dataset.hex || "#F04E23";
    } else if (customConfig && customConfig.detalhe2) {
      valor2 = customConfig.detalhe2;
      corHex = item.categoria === "impressoras" ? "#111111" : "#F04E23";
    } else if (sel2) {
      valor2 = sel2.value;
      corHex = item.categoria === "impressoras" ? "#111111" : "#F04E23";
    }

    // Se for uma Impressora 3D e o cliente escolheu a opção "10x", usa o valor/texto parcelado correspondente
    if (item.categoria === "impressoras" && String(valor1).toLowerCase().includes("10x")) {
      const dadosImp = extrairDadosParcelamentoImpressora(item);
      if (dadosImp.parceladoValorTotal > 0) {
        precoUnitario = dadosImp.parceladoValorTotal;
        precoTexto = dadosImp.parceladoMain;
      }
    }

    let nomeExibicao = item.nome;
    if (item.tipoFilamento && item.permiteTrocarMarcaNoCard) {
      if (item.id.includes("petg")) {
        nomeExibicao = marcaEfetiva === "Bambu Lab" ? "Filamento Bambu Lab RFID" : "PETG Masterprint";
      } else if (item.id.includes("silk")) {
        nomeExibicao = marcaEfetiva === "Bambu Lab" ? "PLA Bambu Lab RFID" : "PLA Silk Masterprint";
      } else {
        nomeExibicao = marcaEfetiva === "Bambu Lab" ? "PLA Bambu Lab RFID" : "PLA Masterprint";
      }
    }

    const chaveUnica = `${item.id}-${marcaEfetiva}-${valor1}-${valor2}`;
    const existente = state.itensCaixa.find((i) => i.chave === chaveUnica);

    if (existente) {
      existente.qtd += qtdAdicionar;
    } else {
      state.itensCaixa.push({
        chave: chaveUnica,
        id: item.id,
        nome: nomeExibicao,
        marca: marcaEfetiva,
        detalhe1: valor1,
        detalhe2: valor2,
        cod: codItem,
        precoUnitario,
        precoTexto,
        corHex,
        isFilamento: Boolean(item.tipoFilamento),
        qtd: qtdAdicionar
      });
    }

    // Feedback rápido no botão clicado
    if (btnEl) {
      const textoOriginal = btnEl.textContent;
      btnEl.textContent = "✓ Adicionado ao Pedido!";
      btnEl.classList.add("added-feedback");
      setTimeout(() => {
        btnEl.textContent = textoOriginal;
        btnEl.classList.remove("added-feedback");
      }, 900);
    }

    state.barraCarrinhoDispensada = false;
    atualizarCaixaLateral();
    atualizarMiniResumoNaPaginaProduto();

    // Notificação discreta com atalho para abrir o carrinho quando desejar
    mostrarToast(`✓ <strong>${nomeExibicao}</strong> adicionado ao carrinho!`, "success", {
      acaoTexto: "Ver Carrinho →",
      onClick: () => abrirGavetaPedido()
    });
  }

  // 6. Atualiza a coluna direita ("Seu Pedido Loja SJ"), a Gaveta Deslizante, o rastreador de cupons e a barra flutuante
  function atualizarCaixaLateral() {
    salvarPedidoNoStorage();

    const pillEl = document.getElementById("added-count-pill");
    const listEl = document.getElementById("box-items-list");
    const totalEl = document.getElementById("side-box-total");
    const trackerEl = document.getElementById("raffle-coupons-tracker");
    const topBagBadge = document.getElementById("cart-count-badge");
    const clearBtn = document.getElementById("btn-clear-box");
    const mobileBar = document.getElementById("mobile-floating-cart");
    const mobileCount = document.getElementById("mobile-cart-count");
    const mobileTotal = document.getElementById("mobile-cart-total");

    // Elementos equivalentes na Gaveta Deslizante (Cart Drawer)
    const drawerPillEl = document.getElementById("drawer-added-count-pill");
    const drawerListEl = document.getElementById("drawer-items-list");
    const drawerTotalEl = document.getElementById("drawer-box-total");
    const drawerTrackerEl = document.getElementById("drawer-raffle-coupons-tracker");
    const drawerClearBtn = document.getElementById("drawer-btn-clear-box");

    const totalItens = calcularTotalItensGeral();
    const totalKgFil = calcularTotalKgFilamentos();
    const valorTotalEstimado = state.itensCaixa.reduce(
      (acc, item) => acc + Number(item.precoUnitario || 0) * item.qtd,
      0
    );
    const temItensSobConsulta = state.itensCaixa.some(
      (item) => Number(item.precoUnitario || 0) === 0
    );
    const resumoCupons = calcularCuponsSorteio();

    if (ehPaginaAdminAtual()) {
      sincronizarContadoresCarrinhoUI(totalItens);
      atualizarSteppersInlineNoDom();
    } else if (topBagBadge && !window.SJ_SUPABASE?.cart) {
      topBagBadge.textContent = String(totalItens);
    }

    if (clearBtn) {
      clearBtn.style.display = totalItens > 0 ? "inline-flex" : "none";
    }
    if (drawerClearBtn) {
      drawerClearBtn.style.display = totalItens > 0 ? "inline-flex" : "none";
    }

    const textoPill = `<span>✓ ${totalItens} ${totalItens === 1 ? "Item selecionado" : "Itens selecionados"}</span>`;
    if (pillEl) pillEl.innerHTML = textoPill;
    if (drawerPillEl) drawerPillEl.innerHTML = textoPill;

    // Cupons do sorteio são definidos diretamente na loja ao fechar o pedido
    [trackerEl, drawerTrackerEl].forEach((el) => {
      if (el) {
        el.style.display = "none";
        el.innerHTML = "";
      }
    });

    let textoTotalCaixa = "";
    if (valorTotalEstimado > 0) {
      textoTotalCaixa = `Total Estimado: ${formatarMoedaBR(valorTotalEstimado)}${totalKgFil > 0 ? ` (${totalKgFil} kg)` : ""
        }${temItensSobConsulta ? " + sob consulta" : ""}`;
    } else if (totalItens > 0 && temItensSobConsulta) {
      textoTotalCaixa = `Total: ${totalItens} ${totalItens === 1 ? "item" : "itens"} (Valor sob consulta)`;
    } else {
      textoTotalCaixa = `Total: R$ 0,00`;
    }

    if (totalEl) totalEl.textContent = textoTotalCaixa;
    if (drawerTotalEl) drawerTotalEl.textContent = textoTotalCaixa;

    if (mobileBar && mobileCount && mobileTotal) {
      const mostrarBarra = !state.emissorAberto && totalItens > 0 && !state.barraCarrinhoDispensada;
      mobileBar.classList.toggle("visible", mostrarBarra);
      mobileBar.style.display = mostrarBarra ? "flex" : "none";

      if (totalItens > 0) {
        mobileCount.textContent = `${totalItens} ${totalItens === 1 ? "item no carrinho" : "itens no carrinho"
          }`;
        mobileTotal.textContent =
          valorTotalEstimado > 0
            ? `Total: ${formatarMoedaBR(valorTotalEstimado)}`
            : temItensSobConsulta
              ? "Valor sob consulta"
              : "Clique para abrir seu pedido";
      } else {
        mobileCount.textContent = "Seu Carrinho (0 itens)";
        mobileTotal.textContent = "Clique para ver seu pedido";
      }
    }

    const isLogado = Boolean(state.clienteLogado);
    const nomeCliente = state.clienteLogado?.nome || "";

    // Atualiza botões e textos de checkout (WhatsApp Direto vs. Fazer Cadastro)
    const btnSubmitLabel = document.getElementById("btn-submit-box-label");
    const drawerSubmitLabel = document.getElementById("drawer-btn-submit-box-label");
    const directHint = document.getElementById("cart-direct-hint");
    const drawerDirectHint = document.getElementById("drawer-cart-direct-hint");
    const dividerEl = document.getElementById("cart-choice-divider");
    const drawerDividerEl = document.getElementById("drawer-cart-choice-divider");
    const signupBtn = document.getElementById("btn-cart-signup");
    const drawerSignupBtn = document.getElementById("drawer-btn-cart-signup");
    const signupHint = document.getElementById("cart-signup-subhint");
    const drawerSignupHint = document.getElementById("drawer-cart-signup-subhint");
    const saveOrderBtn = document.getElementById("btn-save-box-order");
    const drawerSaveOrderBtn = document.getElementById("drawer-btn-save-order");
    const loggedPill = document.getElementById("cart-logged-status-pill");
    const drawerLoggedPill = document.getElementById("drawer-cart-logged-status-pill");

    if (btnSubmitLabel) {
      btnSubmitLabel.textContent = isLogado
        ? "Finalizar Pedido no WhatsApp"
        : "Pedir no WhatsApp (Sem Cadastro)";
    }
    if (drawerSubmitLabel) {
      drawerSubmitLabel.textContent = isLogado
        ? "Finalizar Pedido no WhatsApp"
        : "Pedir no WhatsApp (Sem Cadastro)";
    }

    if (directHint) {
      directHint.textContent = isLogado
        ? `✓ Pedido vinculado à sua conta (${nomeCliente})`
        : "⚡ Rápido e direto • Sem necessidade de criar conta";
    }
    if (drawerDirectHint) {
      drawerDirectHint.textContent = isLogado
        ? `✓ Pedido vinculado à sua conta (${nomeCliente})`
        : "⚡ Rápido e direto • Sem necessidade de criar conta";
    }

    const validacaoCad = isLogado
      ? validarDadosCliente(state.clienteLogado, Boolean(state.precisaNotaFiscalPedido || state.clienteLogado?.precisaNotaFiscal))
      : { valido: false };

    if (dividerEl) dividerEl.style.display = isLogado && validacaoCad.valido ? "none" : "flex";
    if (drawerDividerEl) drawerDividerEl.style.display = isLogado && validacaoCad.valido ? "none" : "flex";

    if (signupBtn) {
      if (!isLogado) {
        signupBtn.style.display = "inline-flex";
        const label = document.getElementById("btn-cart-signup-label");
        if (label) label.textContent = "Enviar com Cadastro Completo";
      } else if (!validacaoCad.valido) {
        signupBtn.style.display = "inline-flex";
        const label = document.getElementById("btn-cart-signup-label");
        if (label) label.textContent = "Completar Dados do Cadastro";
      } else {
        signupBtn.style.display = "none";
      }
    }
    if (drawerSignupBtn) {
      if (!isLogado) {
        drawerSignupBtn.style.display = "inline-flex";
        const label = document.getElementById("drawer-btn-cart-signup-label");
        if (label) label.textContent = "Enviar com Cadastro Completo";
      } else if (!validacaoCad.valido) {
        drawerSignupBtn.style.display = "inline-flex";
        const label = document.getElementById("drawer-btn-cart-signup-label");
        if (label) label.textContent = "Completar Dados do Cadastro";
      } else {
        drawerSignupBtn.style.display = "none";
      }
    }

    if (signupHint) {
      signupHint.style.display = isLogado && validacaoCad.valido ? "none" : "block";
      if (!isLogado) {
        signupHint.textContent = "🎁 Preencha seus dados cadastrais completos (CPF/CNPJ, Endereço e Nota Fiscal)";
      } else if (!validacaoCad.valido) {
        signupHint.textContent = "📝 Preencha CPF/CNPJ e endereço completo para aprovação do cadastro fiscal.";
      }
    }
    if (drawerSignupHint) {
      drawerSignupHint.style.display = isLogado && validacaoCad.valido ? "none" : "block";
      if (!isLogado) {
        drawerSignupHint.textContent = "🎁 Preencha seus dados cadastrais completos (CPF/CNPJ, Endereço e Nota Fiscal)";
      } else if (!validacaoCad.valido) {
        drawerSignupHint.textContent = "📝 Preencha CPF/CNPJ e endereço completo para aprovação do cadastro fiscal.";
      }
    }

    if (saveOrderBtn) saveOrderBtn.style.display = isLogado ? "inline-flex" : "none";
    if (drawerSaveOrderBtn) drawerSaveOrderBtn.style.display = isLogado ? "inline-flex" : "none";

    if (loggedPill) {
      loggedPill.style.display = isLogado ? "flex" : "none";
      if (isLogado) loggedPill.innerHTML = `<span>👤 Conectado: <strong>${escaparHtml(nomeCliente)}</strong></span>`;
    }
    if (drawerLoggedPill) {
      drawerLoggedPill.style.display = isLogado ? "flex" : "none";
      if (isLogado) drawerLoggedPill.innerHTML = `<span>👤 Conectado: <strong>${escaparHtml(nomeCliente)}</strong></span>`;
    }

    const htmlVazio = `
      <div style="font-size:0.8rem; color:var(--text-muted); padding:24px 0; text-align:center;">
        Selecione seus filamentos Bambu Lab ou Masterprint, impressoras ou peças e clique em <strong>Adicionar ao Pedido</strong>.
      </div>
    `;

    const itensEsgotadosAtual = state.itensCaixa.filter((it) => obterStatusEstoqueAtualItemCaixa(it) === "esgotado");
    const avisoOosHtml = itensEsgotadosAtual.length > 0
      ? `<div class="sj-cart-oos-banner" role="alert">⚠️ ${itensEsgotadosAtual.length === 1 ? "1 item do seu carrinho ficou esgotado" : `${itensEsgotadosAtual.length} itens do seu carrinho ficaram esgotados`}. Remova-o para concluir o orçamento.</div>`
      : "";

    const htmlItens =
      state.itensCaixa.length === 0
        ? htmlVazio
        : avisoOosHtml + state.itensCaixa
          .map((item, idx) => {
            const stLive = obterStatusEstoqueAtualItemCaixa(item);
            const isOos = stLive === "esgotado";
            return `
        <div class="box-item-row ${isOos ? "is-oos-row" : ""}">
          <div class="box-item-left">
            <span class="box-color-dot" style="background:${item.corHex};"></span>
            <div>
              <strong style="display:block;">${escaparHtml(item.nome)}</strong>
              <span style="color:var(--text-muted); display:block;">${escaparHtml(item.detalhe2)}</span>
              ${renderizarSeloEstoqueHtml(stLive, true)}
              ${item.precoUnitario > 0
                ? `<span style="color:var(--sj-orange); font-weight:700; font-size:0.75rem; display:block;">${formatarMoedaBR(
                  item.precoUnitario * item.qtd
                )} (${item.qtd}x ${escaparHtml(item.precoTexto)})</span>`
                : `<span class="cart-consult-badge">Sob consulta • ${escaparHtml(item.detalhe1)}</span>`
              }
            </div>
          </div>
          <div class="box-item-controls">
            <button type="button" class="box-qty-btn" data-dec="${idx}" aria-label="Diminuir quantidade">-</button>
            <strong>${item.qtd}</strong>
            <button type="button" class="box-qty-btn" data-inc="${idx}" ${isOos ? "disabled title=\"Produto esgotado\"" : ""} aria-label="Aumentar quantidade">+</button>
          </div>
        </div>
      `;
          })
          .join("");

    [listEl, drawerListEl].forEach((container) => {
      if (!container) return;
      container.innerHTML = htmlItens;

      container.querySelectorAll("[data-dec]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const i = Number(btn.dataset.dec);
          if (!state.itensCaixa[i]) return;
          state.itensCaixa[i].qtd -= 1;
          if (state.itensCaixa[i].qtd <= 0) state.itensCaixa.splice(i, 1);
          atualizarCaixaLateral();
          atualizarMiniResumoNaPaginaProduto();
        });
      });

      container.querySelectorAll("[data-inc]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const i = Number(btn.dataset.inc);
          if (!state.itensCaixa[i]) return;
          state.itensCaixa[i].qtd += 1;
          atualizarCaixaLateral();
          atualizarMiniResumoNaPaginaProduto();
        });
      });
    });
  }

  // =====================================================================
  // HOME EM CAMADAS (vitrines de filamento intercaladas com Impressoras e Peças)
  // Cópia fiel de _referencias/home-camadas/previa/home.js — configuração em SITE_DATA.homeVitrines
  // =====================================================================
  const HC_PIX_DESCONTO = 0.05;
  const HC_LOGOS = {
    bambu: "assets/img/marcas/bambulab-logo.svg",
    masterprint: "assets/img/marcas/masterprint-logo.png"
  };
  const HC_FAIXAS = { pix: `⚡ ${HC_PIX_DESCONTO * 100}% OFF no PIX`, novo: "Lançamento", natal: "🎄 Natal", sem: "" };

  function hcMoeda(v) {
    return Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  }

  function gerarFaixaConfiancaCamadasHtml() {
    const ic = (d) => `<span class="hc-confia-icone" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg></span>`;
    const itens = [
      [ic('<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>'), "Revenda autorizada", "Bambu Lab e Masterprint"],
      [ic('<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>'), "Pronta entrega", "Retire em Umuarama - PR"],
      [ic('<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>'), "Até 10x no cartão", `ou ${HC_PIX_DESCONTO * 100}% OFF no PIX`],
      [ic('<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z"/>'), "Assistência técnica", "Própria, com peças originais"]
    ];
    return `<section class="hc-confianca" aria-label="Por que comprar na Loja SJ"><div class="hc-wrap hc-confianca-grade">${itens
      .map(([i, t, sub]) => `<div class="hc-confia">${i}<div><b>${t}</b><span>${sub}</span></div></div>`)
      .join("")}</div></section>`;
  }

  function gerarCamadasHomeHtml(blocosExistentes) {
    const esc = escaparHtml;
    const vitrines = Array.isArray(window.SITE_DATA?.homeVitrines) ? window.SITE_DATA.homeVitrines : [];
    const todas = coletarItensFilamentosPorCor();
    const porCod = new Map(todas.map((c) => [String(c.cod), c]));
    const cor = (cod) => porCod.get(String(cod));
    const disponivel = (c) => c && c.estoqueStatus !== "esgotado";
    const titulo = (c) =>
      c.marca === "bambu" ? `PLA Bambu Lab ${c.nome} 1 kg — ${String(c.apresentacao).replace(" RFID", "")}` : `${c.linha} Masterprint ${c.nome} 1 kg`;

    function card(c, faixa) {
      const pix = c.valor * (1 - HC_PIX_DESCONTO);
      const t = titulo(c);
      const linha = c.marca === "bambu" ? String(c.apresentacao).replace(" RFID", "") : c.linha;
      return `
      <article class="vcard" style="--cor:${esc(c.hex)}">
        <div class="vcard-faixa ${esc(faixa)}">${esc(HC_FAIXAS[faixa] ?? "")}</div>
        <a class="vcard-arte" href="/?produto=${encodeURIComponent(c.produtoId)}" data-hc-abrir="${esc(c.produtoId)}" data-hc-cor="${c.indice}" aria-label="${esc(t)}">
          <img class="vcard-marca ${esc(c.marca)}" src="${HC_LOGOS[c.marca] || ""}" alt="${esc(c.marcaNome)}">
          <span class="vcard-linha">${esc(linha)}</span>
          <img class="foto" src="${esc(c.img)}" alt="" loading="lazy" width="400" height="400">
        </a>
        <div class="vcard-info">
          <span class="vcard-cor"><i></i>${esc(c.nome)}</span>
          <h3 class="vcard-nome"><a href="/?produto=${encodeURIComponent(c.produtoId)}" data-hc-abrir="${esc(c.produtoId)}" data-hc-cor="${c.indice}">${esc(t)}</a></h3>
          <div class="vcard-pix">${hcMoeda(pix)}<small>no PIX</small></div>
          <div class="vcard-cartao"><b>${hcMoeda(c.valor)}</b> em até 10x no cartão</div>
          <button type="button" class="vcard-comprar" data-hc-abrir="${esc(c.produtoId)}" data-hc-cor="${c.indice}">Comprar</button>
        </div>
      </article>`;
    }

    const carrossel = (cods, faixa) => `
    <div class="hc-carrossel">
      <button type="button" class="hc-seta ant" aria-label="Anterior"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M15 18l-6-6 6-6"/></svg></button>
      <div class="hc-trilho" tabindex="0">${(cods || []).map(cor).filter(disponivel).map((c) => card(c, faixa)).join("")}</div>
      <button type="button" class="hc-seta prox" aria-label="Próximo"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M9 6l6 6-6 6"/></svg></button>
      <div class="hc-pontos" role="tablist" aria-label="Páginas"></div>
    </div>`;

    const topo = (v) => `
    <div class="hc-camada-topo ${v.centro ? "centro" : ""}">
      <div><h2 id="hc-${esc(v.id)}">${esc(v.titulo)}</h2>${v.sub ? `<p class="hc-camada-sub">${esc(v.sub)}</p>` : ""}</div>
      ${v.link ? `<a class="hc-ver-tudo" href="${esc(v.link.href)}" data-hc-href="${esc(v.link.href)}">${esc(v.link.texto)}</a>` : ""}
    </div>`;

    const casaFiltro = (c, f) => Object.keys(f || {}).every((k) => c[k] === f[k]);

    const RENDER = {
      carrossel: (v) => topo(v) + carrossel(v.itens, v.faixa),
      "banner-carrossel": (v) => {
        const b = v.banner || {};
        const tit = Array.isArray(b.titulo) ? b.titulo : ["", ""];
        return `
        <div class="hc-banner-carrossel">
          <a class="hc-kit-banner" href="${esc(b.href || "/?categoria=filamentos")}" data-hc-href="${esc(b.href || "/?categoria=filamentos")}" aria-label="${esc(b.cta)}">
            <div><small>${esc(b.chamada)}</small><strong>${esc(tit[0])}<br><em>${esc(tit[1])}</em></strong><p>${esc(b.texto)}</p></div>
            <div class="hc-kit-fotos">${(b.fotos || []).map(cor).filter(Boolean).map((c) => `<img src="${esc(c.img)}" alt="" loading="lazy">`).join("")}</div>
            <span class="hc-kit-cta">${esc(b.cta)} →</span>
          </a>
          ${carrossel(v.itens, v.faixa)}
        </div>`;
      },
      linhas: (v) => topo(v) + `<div class="hc-linhas">${(v.linhas || []).map((l) => {
        const lista = todas.filter((c) => casaFiltro(c, l.filtro));
        if (!lista.length) return "";
        const min = Math.min(...lista.map((c) => c.valor));
        const f = cor(l.foto) || lista[0];
        const href = `/?categoria=filamentos&linha=${encodeURIComponent(l.linhaCat || "")}`;
        return `<a class="hc-linha" href="${esc(href)}" data-hc-linha="${esc(l.linhaCat || "")}" style="--cor:${esc(f.hex)}">
        <img class="marca" src="${HC_LOGOS[l.marca] || ""}" alt="${l.marca === "bambu" ? "Bambu Lab" : "Masterprint"}">
        <img class="foto" src="${esc(f.img)}" alt="" loading="lazy">
        <b>${esc(l.nome)}</b><span>${lista.length} cores · ${esc(l.desc)}</span><em>a partir de ${hcMoeda(min * (1 - HC_PIX_DESCONTO))} no PIX</em>
      </a>`;
      }).join("")}</div>`,
      mosaico: (v) => topo(v) + `
      <div class="hc-mosaico">
        <div class="hc-bloco grande"><span class="num">+${Math.floor(todas.length / 10) * 10}</span><div class="hc-leque">${(v.leque || []).map(cor).filter(Boolean).map((c) => `<img src="${esc(c.img)}" alt="" loading="lazy">`).join("")}</div><b>cores de filamento</b><span>PLA, PLA Silk, PETG, TPU e ABS — Bambu Lab e Masterprint</span></div>
        <div class="hc-bloco escuro"><b>Revenda autorizada</b><span>Bambu Lab e Masterprint, com nota fiscal</span></div>
        <div class="hc-bloco claro"><b>Pronta entrega</b><span>Retire na loja em Umuarama - PR</span></div>
        <div class="hc-bloco claro"><b>Chip RFID</b><span>PLA Bambu Lab lido automaticamente no AMS</span></div>
        <div class="hc-bloco escuro"><b>Assistência técnica</b><span>Própria, com peças originais</span></div>
      </div>`
    };

    const usados = new Set();
    const html = vitrines
      .filter((v) => v && v.ativo !== false)
      .map((v) => {
        if (v.tipo === "existente") {
          usados.add(v.bloco);
          return (blocosExistentes && blocosExistentes[v.bloco]) || "";
        }
        if (!RENDER[v.tipo]) return "";
        const tituloH2 = v.tipo === "banner-carrossel" ? `<h2 id="hc-${esc(v.id)}" class="sr-only-hc">${esc((v.banner?.titulo || []).join(" "))}</h2>` : "";
        return `
    <section class="hc-camada ${v.fundo === "tinta" ? "tinta" : ""}" aria-labelledby="hc-${esc(v.id)}">
      <div class="hc-wrap">${tituloH2}${RENDER[v.tipo](v)}</div>
    </section>`;
      })
      .join("");
    // Segurança: se a configuração não posicionar Impressoras/Peças, elas entram no fim (nunca somem da home)
    const sobra = ["impressoras", "pecas"].filter((k) => !usados.has(k) && blocosExistentes?.[k]).map((k) => blocosExistentes[k]).join("");
    return html + sobra;
  }

  function ligarCamadasHome(raiz) {
    if (!raiz) return;
    raiz.querySelectorAll(".hc-carrossel").forEach((car) => {
      const trilho = car.querySelector(".hc-trilho");
      const ant = car.querySelector(".ant");
      const prox = car.querySelector(".prox");
      const pontos = car.querySelector(".hc-pontos");
      if (!trilho || !ant || !prox || !pontos) return;
      const paginas = () => Math.max(1, Math.ceil((trilho.scrollWidth - 4) / Math.max(1, trilho.clientWidth)));
      const atual = () => Math.round(trilho.scrollLeft / Math.max(1, trilho.clientWidth));
      const ir = (p) => trilho.scrollTo({ left: p * trilho.clientWidth });
      function atualizar() {
        const fim = trilho.scrollLeft + trilho.clientWidth >= trilho.scrollWidth - 4;
        ant.disabled = trilho.scrollLeft <= 4;
        prox.disabled = fim;
        const p = fim ? paginas() - 1 : atual();
        [...pontos.children].forEach((b, i) => b.setAttribute("aria-current", i === p ? "true" : "false"));
      }
      function montarPontos() {
        const n = paginas();
        pontos.innerHTML = n > 1 ? Array.from({ length: n }, (_, i) => `<button type="button" role="tab" aria-label="Página ${i + 1}"></button>`).join("") : "";
        [...pontos.children].forEach((b, i) => (b.onclick = () => ir(i)));
        atualizar();
      }
      ant.onclick = () => trilho.scrollBy({ left: -trilho.clientWidth });
      prox.onclick = () => trilho.scrollBy({ left: trilho.clientWidth });
      trilho.addEventListener("scroll", () => requestAnimationFrame(atualizar), { passive: true });
      if (typeof ResizeObserver === "function") new ResizeObserver(montarPontos).observe(trilho);
      else montarPontos();
    });

    raiz.querySelectorAll("[data-hc-abrir]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        const prodId = el.dataset.hcAbrir;
        if (prodId) abrirPaginaProduto(prodId, { corIdxInicial: Number(el.dataset.hcCor || 0) }, true);
      });
    });

    const abrirLinhaFilamentos = (linha) => {
      filCatEstado.atalho = linha && FILAMENTO_ATALHOS_CAT.some((a) => a.id === linha) ? linha : "todos";
      ["marca", "linha", "apres", "familia"].forEach((k) => filCatEstado[k].clear());
      filCatEstado.min = null;
      filCatEstado.max = null;
      navegarParaCategoria("filamentos");
      sincronizarUrlCategoriaFilamentos(false);
    };
    raiz.querySelectorAll("[data-hc-linha]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        abrirLinhaFilamentos(el.dataset.hcLinha);
      });
    });
    raiz.querySelectorAll("[data-hc-href]").forEach((el) => {
      el.addEventListener("click", (e) => {
        const href = el.dataset.hcHref || "";
        if (!href.startsWith("/?categoria=filamentos")) return;
        e.preventDefault();
        const linha = new URLSearchParams(href.split("?")[1] || "").get("linha") || "todos";
        abrirLinhaFilamentos(linha);
      });
    });
  }

  // 7. CAPA DO SITE / HOME (ESTRUTURA ESTILO ANYCUBIC OFFICIAL NA PALETA LOJA SJ)
  function renderizarCapaHome() {
    const homeEl = document.getElementById("home-landing-view");
    if (!homeEl) return;

    // Filtra banners por dataInicio / dataFim (AAAA-MM-DD) para campanhas saírem do ar sozinhas
    const hojeIso = (() => {
      const agora = new Date();
      const y = agora.getFullYear();
      const m = String(agora.getMonth() + 1).padStart(2, "0");
      const d = String(agora.getDate()).padStart(2, "0");
      return `${y}-${m}-${d}`;
    })();
    const bannersHero = (window.SITE_DATA.bannersBlackSJ || []).filter((b) => {
      if (!b) return false;
      if (b.dataInicio && String(b.dataInicio).trim() && hojeIso < String(b.dataInicio).trim()) return false;
      if (b.dataFim && String(b.dataFim).trim() && hojeIso > String(b.dataFim).trim()) return false;
      return true;
    });
    const cfgBanner = obterConfigBannerPromocao();
    const vipSlideAtivo = cfgBanner.vipBannerAtivo !== false;
    const totalSlidesHero = bannersHero.length + (vipSlideAtivo ? 1 : 0);
    if (state.heroSlideAtivo >= totalSlidesHero) {
      state.heroSlideAtivo = 0;
    }

    // Filamentos mais bonitos e diferenciados do catálogo (preço dinâmico do catálogo ativo)
    function resolverPrecoFilamentoPorCod(codBusca, fallbackPreco) {
      const alvo = String(codBusca || "").trim();
      const paletas = [
        window.SITE_DATA.coresBambuLab,
        window.SITE_DATA.coresMaxPrint,
        window.SITE_DATA.coresPlaSilk,
        window.SITE_DATA.coresPetg,
        window.SITE_DATA.coresTpu,
        window.SITE_DATA.coresAbsEspeciais
      ];
      for (const pal of paletas) {
        const cor = (pal || []).find((c) => String(c.cod || "").trim() === alvo);
        if (cor) {
          if (cor.preco) return cor.preco;
          if (Number(cor.valor || 0) > 0) return formatarMoedaBR(cor.valor);
        }
      }
      return fallbackPreco;
    }

    const filamentosDestaqueVisual = [
      {
        itemId: "fil-silk-maxprint",
        corIdx: 15,
        nome: "PLA Silk Preto/Laranja Dual",
        efeito: "Bicolor Metálico",
        cod: "75",
        preco: resolverPrecoFilamentoPorCod("75", "R$ 104,90"),
        img: "assets/produtos/filamentos/img_170.jpg"
      },
      {
        itemId: "fil-silk-maxprint",
        corIdx: 19,
        nome: "PLA Silk Rainbow Happy",
        efeito: "Multicor Sedoso",
        cod: "150",
        preco: resolverPrecoFilamentoPorCod("150", "R$ 104,90"),
        img: "assets/produtos/filamentos/img_203.jpg"
      },
      {
        itemId: "fil-silk-maxprint",
        corIdx: 18,
        nome: "PLA Silk Azul/Preto/Roxo Tri",
        efeito: "Tricolor Metálico",
        cod: "142",
        preco: resolverPrecoFilamentoPorCod("142", "R$ 104,90"),
        img: "assets/produtos/filamentos/img_201.jpg"
      },
      {
        itemId: "fil-pla-maxprint",
        corIdx: 33,
        nome: "PLA Rainbow Florescente",
        efeito: "Gradiente Vibrante",
        cod: "83",
        preco: resolverPrecoFilamentoPorCod("83", "R$ 104,90"),
        img: "assets/produtos/filamentos/img_109.jpg"
      },
      {
        itemId: "fil-pla-maxprint",
        corIdx: 30,
        nome: "PLA Mármore Especial",
        efeito: "Textura Pedra Esculpida",
        cod: "124",
        preco: resolverPrecoFilamentoPorCod("124", "R$ 84,90"),
        img: "assets/produtos/filamentos/img_143.jpg"
      },
      {
        itemId: "fil-pla-maxprint",
        corIdx: 28,
        nome: "PLA Marrom Madeira",
        efeito: "Acabamento Amadeirado",
        cod: "63",
        preco: resolverPrecoFilamentoPorCod("63", "R$ 94,90"),
        img: "assets/produtos/filamentos/img_87.jpg"
      },
      {
        itemId: "fil-pla-maxprint",
        corIdx: 35,
        nome: "Dreamy Crystal Preto/Vermelho",
        efeito: "Cristal Bicolor",
        cod: "156",
        preco: resolverPrecoFilamentoPorCod("156", "R$ 104,90"),
        img: "assets/produtos/filamentos/img_151.jpg"
      },
      {
        itemId: "fil-pla-bambulab",
        corIdx: 0,
        nome: "PLA Bambu Lab Laranja RFID",
        efeito: "Com Chip RFID p/ AMS",
        cod: "137",
        preco: resolverPrecoFilamentoPorCod("137", "R$ 104,90"),
        img: "assets/produtos/filamentos/img_237.jpg"
      }
    ];

    const todasImpressoras = window.SITE_DATA.catalogo.filter(
      (i) => i.categoria === "impressoras"
    );
    const todosFilamentos = window.SITE_DATA.catalogo.filter(
      (i) => i.categoria === "filamentos"
    );
    const todasPecas = window.SITE_DATA.catalogo.filter(
      (i) => i.categoria === "pecas"
    );

    // Destaques de Peças na Capa (4 cartões limpos — 4 col desktop / 2 tablet / 1-2 mobile)
    const idsPecasDestaque = [
      "peca-kit-hotend-bambu-a1",
      "peca-extrusora-original-a1",
      "peca-placa-peo-pei-257",
      "peca-hub-ams-lite-5way"
    ];
    const pecasDestaqueHome = idsPecasDestaque
      .map((id) => todasPecas.find((p) => p.id === id))
      .filter(Boolean);
    const pecasParaExibirHome =
      pecasDestaqueHome.length > 0 ? pecasDestaqueHome : todasPecas.slice(0, 4);

    // Preço inicial 100% dinâmico do catálogo (ignora esgotados e nunca usa preço fixo de fallback)
    function obterMenorPrecoFilamentoDisponivel(grupo) {
      const d = window.SITE_DATA || {};
      const ehDisponivel = (c) => {
        if (!c) return false;
        const st = String(c.stock_status || c.status || "disponivel").toLowerCase();
        return st !== "esgotado" && !c.esgotado && Number(c.valor || 0) > 0;
      };
      const ehRefil = (c) => {
        const txt = `${c.nome || ""} ${c.tipo || ""}`.toLowerCase();
        return txt.includes("refil");
      };

      let lista = [];
      if (grupo === "masterprint") {
        lista = [
          ...(d.coresMaxPrint || []),
          ...(d.coresPlaSilk || []),
          ...(d.coresPetg || []),
          ...(d.coresTpu || []),
          ...(d.coresAbsEspeciais || [])
        ];
      } else if (grupo === "pla") {
        lista = [...(d.coresMaxPrint || [])];
      } else if (grupo === "petg") {
        lista = [...(d.coresPetg || [])];
      } else if (grupo === "bambu") {
        lista = [...(d.coresBambuLab || [])];
      } else if (grupo === "bambu_carretel") {
        lista = (d.coresBambuLab || []).filter((c) => !ehRefil(c));
      } else if (grupo === "bambu_refil") {
        lista = (d.coresBambuLab || []).filter((c) => ehRefil(c));
      }

      let minVal = Infinity;
      lista.forEach((c) => {
        if (!ehDisponivel(c)) return;
        const v = Number(c.valor || 0);
        if (v > 0 && v < minVal) minVal = v;
      });

      if (minVal < Infinity) return formatarMoedaBR(minVal);
      return "";
    }

    // Expõe o helper para a barra de avisos do topo e atualizações em tempo real
    window._sjObterMenorPrecoFilamento = obterMenorPrecoFilamentoDisponivel;
    if (typeof window._sjAtualizarAvisosTopo === "function") {
      window._sjAtualizarAvisosTopo();
    }

    const menorPrecoMaster = obterMenorPrecoFilamentoDisponivel("masterprint");
    const menorPrecoBambu = obterMenorPrecoFilamentoDisponivel("bambu");

    // Seções atuais da home (conteúdo sem mudança) — a posição delas vem de SITE_DATA.homeVitrines
    const blocoImpressorasHomeHtml = `
      <!-- 3. IMPRESSORAS 3D (HIERARQUIA LIMPA, CHIPS E FILTROS) -->
      <section class="home-section-block" aria-labelledby="home-heading-impressoras">
        <div class="home-section-head sj-section-head">
          <div class="sj-section-title-group">
            <h2 id="home-heading-impressoras">Impressoras 3D</h2>
            <p class="sj-section-subtitle">Bambu Lab e Snapmaker com nota fiscal, garantia e suporte técnico.</p>
          </div>
          <button type="button" class="sj-section-link-btn" data-open-printer-compare="1">Comparar modelos →</button>
        </div>

        <div class="home-tabs-row sj-printer-tabs" id="home-printer-tabs" role="tablist" aria-label="Filtrar impressoras por perfil">
          <button type="button" class="home-tab-btn active" role="tab" aria-selected="true" data-printer-tab="todas">Todas</button>
          <button type="button" class="home-tab-btn" role="tab" aria-selected="false" data-printer-tab="COMECE A CRIAR">Iniciantes</button>
          <button type="button" class="home-tab-btn" role="tab" aria-selected="false" data-printer-tab="EVOLUA SUA PRODUÇÃO">Produção</button>
          <button type="button" class="home-tab-btn" role="tab" aria-selected="false" data-printer-tab="ALTA PERFORMANCE">Alta performance</button>
        </div>

        <div class="combo-products-row" id="home-printers-grid">
          ${todasImpressoras.map((imp) => gerarCardHTML(imp)).join("")}
        </div>
      </section>

      <!-- BANNER DO SORTEIO BAMBU LAB A1 MINI (PRESERVADO COM RESPIRO GENEROSO) -->
      <div class="sj-home-raffle-wrap">
        ${gerarBannerPromocionalSecaoHtml()}
      </div>
    `;

    const blocoPecasHomeHtml = `
      <!-- 5. PEÇAS EM DESTAQUE (3 A 4 CARTÕES LIMPOS + LINK DISCRETO) -->
      <section class="home-section-block" id="home-pecas-showcase" aria-labelledby="home-heading-pecas">
        <div class="home-section-head sj-section-head">
          <div class="sj-section-title-group">
            <h2 id="home-heading-pecas">Peças em destaque</h2>
            <p class="sj-section-subtitle">Componentes originais para reposição rápida e manutenção.</p>
          </div>
          <a href="/?categoria=pecas" class="sj-section-link-btn" data-home-go-cat="pecas">Ver tudo →</a>
        </div>

        <div class="combo-products-row sj-home-pecas-grid-4" id="home-pecas-grid">
          ${pecasParaExibirHome.map((peca) => gerarCardHTML(peca)).join("")}
        </div>

        <!-- NÍVEL 2: 2 CARTÕES MENORES DE ATALHO (PEÇAS & MANUTENÇÃO) -->
        <div class="sj-home-shortcuts-row" aria-label="Atalhos de peças e serviços">
          <a href="/?categoria=pecas" class="sj-home-shortcut-card" data-home-go-cat="pecas">
            <span class="sj-shortcut-icon" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2"></rect><rect x="9" y="9" width="6" height="6"></rect><line x1="9" y1="1" x2="9" y2="4"></line><line x1="15" y1="1" x2="15" y2="4"></line><line x1="9" y1="20" x2="9" y2="23"></line><line x1="15" y1="20" x2="15" y2="23"></line></svg>
            </span>
            <span class="sj-shortcut-text">
              <strong>Peças e upgrades</strong>
              <span>Hotends, extrusoras, placas PEI e acessórios originais.</span>
            </span>
            <span class="sj-shortcut-arrow" aria-hidden="true">→</span>
          </a>

          <a href="/?categoria=manutencao" class="sj-home-shortcut-card" data-home-go-cat="manutencao">
            <span class="sj-shortcut-icon" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"></path></svg>
            </span>
            <span class="sj-shortcut-text">
              <strong>Manutenção e revisão</strong>
              <span>Revisão preventiva, desentupimento e calibração técnica.</span>
            </span>
            <span class="sj-shortcut-arrow" aria-hidden="true">→</span>
          </a>
        </div>

        <div class="sj-home-section-footer-link">
          <a href="/?categoria=pecas" class="sj-btn-ghost-subtle" data-home-go-cat="pecas">
            Ver todas as peças (${todasPecas.length}) →
          </a>
        </div>
      </section>
    `;

    const htmlConfiancaCamadas = gerarFaixaConfiancaCamadasHtml();
    const htmlCamadasHome = gerarCamadasHomeHtml({ impressoras: blocoImpressorasHomeHtml, pecas: blocoPecasHomeHtml });

    homeEl.innerHTML = `
      <!-- 1. HERO CAROUSEL DE DESTAQUES (BANNERS OFICIAIS LOJA SJ 3D — RESPONSIVOS V2) -->
      <div class="hero-slider-container" id="hero-slider-container" role="region" aria-label="Carrossel de Ofertas Loja SJ 3D">
        <button type="button" class="admin-quick-edit-btn admin-banner-edit-btn" data-admin-edit-banner="1" title="Editar Banner de Promoções da Capa">
          ✏️ Editar Banner de Promoção
        </button>
        <div class="hero-slides-track" id="hero-slides-track">
          ${bannersHero
        .map(
          (b, idx) => `
              <div class="hero-slide-item graphic-banner-slide ${b.somenteHorizontal ? "sj-hero-wide-banner-slide" : ""} ${idx === state.heroSlideAtivo ? "active" : ""}" data-slide-idx="${idx}">
                <button type="button" class="hero-graphic-link" data-home-open-item="${escaparHtml(b.itemId)}" data-is-sorteio="${b.isSorteio ? "true" : "false"}" aria-label="${escaparHtml(b.titulo)}">
                  <picture class="hero-graphic-picture">
                    ${b.mobileWebp ? `<source media="(max-width: 768px)" srcset="${escaparHtml(b.mobileWebp)}" type="image/webp" />` : ""}
                    ${b.mobilePng ? `<source media="(max-width: 768px)" srcset="${escaparHtml(b.mobilePng)}" />` : ""}
                    ${b.desktopWebp ? `<source srcset="${escaparHtml(b.desktopWebp)} 1920w" sizes="100vw" type="image/webp" />` : ""}
                    <img
                      src="${escaparHtml(b.desktopPng)}"
                      alt="${escaparHtml(b.titulo)}"
                      width="1920"
                      height="640"
                      class="hero-graphic-img"
                      ${idx === 0 ? 'fetchpriority="high" loading="eager"' : 'fetchpriority="low" loading="lazy" decoding="async"'}
                    />
                  </picture>
                  ${b.isSorteio ? `
                    <div class="hero-sorteio-desktop-overlay" aria-hidden="true">
                      <div class="hero-badges-row">
                        <span class="raffle-pill-orange">🎁 GRANDE SORTEIO OFICIAL</span>
                        <span class="raffle-pill-date">📅 20 DE DEZEMBRO</span>
                      </div>
                      <div class="raffle-hero-heading-block">
                        <span class="raffle-kicker-line">Revendedor Autorizado Bambu Lab</span>
                        <h2 class="raffle-big-model">SORTEIO <em>A1 MINI</em></h2>
                        <span class="raffle-sub-prize">+ KIT COM 4 KG DE FILAMENTOS INCLUSO</span>
                      </div>
                      <div class="hero-sorteio-rules-strip">
                        <span class="hero-sorteio-rule-tag">🧵 1 Filamento = <strong>1 Cupom</strong></span>
                        <span class="hero-sorteio-rule-tag">🖨️ 1 Impressora = <strong>10 Cupons</strong></span>
                        <span class="hero-sorteio-rule-tag">🏪 Cupons na Loja Física</span>
                      </div>
                      <span class="hero-sorteio-cta-pill">Garantir Cupons no WhatsApp ›</span>
                    </div>
                  ` : ""}
                </button>
              </div>
            `
        )
        .join("")}
          ${vipSlideAtivo ? (() => {
        const vipUrl = window.SJ_SITE_CHROME?.obterLinkComunidadeVip?.() || window.SITE_DATA?.loja?.comunidadeVipUrl || "https://chat.whatsapp.com/B5XUuxuVaY59cUdVUvd5ea";
        const vipIdx = bannersHero.length;
        const vipDeskImg = cfgBanner.vipBannerDesktopImg || "assets/banners/desktop/comunidade-vip.png";
        const vipDeskWebp = cfgBanner.vipBannerDesktopWebp !== undefined
          ? cfgBanner.vipBannerDesktopWebp
          : (vipDeskImg === "assets/banners/desktop/comunidade-vip.png" ? "assets/banners/desktop/comunidade-vip.webp" : "");
        const vipMobImg = cfgBanner.vipBannerMobileImg || "assets/banners/mobile/comunidade-vip.png";
        const vipMobWebp = cfgBanner.vipBannerMobileWebp !== undefined
          ? cfgBanner.vipBannerMobileWebp
          : (vipMobImg === "assets/banners/mobile/comunidade-vip.png" ? "assets/banners/mobile/comunidade-vip.webp" : "");
        const vipAlt = `${cfgBanner.vipBannerTitulo || "Comunidade Loja SJ"} — ${cfgBanner.vipBannerSubtitulo || "Entrar na Comunidade"}`;
        return `
              <div class="hero-slide-item graphic-banner-slide sj-hero-vip-slide ${vipIdx === state.heroSlideAtivo ? "active" : ""}" data-slide-idx="${vipIdx}">
                <a href="${escaparHtml(vipUrl)}" target="_blank" rel="noopener noreferrer" class="hero-graphic-link sj-hero-vip-link" aria-label="${escaparHtml(vipAlt)}">
                  <picture class="hero-graphic-picture">
                    ${vipMobWebp ? `<source media="(max-width: 768px)" srcset="${escaparHtml(vipMobWebp)}" type="image/webp" />` : ""}
                    <source media="(max-width: 768px)" srcset="${escaparHtml(vipMobImg)}" />
                    ${vipDeskWebp ? `<source srcset="${escaparHtml(vipDeskWebp)}" type="image/webp" />` : ""}
                    <img
                      src="${escaparHtml(vipDeskImg)}"
                      alt="${escaparHtml(vipAlt)}"
                      width="1920"
                      height="640"
                      class="hero-graphic-img"
                      loading="lazy"
                    />
                  </picture>
                </a>
              </div>
            `;
      })() : ""}
        </div>

        <!-- Setas Laterais Glassmorphism (Desktop) -->
        <button type="button" class="hero-arrow-btn prev" id="hero-prev-btn" aria-label="Banner anterior" title="Oferta anterior">‹</button>
        <button type="button" class="hero-arrow-btn next" id="hero-next-btn" aria-label="Próximo banner" title="Próxima oferta">›</button>

        <!-- Barra de Indicadores (Dots / Pills) -->
        <div class="hero-dots-bar" id="hero-dots-bar" role="tablist" aria-label="Navegação de ofertas">
          ${Array.from({ length: totalSlidesHero })
        .map(
          (_, idx) => `
              <button
                type="button"
                class="hero-dot-btn ${idx === state.heroSlideAtivo ? "active" : ""}"
                data-hero-dot="${idx}"
                role="tab"
                aria-selected="${idx === state.heroSlideAtivo ? "true" : "false"}"
                aria-label="Ir para o slide ${idx + 1}"
              ></button>
            `
        )
        .join("")}
        </div>
      </div>

      <!-- 2. FAIXA DE CONFIANÇA (HOME EM CAMADAS) -->
      ${htmlConfiancaCamadas}

      <!-- H1 SEMÂNTICO DA PÁGINA INICIAL (SEO GOOGLE SEARCH) -->
      <section class="sj-home-seo-hero-bar" aria-label="Apresentação Loja SJ 3D">
        <h1 class="sj-home-main-h1">Impressoras 3D, Filamentos Bambu Lab e Masterprint em Umuarama - PR</h1>
        <p class="sj-home-main-sub">Revendedor autorizado com pronta entrega, nota fiscal, peças originais e assistência técnica especializada.</p>
      </section>

      <!-- 3+. HOME EM CAMADAS: filamento intercalado com Impressoras e Peças (ordem em SITE_DATA.homeVitrines) -->
      ${htmlCamadasHome}
    `;

    ligarCamadasHome(homeEl);

    // Botão Admin Rápido nos banners da Home
    homeEl.querySelectorAll("[data-admin-edit-banner]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        abrirPainelAdminCms("banner");
      });
    });

    // Lógica de troca de slide do Hero Carousel
    function irParaSlideHero(novoIdx) {
      const total = totalSlidesHero;
      if (!total) return;
      state.heroSlideAtivo = (novoIdx + total) % total;
      homeEl.querySelectorAll(".hero-slide-item").forEach((el, i) => {
        el.classList.toggle("active", i === state.heroSlideAtivo);
      });
      homeEl.querySelectorAll(".hero-dot-btn").forEach((dot, i) => {
        const isActive = i === state.heroSlideAtivo;
        dot.classList.toggle("active", isActive);
        dot.setAttribute("aria-selected", isActive ? "true" : "false");
      });
    }

    function iniciarAutoSlide() {
      if (state.heroTimer) clearInterval(state.heroTimer);
      state.heroTimer = setInterval(() => {
        if (state.categoriaMenu === "home" && !state.produtoDetalheAtivo) {
          irParaSlideHero(state.heroSlideAtivo + 1);
        }
      }, 5500);
    }

    iniciarAutoSlide();

    const sliderBox = document.getElementById("hero-slider-container");
    sliderBox?.addEventListener("mouseenter", () => {
      if (state.heroTimer) clearInterval(state.heroTimer);
    });
    sliderBox?.addEventListener("mouseleave", () => iniciarAutoSlide());

    // Suporte a swipe no celular (arrastar para os lados no carrossel)
    let touchStartX = 0;
    let touchStartY = 0;
    let isSwiping = false;

    sliderBox?.addEventListener(
      "touchstart",
      (e) => {
        touchStartX = e.changedTouches[0].clientX;
        touchStartY = e.changedTouches[0].clientY;
        isSwiping = false;
        if (state.heroTimer) clearInterval(state.heroTimer);
      },
      { passive: true }
    );

    sliderBox?.addEventListener(
      "touchmove",
      (e) => {
        const deltaX = Math.abs(e.changedTouches[0].clientX - touchStartX);
        const deltaY = Math.abs(e.changedTouches[0].clientY - touchStartY);
        if (deltaX > 10 && deltaX > deltaY) {
          isSwiping = true;
        }
      },
      { passive: true }
    );

    sliderBox?.addEventListener(
      "touchend",
      (e) => {
        touchEndX = e.changedTouches[0].clientX;
        iniciarAutoSlide();
        const deltaX = touchStartX - touchEndX;
        if (Math.abs(deltaX) > 40) {
          if (deltaX > 0) {
            irParaSlideHero(state.heroSlideAtivo + 1);
          } else {
            irParaSlideHero(state.heroSlideAtivo - 1);
          }
          setTimeout(() => {
            isSwiping = false;
          }, 250);
        } else {
          setTimeout(() => {
            isSwiping = false;
          }, 60);
        }
      },
      { passive: true }
    );

    document.getElementById("hero-prev-btn")?.addEventListener("click", () => {
      irParaSlideHero(state.heroSlideAtivo - 1);
      iniciarAutoSlide();
    });
    document.getElementById("hero-next-btn")?.addEventListener("click", () => {
      irParaSlideHero(state.heroSlideAtivo + 1);
      iniciarAutoSlide();
    });
    homeEl.querySelectorAll("[data-hero-dot]").forEach((dot) => {
      dot.addEventListener("click", () => {
        irParaSlideHero(Number(dot.dataset.heroDot));
        iniciarAutoSlide();
      });
    });

    // Clique em links/botões que abrem uma categoria específica do menu
    homeEl.querySelectorAll("[data-home-go-cat]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        navegarParaCategoria(el.dataset.homeGoCat);
      });
    });

    // Impede abrir link do slide VIP durante gesto de arrastar (swipe) no celular
    homeEl.querySelectorAll(".sj-hero-vip-link").forEach((lnk) => {
      lnk.addEventListener("click", (e) => {
        if (isSwiping) {
          e.preventDefault();
          e.stopPropagation();
        }
      });
    });

    // Clique em botões do banner que abrem direto a página de um produto ou modal do sorteio
    homeEl.querySelectorAll("[data-home-open-item]").forEach((el) => {
      el.addEventListener("click", (e) => {
        if (isSwiping) {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        const itemId = el.dataset.homeOpenItem;
        if (itemId === "sorteio-a1-mini" || el.dataset.isSorteio === "true") {
          abrirModalRegrasSorteio();
          return;
        }
        abrirPaginaProduto(itemId);
      });
    });

    // Clique nos cards da Vitrine de Filamentos na Capa -> abre direto a aba Filamentos (também suporta teclado Enter/Espaço)
    homeEl.querySelectorAll("[data-home-fil-jump-brand]").forEach((el) => {
      const abrirFilamentosMarca = (e) => {
        e.stopPropagation();
        const marca = el.getAttribute("data-home-fil-jump-brand");
        const matMax = el.getAttribute("data-home-fil-jump-mat");
        const filtroBambu = el.getAttribute("data-home-fil-jump-bambu");
        if (marca) state.hubFilamentoMarcaAtiva = marca;
        if (matMax) state.hubFilamentoMaterialMaxPrint = matMax;
        if (filtroBambu) state.hubFilamentoFiltroBambu = filtroBambu;
        navegarParaCategoria("filamentos");
      };
      el.addEventListener("click", abrirFilamentosMarca);
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          abrirFilamentosMarca(e);
        }
      });
    });

    // Abas de filtro das Impressoras na Home (com suporte ARIA + setas do teclado)
    const printerTabs = Array.from(homeEl.querySelectorAll("[data-printer-tab]"));
    function selecionarAbaImpressora(tabBtn, moverFoco = false) {
      const grupo = tabBtn.dataset.printerTab;
      printerTabs.forEach((b) => {
        const active = b === tabBtn;
        b.classList.toggle("active", active);
        b.setAttribute("aria-selected", active ? "true" : "false");
      });
      if (moverFoco) {
        tabBtn.focus();
        tabBtn.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
      const filtradas =
        grupo === "todas"
          ? todasImpressoras
          : todasImpressoras.filter((i) => i.grupoCatalogo === grupo);
      const gridImp = document.getElementById("home-printers-grid");
      if (gridImp) {
        gridImp.innerHTML = filtradas.map((imp) => gerarCardHTML(imp)).join("");
        vincularEventosDosCards(gridImp);
      }
    }

    printerTabs.forEach((tabBtn, idx) => {
      tabBtn.addEventListener("click", () => selecionarAbaImpressora(tabBtn, false));
      tabBtn.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight") {
          e.preventDefault();
          selecionarAbaImpressora(printerTabs[(idx + 1) % printerTabs.length], true);
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          selecionarAbaImpressora(printerTabs[(idx - 1 + printerTabs.length) % printerTabs.length], true);
        }
      });
    });

    // Vincula eventos dos cards de impressoras e peças na Home
    const printersGrid = document.getElementById("home-printers-grid");
    if (printersGrid) vincularEventosDosCards(printersGrid);

    const pecasGrid = document.getElementById("home-pecas-grid");
    if (pecasGrid) vincularEventosDosCards(pecasGrid);
  }

  function atualizarVisaoPrincipal() {
    const homeView = document.getElementById("home-landing-view");
    const pdpView = document.getElementById("product-detail-view");
    const gridView = document.getElementById("catalog-grid-view");
    const quoteView = document.getElementById("quote-studio-view");
    const clientView = document.getElementById("client-account-view");

    if (pdpView) pdpView.style.display = "none";
    state.produtoDetalheAtivo = null;

    if (quoteView) quoteView.style.display = "none";
    state.emissorAberto = false;

    if (state.categoriaMenu === "minha-conta") {
      if (homeView) homeView.style.display = "none";
      if (gridView) gridView.style.display = "none";
      if (clientView) {
        clientView.style.display = "block";
        renderizarAreaCliente();
      }
      atualizarCaixaLateral();
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    if (clientView) clientView.style.display = "none";

    if (state.categoriaMenu === "home" && state.busca.trim() === "") {
      if (homeView) homeView.style.display = "block";
      if (gridView) gridView.style.display = "none";
    } else {
      if (homeView) homeView.style.display = "none";
      if (gridView) gridView.style.display = "grid";
      atualizarControlesTopo();
      renderizarCatalogoCompleto();
    }
    atualizarCaixaLateral();
  }

  function abrirMobileDrawer() {
    const drawer = document.getElementById("mobile-nav-drawer");
    const overlay = document.getElementById("mobile-nav-overlay");
    const toggleBtn = document.getElementById("mobile-menu-toggle-btn");
    const closeBtn = document.getElementById("mobile-drawer-close-btn");
    if (!drawer || !overlay) return;

    drawer.classList.add("is-open");
    overlay.classList.add("is-open");
    drawer.setAttribute("aria-hidden", "false");
    if (toggleBtn) toggleBtn.setAttribute("aria-expanded", "true");
    document.body.style.overflow = "hidden";
    if (closeBtn) closeBtn.focus();
  }

  function fecharMobileDrawer() {
    const drawer = document.getElementById("mobile-nav-drawer");
    const overlay = document.getElementById("mobile-nav-overlay");
    const toggleBtn = document.getElementById("mobile-menu-toggle-btn");
    if (!drawer || !overlay) return;

    drawer.classList.remove("is-open");
    overlay.classList.remove("is-open");
    drawer.setAttribute("aria-hidden", "true");
    if (toggleBtn) toggleBtn.setAttribute("aria-expanded", "false");
    document.body.style.overflow = "";
  }

  const CONFIG_LOJA_SEO_PADRAO = {
    entrega: {
      destino: {
        addressCountry: "BR",
        addressRegion: "PR",
        postalCodeBegin: "87500-001",
        postalCodeEnd: "87524-999"
      },
      moeda: "BRL",
      filamentos: { taxaEntregaPadrao: 15.0, minimoUnidadesFreteGratis: 5 },
      impressoras: { freteGratis: true, taxaEntregaPadrao: 0.0 },
      pecas: { regraDefinida: false },
      manutencao: { regraDefinida: false },
      prazo: { definido: false }
    },
    devolucao: { ativo: false }
  };

  let configLojaSeoCache = CONFIG_LOJA_SEO_PADRAO;
  if (typeof fetch === "function") {
    fetch("config/loja.json", { cache: "no-cache" })
      .then((r) => (r && r.ok ? r.json() : null))
      .then((json) => {
        if (json && json.entrega) configLojaSeoCache = json;
      })
      .catch(() => { });
  }

  function limparTextoPlanoSeo(str) {
    return String(str || "")
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function gerarDescricaoProdutoSeo(item) {
    if (!item) return "";
    const cadastrada = limparTextoPlanoSeo(item.descricao || item.subtitulo || item.paraQueServe || "");
    const nome = limparTextoPlanoSeo(item.nome || "");
    const marca = limparTextoPlanoSeo(item.marca || "");
    const compat = limparTextoPlanoSeo(item.compatibilidade || item.fichaTecnica?.["Compatibilidade"] || "");
    let base = "";

    if (cadastrada.length >= 60) {
      base = cadastrada;
    } else if (item.categoria === "filamentos") {
      const partes = [nome];
      if (marca && !nome.toLowerCase().includes(marca.toLowerCase())) partes.push(marca);
      if (cadastrada) partes.push(cadastrada);
      base = `${partes.join(" — ")}. Bobina de 1 kg, diâmetro 1,75 mm. Revenda autorizada na Loja SJ 3D em Umuarama - PR.`;
    } else if (item.categoria === "impressoras") {
      const partes = [nome];
      if (cadastrada) partes.push(cadastrada);
      base = `${partes.join(" — ")}. Impressora 3D com suporte técnico e retirada ou entrega em Umuarama - PR na Loja SJ 3D.`;
    } else {
      const partes = [nome];
      if (marca && !nome.toLowerCase().includes(marca.toLowerCase())) partes.push(marca);
      if (cadastrada) partes.push(cadastrada);
      if (compat) partes.push(`Compatibilidade: ${compat}`);
      base = `${partes.join(". ")}. Disponível sob consulta na Loja SJ 3D em Umuarama - PR.`;
    }

    base = limparTextoPlanoSeo(base);
    if (base.length > 295) base = `${base.slice(0, 292).trim()}...`;
    return base;
  }

  function construirJsonLdProduto(item) {
    if (!item || !item.id || item.categoria === "manutencao") return null;
    const ORIGIN = "https://www.lojasj3d.com.br";
    const cfg = configLojaSeoCache || CONFIG_LOJA_SEO_PADRAO;
    const imgBruta = String(item.imagem || "").trim();
    const imgAbs = imgBruta
      ? (/^https?:\/\//i.test(imgBruta) ? imgBruta : `${ORIGIN}/${imgBruta.replace(/^\/+/, "")}`)
      : `${ORIGIN}/assets/img/logo-vertical.png`;
    const urlProd = `${ORIGIN}/?produto=${encodeURIComponent(item.id)}`;
    const marcaNome = item.marca === "MaxPrint" ? "Masterprint" : (item.marca || "Loja SJ 3D");

    const produtoSchema = {
      "@context": "https://schema.org",
      "@type": "Product",
      name: limparTextoPlanoSeo(item.nome),
      sku: String(item.cod || item.sku || item.id),
      description: gerarDescricaoProdutoSeo(item),
      image: imgAbs,
      brand: { "@type": "Brand", name: limparTextoPlanoSeo(marcaNome) },
      url: urlProd
    };

    if (item.categoria === "filamentos") {
      const matMatch = String(item.nome || "").match(/\b(PLA\s*Silk|PLA|PETG|TPU|ABS)\b/i);
      if (matMatch) produtoSchema.material = matMatch[1].toUpperCase();
      produtoSchema.weight = { "@type": "QuantitativeValue", value: 1, unitCode: "KGM" };
      produtoSchema.additionalProperty = [
        { "@type": "PropertyValue", name: "Diâmetro do filamento", value: "1,75 mm" }
      ];
    }

    // Só gera offers quando houver preço real numérico (nunca price: 0 em "Sob Consulta")
    const precoNum = extrairNumeroDePrecoBR(item.precoVista);
    if (precoNum > 0) {
      const st = item.estoqueStatus || "disponivel";
      const availability = st === "esgotado"
        ? "https://schema.org/OutOfStock"
        : "https://schema.org/InStock";

      const offer = {
        "@type": "Offer",
        priceCurrency: "BRL",
        price: precoNum.toFixed(2),
        availability,
        itemCondition: "https://schema.org/NewCondition",
        url: urlProd
      };

      // shippingDetails somente para categorias com regra de entrega definida (Umuarama - PR)
      const ent = cfg.entrega || {};
      const dest = ent.destino || CONFIG_LOJA_SEO_PADRAO.entrega.destino;
      let taxaEntrega = null;
      if (item.categoria === "impressoras" && ent.impressoras) {
        taxaEntrega = Number(ent.impressoras.taxaEntregaPadrao ?? 0);
      } else if (item.categoria === "filamentos" && ent.filamentos) {
        taxaEntrega = Number(ent.filamentos.taxaEntregaPadrao ?? 15);
      }

      if (taxaEntrega !== null && Number.isFinite(taxaEntrega)) {
        const shippingDetails = {
          "@type": "OfferShippingDetails",
          shippingRate: {
            "@type": "MonetaryAmount",
            value: taxaEntrega.toFixed(2),
            currency: ent.moeda || "BRL"
          },
          shippingDestination: {
            "@type": "DefinedRegion",
            addressCountry: dest.addressCountry || "BR",
            addressRegion: dest.addressRegion || "PR",
            postalCodeRange: {
              "@type": "PostalCodeRangeSpecification",
              postalCodeBegin: dest.postalCodeBegin || "87500-001",
              postalCodeEnd: dest.postalCodeEnd || "87524-999"
            }
          }
        };

        // Só inclui deliveryTime se prazos fixos estiverem definidos em config/loja.json
        if (ent.prazo && ent.prazo.definido && ent.prazo.handlingMinDays !== null && ent.prazo.transitMinDays !== null) {
          shippingDetails.deliveryTime = {
            "@type": "ShippingDeliveryTime",
            handlingTime: {
              "@type": "QuantitativeValue",
              minValue: ent.prazo.handlingMinDays,
              maxValue: ent.prazo.handlingMaxDays,
              unitCode: "DAY"
            },
            transitTime: {
              "@type": "QuantitativeValue",
              minValue: ent.prazo.transitMinDays,
              maxValue: ent.prazo.transitMaxDays,
              unitCode: "DAY"
            }
          };
        }
        offer.shippingDetails = shippingDetails;
      }

      // Só inclui hasMerchantReturnPolicy se política estiver ativada em config/loja.json
      const dev = cfg.devolucao || {};
      if (dev.ativo && dev.returnPolicyCategory) {
        const policy = {
          "@type": "MerchantReturnPolicy",
          applicableCountry: dev.applicableCountry || "BR",
          returnPolicyCategory: dev.returnPolicyCategory
        };
        if (dev.merchantReturnDays) policy.merchantReturnDays = dev.merchantReturnDays;
        if (dev.returnMethod) policy.returnMethod = dev.returnMethod;
        if (dev.returnFees) policy.returnFees = dev.returnFees;
        if (dev.refundType) policy.refundType = dev.refundType;
        offer.hasMerchantReturnPolicy = policy;
      }

      produtoSchema.offers = offer;
    }

    return produtoSchema;
  }

  function atualizarJsonLdProdutoDinamico(item) {
    const idScript = "sj-dynamic-product-jsonld";
    const existente = document.getElementById(idScript);
    if (!item) {
      if (existente) existente.remove();
      return;
    }
    const schemaObj = construirJsonLdProduto(item);
    if (!schemaObj) {
      if (existente) existente.remove();
      return;
    }
    const scriptEl = existente || document.createElement("script");
    scriptEl.id = idScript;
    scriptEl.type = "application/ld+json";
    scriptEl.textContent = JSON.stringify(schemaObj);
    if (!existente && document.head) {
      document.head.appendChild(scriptEl);
    }
  }

  function atualizarSeoDinamico({ view = "home", cat = "home", item = null, linha = null } = {}) {
    if (ehPaginaAdminAtual()) return;
    const ORIGIN = "https://www.lojasj3d.com.br";
    const metaPorCat = {
      home: {
        title: "Loja SJ 3D | Filamentos e Impressoras 3D em Umuarama - PR",
        desc: "Filamentos Bambu Lab e Masterprint (+80 cores), impressoras 3D A1 Mini, A1 Combo e P2S, peças originais e manutenção em Umuarama - PR. Peça pelo WhatsApp!",
        url: `${ORIGIN}/`
      },
      impressoras: {
        title: "Impressoras 3D Bambu Lab e Snapmaker | Loja SJ 3D",
        desc: "Compre impressoras 3D Bambu Lab A1 Mini, A1 Combo, P2S e Snapmaker U1 com nota fiscal, garantia e suporte técnico em Umuarama - PR.",
        url: `${ORIGIN}/?categoria=impressoras`
      },
      filamentos: {
        title: "Filamentos 3D PLA, Silk, PETG, TPU e ABS | Loja SJ 3D",
        desc: "Mais de 130 cores de filamentos 1.75 mm Bambu Lab RFID e Masterprint a pronta entrega em Umuarama - PR.",
        url: `${ORIGIN}/?categoria=filamentos`
      },
      pecas: {
        title: "Peças de Reposição e Upgrades 3D | Loja SJ 3D",
        desc: "Hotends, bicos, extrusoras, placas PEI e acessórios originais Bambu Lab a pronta entrega em Umuarama - PR.",
        url: `${ORIGIN}/?categoria=pecas`
      },
      manutencao: {
        title: "Assistência Técnica e Manutenção 3D | Loja SJ 3D",
        desc: "Revisão preventiva, reparo de extrusora, AMS e calibração especializada de impressoras 3D em Umuarama - PR.",
        url: `${ORIGIN}/?categoria=manutencao`
      },
      todos: {
        title: "Catálogo Completo de Impressão 3D | Loja SJ 3D",
        desc: "Veja todo o catálogo de impressoras 3D, filamentos, peças de reposição e serviços técnicos da Loja SJ 3D em Umuarama - PR.",
        url: `${ORIGIN}/?categoria=todos`
      },
      catalogo: {
        title: "Catálogo Completo de Impressão 3D | Loja SJ 3D",
        desc: "Veja todo o catálogo de impressoras 3D, filamentos, peças de reposição e serviços técnicos da Loja SJ 3D em Umuarama - PR.",
        url: `${ORIGIN}/?categoria=todos`
      }
    };

    let info = metaPorCat.home;
    if (view === "pdp" && item) {
      const precoInfo = item.precoVista ? ` (${item.precoVista})` : "";
      info = {
        title: `${item.nome}${precoInfo} | Loja SJ 3D`,
        desc: `${item.nome}${item.marca ? ` ${item.marca}` : ""}${precoInfo}. ${item.subtitulo || "Pronta entrega com nota fiscal e suporte técnico em Umuarama - PR."}`.slice(0, 158),
        url: `${ORIGIN}/?produto=${encodeURIComponent(item.id)}`
      };
    } else if (cat === "filamentos" && linha && linha !== "todos" && FILAMENTO_ATALHOS_SEO[linha]) {
      const seoLinha = FILAMENTO_ATALHOS_SEO[linha];
      info = {
        title: `${seoLinha.titulo} | Loja SJ 3D`,
        desc: `${seoLinha.desc} Pronta entrega em Umuarama - PR com 5% OFF no PIX.`,
        url: `${ORIGIN}/?categoria=filamentos&linha=${encodeURIComponent(linha)}`
      };
    } else if (metaPorCat[cat]) {
      info = metaPorCat[cat];
    }

    document.title = info.title;
    const descEl = document.querySelector('meta[name="description"]');
    if (descEl) descEl.setAttribute("content", info.desc);
    const canEl = document.querySelector('link[rel="canonical"]');
    if (canEl) canEl.setAttribute("href", info.url);
    const ogUrl = document.querySelector('meta[property="og:url"]');
    if (ogUrl) ogUrl.setAttribute("content", info.url);
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute("content", info.title);
    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) ogDesc.setAttribute("content", info.desc);

    atualizarJsonLdProdutoDinamico(view === "pdp" && item ? item : null);
  }

  function navegarParaCategoria(cat, updateHistory = true) {
    state.categoriaMenu = cat;
    document.querySelectorAll(".header-nav-link[data-nav-cat]").forEach((l) => {
      const ativo = l.dataset.navCat === cat;
      l.classList.toggle("active", ativo);
      if (ativo) {
        l.setAttribute("aria-current", "page");
      } else {
        l.removeAttribute("aria-current");
      }
    });
    document.querySelectorAll(".mobile-drawer-nav-item[data-nav-cat]").forEach((l) => {
      l.classList.toggle("active", l.dataset.navCat === cat);
    });
    document.querySelectorAll("#sj-mobile-bottom-nav .sj-mbnav-item").forEach((el) => {
      el.classList.toggle("active", el.dataset.mbnav === "home" && cat === "home");
    });
    const headerAccBtn = document.getElementById("header-account-btn");
    if (headerAccBtn) {
      headerAccBtn.classList.toggle("nav-active", cat === "minha-conta");
    }
    fecharMobileDrawer();
    atualizarVisaoPrincipal();
    atualizarSeoDinamico({ view: "cat", cat });
    window.scrollTo({ top: 0, behavior: "smooth" });

    if (updateHistory && window.history && window.history.pushState) {
      let urlDestino = "/";
      if (cat === "minha-conta") {
        urlDestino = "#minha-conta";
      } else if (cat && cat !== "home") {
        urlDestino = `/?categoria=${encodeURIComponent(cat)}`;
      }
      window.history.pushState({ view: "cat", cat }, "", urlDestino);
    }
  }

  // 8. PÁGINA INTERNA DO PRODUTO / FILAMENTO (ESTILO ANYCUBIC CLEAN)
  function fecharPaginaProduto(irParaCaixa, updateHistory = true) {
    const pdpView = document.getElementById("product-detail-view");
    if (pdpView) pdpView.style.display = "none";
    state.produtoDetalheAtivo = null;

    if (irParaCaixa) {
      atualizarVisaoPrincipal();
      abrirGavetaPedido();
    } else {
      atualizarVisaoPrincipal();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
    atualizarSeoDinamico({ view: "cat", cat: state.categoriaMenu || "home" });

    if (updateHistory && window.history && window.history.pushState) {
      const urlDestino = state.categoriaMenu && state.categoriaMenu !== "home"
        ? `/?categoria=${encodeURIComponent(state.categoriaMenu)}`
        : "/";
      window.history.pushState(
        { view: "cat", cat: state.categoriaMenu },
        "",
        urlDestino
      );
    }
  }

  function atualizarMiniResumoNaPaginaProduto() {
    const box = document.getElementById("pdp-order-bar");
    if (!box) return;
    const totalItens = calcularTotalItensGeral();
    const valorTotal = state.itensCaixa.reduce(
      (acc, i) => acc + Number(i.precoUnitario || 0) * i.qtd,
      0
    );
    if (totalItens === 0) {
      box.style.display = "none";
      return;
    }
    box.style.display = "flex";
    const infoEl = document.getElementById("pdp-order-bar-text");
    if (infoEl) {
      infoEl.innerHTML = `<strong>✓ ${totalItens} ${totalItens === 1 ? "item no Seu Pedido" : "itens no Seu Pedido"
        }</strong>${valorTotal > 0 ? ` • Total: <strong>${formatarMoedaBR(valorTotal)}</strong>` : ""}`;
    }
  }

  function abrirPaginaProduto(itemId, opcoesIniciais, updateHistory = true) {
    const item = window.SITE_DATA.catalogo.find((i) => i.id === itemId);
    if (!item) return;

    const pdpView = document.getElementById("product-detail-view");
    const gridView = document.getElementById("catalog-grid-view");
    if (!pdpView || !gridView) return;

    if (updateHistory && window.history && window.history.pushState) {
      window.history.pushState({ view: "pdp", itemId }, "", `/?produto=${encodeURIComponent(itemId)}`);
    }
    atualizarSeoDinamico({ view: "pdp", item });

    state.produtoDetalheAtivo = item.id;
    const marcaAtual = state.marcaNoCardOverride[item.id] || item.marca;
    const isBambu = marcaAtual === "Bambu Lab";

    let imagemBase = item.imagem;
    let listaCores = null;
    let opcoesSelect1 = item.select1Opcoes || ["Padrão"];
    let tituloPagina = item.nome;

    if (item.tipoFilamento) {
      imagemBase = isBambu
        ? "assets/produtos/pla-bambulab.jpg"
        : "assets/produtos/pla-maxprint.jpg";
      listaCores = obterPaletaPorChave(item.usaCoresDinamicas, isBambu);

      if (item.permiteTrocarMarcaNoCard) {
        const minCarretel = typeof window._sjObterMenorPrecoFilamento === "function" ? window._sjObterMenorPrecoFilamento("bambu_carretel") : "";
        const minRefil = typeof window._sjObterMenorPrecoFilamento === "function" ? window._sjObterMenorPrecoFilamento("bambu_refil") : "";
        opcoesSelect1 = isBambu
          ? [
              minCarretel ? `1KG Carretel RFID (${minCarretel})` : "1KG Carretel RFID",
              minRefil ? `1KG Refil RFID (${minRefil})` : "1KG Refil RFID"
            ]
          : item.select1Opcoes || ["1KG Carretel"];

        if (item.id === "fil-pla-bambulab" || item.id === "fil-pla-maxprint") {
          tituloPagina = isBambu
            ? "Filamento PLA Bambu Lab (Carretel & Refil RFID)"
            : "Filamento PLA Masterprint — 1.75mm (1 kg)";
        } else if (item.id.includes("petg")) {
          tituloPagina = isBambu
            ? "Filamento Bambu Lab RFID — 1.75mm"
            : "Filamento PETG Alta Resistência — 1.75mm (1 kg)";
        } else if (item.id.includes("silk")) {
          tituloPagina = isBambu
            ? "Filamento PLA Bambu Lab Basic & Matte RFID"
            : "Filamento PLA Silk Metalizado & Dual/Tri Color (1 kg)";
        }
      }
    }

    let idxCorAtiva =
      opcoesIniciais && typeof opcoesIniciais.corIdxInicial === "number"
        ? opcoesIniciais.corIdxInicial
        : item.corInicialIndex || 0;
    if (listaCores && (!listaCores[idxCorAtiva] || idxCorAtiva < 0)) {
      idxCorAtiva = 0;
    }

    let corAtiva = listaCores ? listaCores[idxCorAtiva] : null;
    let opcao1Ativa =
      (opcoesIniciais && opcoesIniciais.opcao1Inicial) || opcoesSelect1[0] || "";
    let opcao2Ativa = !item.tipoFilamento && item.select2Opcoes ? item.select2Opcoes[0] : "";
    let qtdAtiva = 1;

    let varDiamAtiva = null;
    if (item.variantesDiametro && item.variantesDiametro.length > 0) {
      varDiamAtiva =
        item.variantesDiametro.find((v) => v.diametro === opcao1Ativa) ||
        item.variantesDiametro[1] ||
        item.variantesDiametro[0];
      opcao1Ativa = varDiamAtiva.diametro;
      opcao2Ativa = varDiamAtiva.material;
      imgPrincipalSrc = varDiamAtiva.imagem;
    }

    // Se for Refil na Bambu Lab, garante que a opção 1 esteja sincronizada
    if (item.tipoFilamento && isBambu && corAtiva) {
      if ((corAtiva.nome || "").toLowerCase().includes("refil")) {
        opcao1Ativa = opcoesSelect1.find((o) => o.includes("Refil")) || opcoesSelect1[0];
      }
    }

    let imgPrincipalSrc = imagemBase;
    let filtroPrincipal = corAtiva?.filtroCss || "none";
    if (corAtiva?.usaFotoCatalogoDireta && corAtiva?.imgCatalogo) {
      imgPrincipalSrc = corAtiva.imgCatalogo;
      filtroPrincipal = "none";
    }

    const precoUnitarioAtual = corAtiva
      ? Number(corAtiva.valor || 0)
      : Number(item.precoVistaValor || 0);
    const precoTextoAtual = corAtiva?.preco || item.precoVista || "Sob consulta";
    const codAtual = corAtiva?.cod ? `CÓD. ${corAtiva.cod}` : "";

    // Tag do material no topo do card esquerdo (ex: PLA PRO, PETG PRO, BAMBU LAB RFID)
    let materialTagTxt = "FILAMENTO 3D";
    if (item.tipoFilamento) {
      if (isBambu) {
        materialTagTxt = "BAMBU LAB RFID";
      } else if (item.id === "fil-pla-maxprint") {
        materialTagTxt = "PLA PRO";
      } else if (item.id === "fil-silk-maxprint") {
        materialTagTxt = "PLA SILK";
      } else if (item.id === "fil-petg-maxprint") {
        materialTagTxt = "PETG PRO";
      } else if (item.id === "fil-tpu-maxprint") {
        materialTagTxt = "TPU FLEX";
      } else if (item.id === "fil-abs-especiais") {
        materialTagTxt = "ABS & GLITTER";
      } else {
        materialTagTxt = (item.nome || "").toUpperCase();
      }
    }

    // 1. BARRA TOPO DE MATERIAIS DE FILAMENTO (Estilo pílulas no topo da referência: PLA Pro | PETG Pro | PLA Silk ...)
    let barraTopoMateriaisHtml = "";
    if (item.tipoFilamento) {
      if (!isBambu) {
        barraTopoMateriaisHtml = `
          <div class="pdp-filament-top-material-bar">
            <div class="pdp-filament-top-pills" role="tablist" aria-label="Selecione o tipo de filamento">
              <button type="button" class="pdp-top-pill ${item.id === "fil-pla-maxprint" ? "active" : ""}" data-pdp-switch-item="fil-pla-maxprint">
                PLA
              </button>
              <button type="button" class="pdp-top-pill ${item.id === "fil-silk-maxprint" ? "active" : ""}" data-pdp-switch-item="fil-silk-maxprint">
                PLA Silk
              </button>
              <button type="button" class="pdp-top-pill ${item.id === "fil-petg-maxprint" ? "active" : ""}" data-pdp-switch-item="fil-petg-maxprint">
                PETG
              </button>
              <button type="button" class="pdp-top-pill ${item.id === "fil-tpu-maxprint" ? "active" : ""}" data-pdp-switch-item="fil-tpu-maxprint">
                TPU Flex
              </button>
              <button type="button" class="pdp-top-pill ${item.id === "fil-abs-especiais" ? "active" : ""}" data-pdp-switch-item="fil-abs-especiais">
                ABS & Glitter
              </button>
            </div>
          </div>
        `;
      } else {
        barraTopoMateriaisHtml = `
          <div class="pdp-filament-top-material-bar">
            <div class="pdp-filament-top-pills" role="tablist" aria-label="Apresentação Bambu Lab">
              <button type="button" class="pdp-top-pill ${opcao1Ativa.includes("Carretel") ? "active" : ""}" data-pdp-sel1="1KG Carretel RFID">
                ${(() => { const p = typeof window._sjObterMenorPrecoFilamento === "function" ? window._sjObterMenorPrecoFilamento("bambu_carretel") : ""; return p ? `Com Bobina RFID (${escaparHtml(p)})` : "Com Bobina RFID"; })()}
              </button>
              <button type="button" class="pdp-top-pill ${opcao1Ativa.includes("Refil") ? "active" : ""}" data-pdp-sel1="1KG Refil RFID">
                ${(() => { const p = typeof window._sjObterMenorPrecoFilamento === "function" ? window._sjObterMenorPrecoFilamento("bambu_refil") : ""; return p ? `Refil s/ Bobina (${escaparHtml(p)})` : "Refil s/ Bobina"; })()}
              </button>
            </div>
          </div>
        `;
      }
    }

    // Seletores para produtos normais (impressoras, peças, etc.)
    let seletor1Html = "";
    if (!item.tipoFilamento) {
      if (item.variantesDiametro && item.variantesDiametro.length > 0) {
        seletor1Html = `
          <div class="pdp-option-group pdp-diam-selection-group">
            <div class="pdp-option-header">
              <span>Diâmetro do Bico:</span>
              <strong id="pdp-diam-active-title" class="pdp-diam-active-highlight">${varDiamAtiva.diametro} — ${varDiamAtiva.material}</strong>
            </div>
            <div class="pdp-diam-cards-grid" role="radiogroup" aria-label="Escolher diâmetro do bico">
              ${item.variantesDiametro
            .map(
              (v) => `
                  <button
                    type="button"
                    class="pdp-diam-card-btn ${v.diametro === varDiamAtiva.diametro ? "active" : ""}"
                    data-pdp-diam-btn="${v.diametro}"
                    title="${v.diametro} (${v.material}) — ${v.destaque}"
                    aria-label="Bico ${v.diametro}"
                  >
                    <span class="pdp-diam-size">${v.diametro}</span>
                    <span class="pdp-diam-material">${v.material}</span>
                    <span class="pdp-diam-tag">${v.destaque}</span>
                  </button>
                `
            )
            .join("")}
            </div>

            <div class="pdp-diam-instruction-box" id="pdp-diam-instruction-box">
              <div class="pdp-diam-instruction-head">
                <span class="pdp-diam-instruction-badge">💡 Para que serve o bico <strong id="pdp-inst-diam-label">${varDiamAtiva.diametro}</strong>:</span>
                <span class="pdp-diam-mat-pill" id="pdp-inst-mat-label">${varDiamAtiva.material}</span>
              </div>
              <p class="pdp-diam-instruction-text" id="pdp-inst-text">${varDiamAtiva.instrucao}</p>
            </div>
          </div>
        `;
      } else {
        seletor1Html =
          opcoesSelect1 && opcoesSelect1.length > 1
            ? `
              <div class="pdp-option-group">
                <div class="pdp-option-header">
                  <span>${item.select1Label || "Condição:"}</span>
                  <strong id="pdp-sel1-label">${opcao1Ativa}</strong>
                </div>
                <div class="pdp-pills-wrap" id="pdp-sel1-pills">
                  ${opcoesSelect1
              .map(
                (op) => `
                      <button type="button" class="pdp-pill-btn ${op === opcao1Ativa ? "active" : ""}" data-pdp-sel1="${op}">
                        ${op}
                      </button>
                    `
              )
              .join("")}
                </div>
              </div>
            `
            : "";
      }
    }

    // Seletor 2 (Paleta de Cores Circular Clean sem repetir dropdown abaixo)
    const seletor2Html =
      item.tipoFilamento && listaCores
        ? `
          <div class="pdp-option-group pdp-filament-color-group">
            <div class="pdp-option-header pdp-color-option-header">
              <div class="pdp-color-label-left">
                <span>Escolha a Cor (${listaCores.length}):</span>
              </div>
              <div class="pdp-color-name-highlight" id="pdp-color-name-highlight">
                <span class="pdp-color-dot-indicator" id="pdp-color-dot-indicator" style="background-color: ${corAtiva.hex};"></span>
                <strong id="pdp-color-name-label">${corAtiva.nome} — CÓD. ${corAtiva.cod} (${corAtiva.preco})</strong>
              </div>
            </div>

            <div class="pdp-swatches-grid" id="pdp-swatches-grid" role="radiogroup" aria-label="Escolher cor do filamento">
              ${listaCores
          .map(
            (cor, idx) => `
                  <button
                    type="button"
                    class="pdp-swatch-circle ${idx === idxCorAtiva ? "active" : ""}"
                    style="background-color: ${cor.hex};"
                    data-pdp-color-idx="${idx}"
                    data-tooltip="${cor.nome} • #${cor.cod} (${cor.preco})"
                    data-nome="${cor.nome}"
                    data-cod="${cor.cod}"
                    data-preco="${cor.preco}"
                    data-hex="${cor.hex}"
                    title="${cor.nome} — #${cor.cod} (${cor.preco})"
                    aria-label="${cor.nome} — #${cor.cod}"
                  ></button>
                `
          )
          .join("")}
            </div>

            <select class="pdp-color-dropdown" id="pdp-color-dropdown" aria-label="Lista completa de cores e códigos" style="display: none;">
              ${listaCores
          .map(
            (cor, idx) => `
                  <option value="${idx}" ${idx === idxCorAtiva ? "selected" : ""}>
                    ${cor.nome} — CÓD. ${cor.cod} (${cor.preco})
                  </option>
                `
          )
          .join("")}
            </select>
          </div>
        `
        : item.select2Opcoes && item.select2Opcoes.length > 1 && !item.variantesDiametro
          ? `
          <div class="pdp-option-group">
            <div class="pdp-option-header">
              <span>Opção / Kit:</span>
              <strong id="pdp-sel2-label">${opcao2Ativa}</strong>
            </div>
            <div class="pdp-pills-wrap" id="pdp-sel2-pills">
              ${item.select2Opcoes
            .map(
              (op) => `
                  <button type="button" class="pdp-pill-btn ${op === opcao2Ativa ? "active" : ""}" data-pdp-sel2="${op}">
                    ${op}
                  </button>
                `
            )
            .join("")}
            </div>
          </div>
        `
          : "";

    // Galeria interativa para produtos com múltiplas fotos (ex.: Impressoras 3D)
    const galeriaPdp =
      !item.tipoFilamento && Array.isArray(item.galeria) && item.galeria.length > 1
        ? item.galeria.filter((src) => typeof src === "string" && src.trim().length > 0)
        : [];
    const temGaleriaPdp = galeriaPdp.length > 1;
    const imgPrincipalGaleria = temGaleriaPdp ? galeriaPdp[0] : imgPrincipalSrc;
    const thumbsHtml = temGaleriaPdp
      ? `
        <div class="pdp-gallery-thumbs" id="pdp-gallery-thumbs" role="list" aria-label="Miniaturas do produto">
          ${galeriaPdp
        .map(
          (src, idx) => `
            <button
              type="button"
              class="pdp-gallery-thumb ${idx === 0 ? "active" : ""}"
              data-pdp-gallery-idx="${idx}"
              aria-label="Ver foto ${idx + 1} de ${galeriaPdp.length} de ${escaparHtml(tituloPagina)}"
              aria-pressed="${idx === 0 ? "true" : "false"}"
            >
              <img src="${escaparHtml(src)}" alt="${escaparHtml(tituloPagina)} — foto ${idx + 1}" loading="lazy" />
            </button>
          `
        )
        .join("")}
        </div>
      `
      : "";

    // Blocos limpos de parâmetros abaixo da dobra (estilo Anycubic)
    const fichasEntries = Object.entries(item.fichaTecnica || {});
    const metricasRapidas = item.tipoFilamento
      ? [
        { label: "Diâmetro & Precisão", val: "1.75 mm ± 0.02 mm" },
        {
          label: "Temperatura do Bico",
          val: item.fichaTecnica?.["Temperatura do Bico"] || "190 °C a 225 °C"
        },
        {
          label: "Temperatura da Mesa",
          val: item.fichaTecnica?.["Temperatura da Mesa"] || "50 °C a 65 °C"
        },
        { label: "Peso Líquido", val: "1,0 kg (Lacrado a Vácuo)" }
      ]
      : fichasEntries.slice(0, 4).map(([k, v]) => ({ label: k, val: v }));

    // Outros produtos relacionados (apenas para Impressoras/Peças/Manutenção; Filamentos já possuem todas as cores e materiais na própria tela)
    const relacionados = item.tipoFilamento
      ? []
      : window.SITE_DATA.catalogo
        .filter((i) => i.categoria === item.categoria && i.id !== item.id)
        .slice(0, item.categoria === "impressoras" ? 4 : 3);

    pdpView.innerHTML = `
      <!-- Topo: Breadcrumb + Voltar ao Catálogo -->
      <div class="pdp-topbar">
        <nav class="pdp-breadcrumb" aria-label="Navegação estrutural">
          <button type="button" class="pdp-bc-link" id="pdp-bc-home">Catálogo Loja SJ</button>
          <span>/</span>
          <button type="button" class="pdp-bc-link" id="pdp-bc-cat">${item.categoria === "filamentos"
        ? "Filamentos 3D"
        : item.categoria === "impressoras"
          ? "Impressoras 3D"
          : item.categoria === "pecas"
            ? "Peças & Acessórios"
            : "Manutenção 3D"
      }</button>
          <span>/</span>
          <strong class="pdp-bc-current">${tituloPagina}</strong>
        </nav>

        <div style="display:flex; align-items:center; gap:10px;">
          <button type="button" class="admin-quick-edit-btn pdp-admin-edit-btn" id="pdp-admin-edit-btn" title="Editar fotos, preços e descrições deste produto">
            ✏️ Editar Este Produto
          </button>
          <button type="button" class="pdp-back-btn" id="pdp-back-btn">
            ← Voltar ao Catálogo
          </button>
        </div>
      </div>

      ${item.tipoFilamento ? `
        ${barraTopoMateriaisHtml}

        <!-- Grade Principal de 2 Colunas: Card Showcase Esquerdo + Card Configurador Direito -->
        <div class="pdp-main-grid is-filament-pdp">
          <!-- COLUNA ESQUERDA: CARD SHOWCASE DO PRODUTO (Estilo Ref. Usuário) -->
          <div class="pdp-filament-showcase-card">
            <div class="pdp-showcase-header">
              <span class="pdp-showcase-material-tag" id="pdp-showcase-material-tag">${materialTagTxt}</span>
              <span class="pdp-showcase-stock-pill" id="pdp-stock-status-badge">● Alto estoque</span>
            </div>

            <div class="pdp-showcase-img-wrap">
              ${codAtual ? `<span class="pdp-cod-floating" id="pdp-gallery-cod">${codAtual}</span>` : ""}
              <img
                src="${imgPrincipalSrc}"
                alt="${tituloPagina}"
                id="pdp-main-img"
                class="pdp-showcase-img cover-img"
                style="filter: ${filtroPrincipal};"
                onerror="this.onerror=null; this.src='assets/produtos/pla-maxprint.jpg';"
              />
            </div>

            <div class="pdp-showcase-footer">
              <strong class="pdp-showcase-color-name" id="pdp-showcase-color-name">${corAtiva ? corAtiva.nome : "Padrão"}</strong>
              <span class="pdp-showcase-spec-pill">1,75mm | 1kg</span>
            </div>
          </div>

          <!-- COLUNA DIREITA: CARD CONFIGURADOR ESCURO PREMIUM -->
          <div class="pdp-filament-config-card">
            <div class="pdp-filament-header">
              <h1 class="pdp-filament-title">${tituloPagina}</h1>
              <p class="pdp-filament-subtitle">${item.subtitulo || "O mais fácil de imprimir: alto rendimento, acabamento impecável e alta precisão dimensional para suas peças 3D."}</p>
            </div>

            <!-- SEÇÃO DE CORES -->
            <div class="pdp-filament-color-section">
              <div class="pdp-filament-color-head">
                <span class="pdp-filament-color-lbl">COR</span>
                <span class="pdp-filament-color-val" id="pdp-color-name-label">${corAtiva ? corAtiva.nome : ""}</span>
              </div>
              <div class="pdp-swatches-grid pdp-filament-swatches" id="pdp-swatches-grid" role="radiogroup" aria-label="Escolher cor do filamento">
                ${listaCores ? listaCores.map((cor, idx) => `
                  <button
                    type="button"
                    class="pdp-swatch-circle ${idx === idxCorAtiva ? "active" : ""}"
                    style="background-color: ${cor.hex};"
                    data-pdp-color-idx="${idx}"
                    data-tooltip="${cor.nome} • #${cor.cod} (${cor.preco})"
                    data-nome="${cor.nome}"
                    data-cod="${cor.cod}"
                    data-preco="${cor.preco}"
                    data-hex="${cor.hex}"
                    title="${cor.nome} — #${cor.cod} (${cor.preco})"
                    aria-label="${cor.nome} — #${cor.cod}"
                  ></button>
                `).join("") : ""}
              </div>
              <select class="pdp-color-dropdown" id="pdp-color-dropdown" aria-label="Lista completa de cores e códigos" style="display: none;">
                ${listaCores ? listaCores.map((cor, idx) => `
                  <option value="${idx}" ${idx === idxCorAtiva ? "selected" : ""}>
                    ${cor.nome} — CÓD. ${cor.cod} (${cor.preco})
                  </option>
                `).join("") : ""}
              </select>
            </div>

            <!-- ESPECIFICAÇÕES EM GRID (DIÂMETRO / PESO LÍQUIDO / PREÇO) -->
            <div class="pdp-filament-specs-grid">
              <div class="pdp-spec-box">
                <span class="pdp-spec-lbl">DIÂMETRO</span>
                <strong class="pdp-spec-val">1,75 mm</strong>
              </div>
              <div class="pdp-spec-box">
                <span class="pdp-spec-lbl">PESO LÍQUIDO</span>
                <strong class="pdp-spec-val">1 kg</strong>
              </div>
              <div class="pdp-spec-box pdp-spec-box-price">
                <span class="pdp-spec-lbl" id="pdp-price-label">PREÇO À VISTA</span>
                <strong class="pdp-spec-val pdp-spec-val-price" id="pdp-price-val">${precoTextoAtual}</strong>
                ${item.precoParcelado ? `<span class="pdp-spec-sub-price" id="pdp-price-sub-row">${item.precoParcelado}</span>` : ""}
              </div>
            </div>

            <!-- AÇÕES: STEPPER + BOTÃO ADICIONAR -->
            <div class="pdp-filament-actions-row">
              <div class="pdp-filament-stepper" aria-label="Quantidade">
                <button type="button" id="pdp-qty-dec" aria-label="Diminuir">−</button>
                <input type="number" id="pdp-qty-input" value="1" min="1" max="99" readonly aria-label="Quantidade selecionada" />
                <button type="button" id="pdp-qty-inc" aria-label="Aumentar">+</button>
              </div>

              <button type="button" class="pdp-filament-btn-add" id="pdp-btn-add">
                Adicionar ao pedido — <span id="pdp-btn-add-price">${precoUnitarioAtual > 0 ? formatarMoedaBR(precoUnitarioAtual) : precoTextoAtual}</span>
              </button>
            </div>

            <div class="pdp-filament-footer-note">
              <span>Pedidos em volume para revenda ou atacado: <button type="button" id="pdp-btn-buy-now" class="pdp-filament-wpp-btn">fale conosco no WhatsApp</button></span>
            </div>

            <!-- Barra de Resumo do Pedido -->
            <div class="pdp-order-bar" id="pdp-order-bar" style="display: none;">
              <span id="pdp-order-bar-text"></span>
              <div class="pdp-order-bar-actions">
                <button type="button" class="pdp-order-bar-btn" id="pdp-view-order-btn">Ver Meu Pedido →</button>
              </div>
            </div>
          </div>
        </div>

        <div class="pdp-trust-strip pdp-filament-trust-strip">
          <div class="pdp-trust-item">
            <strong>✓ Alta Precisão</strong>
            <span>Sem bolhas e sem emaranhados</span>
          </div>
          <div class="pdp-trust-item">
            <strong>✓ Estoque Local</strong>
            <span>Av. Portugal, 6759 • Umuarama</span>
          </div>
          <div class="pdp-trust-item">
            <strong>✓ Suporte Loja SJ</strong>
            <span>WhatsApp (44) 99135-1318</span>
          </div>
        </div>
      ` : `
        <!-- Grade Principal de 2 Colunas (Galeria Esquerda + Configurador Direita) -->
        <div class="pdp-main-grid ${item.categoria === "impressoras" ? "is-printer-pdp" : ""}">

        <!-- COLUNA ESQUERDA: GALERIA CLEAN -->
        <div class="pdp-gallery-col">
          <div class="pdp-gallery-stage ${temGaleriaPdp ? "has-thumbs" : ""}">
            ${thumbsHtml}
            <div class="pdp-main-image-box ${temGaleriaPdp ? "pdp-gallery-zoom-box" : ""}" id="pdp-main-image-box">
              ${item.categoria === "impressoras" ? "" : `<span class="pdp-origin-badge">Pronta Entrega • Umuarama PR</span>`}
              ${codAtual
        ? `<span class="pdp-cod-floating" id="pdp-gallery-cod">${escaparHtml(codAtual)}</span>`
        : ""
      }
              ${temGaleriaPdp
        ? `
                <button type="button" class="pdp-gallery-nav prev" id="pdp-gallery-prev" aria-label="Foto anterior">‹</button>
                <button type="button" class="pdp-gallery-nav next" id="pdp-gallery-next" aria-label="Próxima foto">›</button>
                <span class="pdp-gallery-counter" id="pdp-gallery-counter">1 / ${galeriaPdp.length}</span>
              `
        : ""
      }
              <img
                src="${escaparHtml(imgPrincipalGaleria)}"
                alt="${escaparHtml(tituloPagina)}"
                id="pdp-main-img"
                class="${item.tipoFilamento ? "cover-img" : ""}"
                style="filter: ${filtroPrincipal};"
                onerror="this.onerror=null; this.src='assets/produtos/pla-maxprint.jpg';"
              />
            </div>
          </div>
          ${temGaleriaPdp ? `<p class="pdp-gallery-hint">Clique na imagem para ampliar</p>` : ""}

          <div class="pdp-trust-strip">
            <div class="pdp-trust-item">
              <strong>✓ Alta Precisão</strong>
              <span>Sem bolhas e sem emaranhados</span>
            </div>
            <div class="pdp-trust-item">
              <strong>✓ Estoque Local</strong>
              <span>Av. Portugal, 6759 • Umuarama</span>
            </div>
            <div class="pdp-trust-item">
              <strong>✓ Suporte Loja SJ</strong>
              <span>WhatsApp (44) 99135-1318</span>
            </div>
          </div>
        </div>

        <!-- COLUNA DIREITA: CONFIGURADOR -->
        <div class="pdp-info-col">
          ${item.categoria === "impressoras" && item.tagDestaque
        ? `<div class="pdp-printer-top-badge-row"><span class="printer-card-pill-badge is-inline">${escaparHtml(item.tagDestaque)}</span></div>`
        : ""
      }
          <div class="pdp-meta-row">
            <span class="pdp-brand-badge">${marcaAtual === "MaxPrint" ? "Masterprint" : marcaAtual}</span>
            <span class="pdp-stock-status" id="pdp-stock-status-badge">● Em estoque para envio / retirada</span>
          </div>

          <h1 class="pdp-title">${tituloPagina}</h1>
          ${item.categoria === "pecas" ? `
            <div class="pdp-peca-meta-box">
              <span class="pdp-peca-area-tag">📍 Área: ${escaparHtml(item.area || "Componente Original")}</span>
              <span class="pdp-peca-compat-tag">⚙️ Compatível com: ${escaparHtml(item.compatibilidade || item.select2Opcoes?.[0] || "Bambu Lab")}</span>
            </div>
            <div class="pdp-peca-funcao-block">
              <span class="pdp-peca-funcao-lbl">Para que serve esta peça:</span>
              <p class="pdp-peca-funcao-desc">${escaparHtml(item.paraQueServe || item.subtitulo || "")}</p>
            </div>
          ` : `
            <p class="pdp-subtitle">${item.subtitulo}</p>
          `}

          <!-- Bloco de Preço -->
          ${item.categoria === "pecas" ? `
            <div class="pdp-price-card pdp-price-card-peca">
              <div class="pdp-price-main-row">
                <span class="pdp-price-label">DISPONIBILIDADE</span>
                <strong class="pdp-price-value" style="font-size:1.22rem; color:var(--sj-orange);">Sob Consulta de Estoque</strong>
              </div>
              <div class="pdp-price-sub-row">Peça para reposição e upgrade • Consulte pronta entrega no WhatsApp</div>
            </div>
          ` : `
          <div class="pdp-price-card">
            <div class="pdp-price-main-row">
              <span class="pdp-price-label" id="pdp-price-label">${item.tipoFilamento ? "1 KG" : (Number(item.precoVistaValor || 0) > 0 ? "À VISTA" : "DISPONIBILIDADE")}</span>
              <strong class="pdp-price-value" id="pdp-price-val">${precoTextoAtual}</strong>
              ${codAtual
        ? `<span class="pdp-cod-pill" id="pdp-info-cod">${codAtual}</span>`
        : ""
      }
            </div>
            ${item.precoParcelado
        ? `<div class="pdp-price-sub-row" id="pdp-price-sub-row">${item.precoParcelado}</div>`
        : ""
      }
          </div>
          `}

          <!-- Seletores Interativos -->
          ${seletor2Html}
          ${seletor1Html}

          <!-- Quantidade + Botões de Ação -->
          <div class="pdp-actions-block">
            <div class="pdp-qty-and-add">
              <div class="pdp-qty-stepper" aria-label="Quantidade">
                <button type="button" id="pdp-qty-dec" aria-label="Diminuir">−</button>
                <input type="number" id="pdp-qty-input" value="1" min="1" max="99" readonly aria-label="Quantidade selecionada" />
                <button type="button" id="pdp-qty-inc" aria-label="Aumentar">+</button>
              </div>

              <button type="button" class="pdp-btn-add" id="pdp-btn-add">
                ${item.categoria === "pecas" ? "Adicionar ao Carrinho" : `Adicionar ao Carrinho ${precoUnitarioAtual > 0 ? `— ${formatarMoedaBR(precoUnitarioAtual)}` : ""}`}
              </button>
              <button
                type="button"
                id="pdp-btn-fav"
                class="btn-sj-pdp-fav ${isFavorito(corAtiva ? resolverIdCorBanco(corAtiva, obterChavePaletaPorChave(item.usaCoresDinamicas, marcaAtual === "Bambu Lab"), idxCorAtiva) : item.id) ? "active" : ""}"
                data-toggle-fav="${escaparHtml(corAtiva ? resolverIdCorBanco(corAtiva, obterChavePaletaPorChave(item.usaCoresDinamicas, marcaAtual === "Bambu Lab"), idxCorAtiva) : item.id)}"
                title="Favoritar este item"
                style="padding: 12px 14px; border-radius: 12px; border: 1.5px solid #cbd5e1; background: #fff; cursor: pointer; display: inline-flex; align-items: center; justify-content: center;"
              >
                ❤️
              </button>
            </div>

            <div class="pdp-secondary-actions-row">
              <button type="button" class="pdp-btn-whatsapp-now" id="pdp-btn-buy-now" style="display:inline-flex; align-items:center; justify-content:center; gap:7px;">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
                <span>${item.categoria === "pecas" ? "Consultar Peça no WhatsApp" : "Comprar Agora pelo WhatsApp"}</span>
              </button>
              ${item.categoria === "impressoras"
        ? `<button type="button" class="btn-compare-printers-pill pdp-compare-btn" data-open-printer-compare="1">⚖️ Comparar Impressoras</button>`
        : ""
      }
            </div>
          </div>

          <!-- Barra de Resumo do Pedido (aparece quando há itens no pedido) -->
          <div class="pdp-order-bar" id="pdp-order-bar" style="display: none;">
            <span id="pdp-order-bar-text"></span>
            <div class="pdp-order-bar-actions">
              <button type="button" class="pdp-order-bar-btn" id="pdp-view-order-btn">Ver Meu Pedido →</button>
            </div>
          </div>
        </div>
      </div>
      `}

      <!-- BARRA FIXA DE COMPRA RÁPIDA NO CELULAR DENTRO DA PÁGINA DO PRODUTO -->
      <div class="pdp-mobile-sticky-bar" id="pdp-mobile-sticky-bar">
        <div class="pdp-sticky-left">
          <span class="pdp-sticky-color-dot" id="pdp-sticky-dot" style="background: ${corAtiva ? corAtiva.hex : "#F04E23"};"></span>
          <div class="pdp-sticky-meta">
            <strong id="pdp-sticky-title">${corAtiva ? `${corAtiva.nome} (CÓD. ${corAtiva.cod})` : tituloPagina}</strong>
            <span id="pdp-sticky-price">${precoTextoAtual}</span>
          </div>
        </div>
        <button type="button" class="pdp-sticky-add-btn" id="pdp-sticky-add-btn">
          + Adicionar
        </button>
      </div>

      <!-- ABAIXO DA DOBRA: ABAS ACESSÍVEIS -->
      ${(item.descricao || (Array.isArray(item.destaques) && item.destaques.length > 0) || (Array.isArray(item.naCaixa) && item.naCaixa.length > 0)) ? `
      <section class="pdp-specs-section sj-pdp-tabs-section" aria-label="Informações detalhadas do produto">
        <div class="sj-pdp-tablist" role="tablist" aria-label="Detalhes do produto">
          <button type="button" class="sj-pdp-tab-btn active" role="tab" id="pdp-tab-btn-desc" data-tab-panel="pdp-panel-desc" aria-selected="true" tabindex="0">Descrição</button>
          <button type="button" class="sj-pdp-tab-btn" role="tab" id="pdp-tab-btn-destaques" data-tab-panel="pdp-panel-destaques" aria-selected="false" tabindex="-1">Destaques</button>
          <button type="button" class="sj-pdp-tab-btn" role="tab" id="pdp-tab-btn-caixa" data-tab-panel="pdp-panel-caixa" aria-selected="false" tabindex="-1">O que vem na caixa</button>
          <button type="button" class="sj-pdp-tab-btn" role="tab" id="pdp-tab-btn-spec" data-tab-panel="pdp-panel-spec" aria-selected="false" tabindex="-1">Ficha técnica</button>
        </div>

        <div class="sj-pdp-tabpanel" role="tabpanel" id="pdp-panel-desc" aria-labelledby="pdp-tab-btn-desc">
          <div class="sj-pdp-tab-inner">
            <h3 class="sj-pdp-desc-heading">${escaparHtml(tituloPagina)}</h3>
            <div class="sj-pdp-rich-desc">
              ${String(item.descricao || item.subtitulo || "")
          .split(/\n\s*\n/)
          .filter((p) => p.trim())
          .map((p) => `<p>${escaparHtml(p.trim())}</p>`)
          .join("")}
            </div>
            ${Array.isArray(item.destaques) && item.destaques.length > 0 ? `
              <h4 class="sj-pdp-desc-subhead">Principais Benefícios</h4>
              <ul class="sj-pdp-desc-inline-list">
                ${item.destaques.map((d) => `<li>${escaparHtml(d)}</li>`).join("")}
              </ul>
            ` : ""}
            <div class="pdp-metrics-grid">
              ${metricasRapidas.map((m) => `
                <div class="pdp-metric-box">
                  <span>${escaparHtml(m.label)}</span>
                  <strong>${escaparHtml(m.val)}</strong>
                </div>
              `).join("")}
            </div>
          </div>
        </div>

        <div class="sj-pdp-tabpanel" role="tabpanel" id="pdp-panel-destaques" aria-labelledby="pdp-tab-btn-destaques" hidden>
          <div class="sj-pdp-tab-inner">
            <ul class="sj-pdp-bullet-list">
              ${(Array.isArray(item.destaques) ? item.destaques : []).map((d) => `<li>${escaparHtml(d)}</li>`).join("")}
            </ul>
          </div>
        </div>

        <div class="sj-pdp-tabpanel" role="tabpanel" id="pdp-panel-caixa" aria-labelledby="pdp-tab-btn-caixa" hidden>
          <div class="sj-pdp-tab-inner">
            <ul class="sj-pdp-box-list">
              ${(Array.isArray(item.naCaixa) ? item.naCaixa : []).map((c) => `<li>${escaparHtml(c)}</li>`).join("")}
            </ul>
          </div>
        </div>

        <div class="sj-pdp-tabpanel" role="tabpanel" id="pdp-panel-spec" aria-labelledby="pdp-tab-btn-spec" hidden>
          <div class="sj-pdp-tab-inner">
            <div class="pdp-spec-table-wrap">
              <table class="pdp-spec-table">
                <tbody>
                  ${fichasEntries.map(([k, v]) => `<tr><th>${escaparHtml(k)}</th><td>${escaparHtml(v)}</td></tr>`).join("")}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
      ` : `
      <section class="pdp-specs-section sj-pdp-tabs-section" aria-label="Informações detalhadas do produto">
        <div class="sj-pdp-tablist" role="tablist" aria-label="Detalhes do produto">
          <button type="button" class="sj-pdp-tab-btn active" role="tab" id="pdp-tab-btn-desc" data-tab-panel="pdp-panel-desc" aria-selected="true" tabindex="0">Descrição</button>
          <button type="button" class="sj-pdp-tab-btn" role="tab" id="pdp-tab-btn-spec" data-tab-panel="pdp-panel-spec" aria-selected="false" tabindex="-1">Especificações</button>
          <button type="button" class="sj-pdp-tab-btn" role="tab" id="pdp-tab-btn-comp" data-tab-panel="pdp-panel-comp" aria-selected="false" tabindex="-1">Compatibilidade</button>
        </div>

        <div class="sj-pdp-tabpanel" role="tabpanel" id="pdp-panel-desc" aria-labelledby="pdp-tab-btn-desc">
          <div class="sj-pdp-tab-inner">
            <p class="sj-pdp-desc-lead">${escaparHtml(item.paraQueServe || item.subtitulo || "Produto original com garantia e suporte técnico da Loja SJ 3D em Umuarama.")}</p>
            <div class="pdp-metrics-grid">
              ${metricasRapidas.map((m) => `
                <div class="pdp-metric-box">
                  <span>${escaparHtml(m.label)}</span>
                  <strong>${escaparHtml(m.val)}</strong>
                </div>
              `).join("")}
            </div>
          </div>
        </div>

        <div class="sj-pdp-tabpanel" role="tabpanel" id="pdp-panel-spec" aria-labelledby="pdp-tab-btn-spec" hidden>
          <div class="sj-pdp-tab-inner">
            <div class="pdp-spec-table-wrap">
              <table class="pdp-spec-table">
                <tbody>
                  ${fichasEntries.map(([k, v]) => `<tr><th>${escaparHtml(k)}</th><td>${escaparHtml(v)}</td></tr>`).join("")}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div class="sj-pdp-tabpanel" role="tabpanel" id="pdp-panel-comp" aria-labelledby="pdp-tab-btn-comp" hidden>
          <div class="sj-pdp-tab-inner">
            <div class="sj-pdp-compat-box">
              <strong>Compatibilidade e Suporte</strong>
              <p>${item.tipoFilamento
          ? (isBambu
            ? "Compatível nativamente com Bambu Lab AMS, AMS Lite e AMS 2 Pro via leitura RFID automática (1,75 mm), além de funcionar normalmente em outras impressoras FDM."
            : "Diâmetro universal de 1,75 mm compatível com Bambu Lab A1 / A1 Mini / P1 / X1 / P2S, Creality, Anycubic, Prusa, Flashforge, Snapmaker e demais impressoras FDM.")
          : escaparHtml(item.compatibilidade || item.fichaTecnica?.["Compatibilidade"] || "Atendimento técnico, retirada na loja e entrega em Umuarama — PR (Av. Portugal, 6759).")}</p>
            </div>
          </div>
        </div>
      </section>
      `}

      ${(() => {
        const relacionadosExibir = relacionados.length > 0
          ? relacionados
          : (window.SITE_DATA.catalogo || [])
            .filter((i) => i.id !== item.id && (i.categoria === item.categoria || i.categoria === "pecas"))
            .slice(0, 3);
        if (relacionadosExibir.length === 0) return "";
        return `
          <div class="pdp-related-section ${item.categoria === "impressoras" ? "is-printer-related" : ""}">
            <div class="category-section-header">
              <h2>${item.categoria === "impressoras" ? "Produtos relacionados" : "Você também pode gostar"}</h2>
              <button type="button" class="pdp-back-btn" id="pdp-see-all-btn">Ver todos →</button>
            </div>
            <div class="combo-products-row ${item.categoria === "impressoras" ? "is-printer-related-grid" : ""}">
              ${relacionadosExibir.map((rel) => gerarCardHTML(rel)).join("")}
            </div>
          </div>
        `;
      })()}
    `;

    // Exibe a Página do Produto e oculta a Capa e a Grade Principal
    const homeView = document.getElementById("home-landing-view");
    if (homeView) homeView.style.display = "none";
    gridView.style.display = "none";
    pdpView.style.display = "block";
    atualizarCaixaLateral();
    atualizarMiniResumoNaPaginaProduto();
    window.scrollTo({ top: 0, behavior: "smooth" });

    // Função interna para atualizar preço, foto e textos ao trocar cor, condição ou quantidade na PDP
    function sincronizarEstadoPDP() {
      let precoUnit = corAtiva
        ? Number(corAtiva.valor || 0)
        : Number(item.precoVistaValor || 0);
      let precoTxt = corAtiva?.preco || item.precoVista || "";
      let labelPrecoTopo = item.tipoFilamento ? "1 KG" : "À VISTA";
      let subPrecoTxt = item.precoParcelado || "";

      if (item.categoria === "impressoras") {
        const dadosImp = extrairDadosParcelamentoImpressora(item);
        if (String(opcao1Ativa).toLowerCase().includes("10x")) {
          labelPrecoTopo = "PARCELADO";
          precoTxt = dadosImp.parceladoMain;
          subPrecoTxt = dadosImp.parceladoSub;
          if (dadosImp.parceladoValorTotal > 0) {
            precoUnit = dadosImp.parceladoValorTotal;
          }
        } else {
          labelPrecoTopo = "À VISTA";
          precoTxt = dadosImp.vistaTexto;
          subPrecoTxt = dadosImp.vistaSub;
          precoUnit = dadosImp.vistaValor;
        }
      }

      const codTxt = corAtiva?.cod ? `CÓD. ${corAtiva.cod}` : "";

      const mainImg = document.getElementById("pdp-main-img");
      if (mainImg && corAtiva) {
        if (corAtiva.usaFotoCatalogoDireta && corAtiva.imgCatalogo) {
          mainImg.src = corAtiva.imgCatalogo;
          mainImg.style.filter = "none";
        } else {
          mainImg.src = imagemBase;
          mainImg.style.filter = corAtiva.filtroCss || "none";
        }
      }

      const cornerSample = document.getElementById("pdp-corner-sample");
      if (cornerSample && corAtiva?.imgCatalogo) {
        cornerSample.src = corAtiva.imgCatalogo;
      }

      const thumbRoloImg = document.getElementById("pdp-thumb-rolo-img");
      if (thumbRoloImg && corAtiva) {
        thumbRoloImg.style.filter = corAtiva.usaFotoCatalogoDireta
          ? "none"
          : corAtiva.filtroCss || "none";
      }

      const thumbCatImg = document.getElementById("pdp-thumb-cat-img");
      if (thumbCatImg && corAtiva?.imgCatalogo) {
        thumbCatImg.src = corAtiva.imgCatalogo;
      }

      const priceLblEl = document.getElementById("pdp-price-label");
      if (priceLblEl) priceLblEl.textContent = labelPrecoTopo;

      const priceValEl = document.getElementById("pdp-price-val");
      if (priceValEl && precoTxt) priceValEl.textContent = precoTxt;

      const priceSubEl = document.getElementById("pdp-price-sub-row");
      if (priceSubEl) priceSubEl.textContent = subPrecoTxt;

      const galleryCodEl = document.getElementById("pdp-gallery-cod");
      if (galleryCodEl && codTxt) galleryCodEl.textContent = codTxt;

      const infoCodEl = document.getElementById("pdp-info-cod");
      if (infoCodEl && codTxt) infoCodEl.textContent = codTxt;

      const colorLabelEl = document.getElementById("pdp-color-name-label");
      if (colorLabelEl && corAtiva) {
        colorLabelEl.textContent = item.tipoFilamento ? corAtiva.nome : `${corAtiva.nome} — CÓD. ${corAtiva.cod} (${corAtiva.preco})`;
      }

      const showcaseColorEl = document.getElementById("pdp-showcase-color-name");
      if (showcaseColorEl && corAtiva) {
        showcaseColorEl.textContent = corAtiva.nome;
      }

      const dotIndicatorEl = document.getElementById("pdp-color-dot-indicator");
      if (dotIndicatorEl && corAtiva) {
        dotIndicatorEl.style.backgroundColor = corAtiva.hex;
      }

      const pdpFavBtn = document.getElementById("pdp-btn-fav");
      if (pdpFavBtn) {
        const targetFavId = corAtiva
          ? resolverIdCorBanco(
            corAtiva,
            obterChavePaletaPorChave(item.usaCoresDinamicas, marcaAtual === "Bambu Lab"),
            idxCorAtiva
          )
          : item.id;
        pdpFavBtn.dataset.toggleFav = targetFavId;
        pdpFavBtn.classList.toggle("active", isFavorito(targetFavId));
      }

      const addBtnEl = document.getElementById("pdp-btn-add");
      const stickyAddBtnEl = document.getElementById("pdp-sticky-add-btn");
      const pdpStockBadgeEl = document.getElementById("pdp-stock-status-badge");
      const statusEstoquePdp =
        (corAtiva && corAtiva.estoqueStatus) || item.estoqueStatus || "disponivel";

      if (pdpStockBadgeEl) {
        if (item.tipoFilamento) {
          pdpStockBadgeEl.className = `pdp-showcase-stock-pill pdp-stock-status status-${statusEstoquePdp}`;
          if (statusEstoquePdp === "esgotado") {
            pdpStockBadgeEl.textContent = "🔴 Esgotado";
          } else if (statusEstoquePdp === "poucas_unidades") {
            pdpStockBadgeEl.textContent = "🟠 Poucas unidades";
          } else {
            pdpStockBadgeEl.textContent = "● Alto estoque";
          }
        } else {
          pdpStockBadgeEl.className = `pdp-stock-status status-${statusEstoquePdp}`;
          if (statusEstoquePdp === "esgotado") {
            pdpStockBadgeEl.textContent = "🔴 Esgotado no momento — Consulte previsão no WhatsApp";
          } else if (statusEstoquePdp === "poucas_unidades") {
            pdpStockBadgeEl.textContent = "🟠 Poucas unidades — Últimas peças em estoque!";
          } else {
            pdpStockBadgeEl.textContent = "● Em estoque para envio / retirada";
          }
        }
      }

      const addBtnPriceEl = document.getElementById("pdp-btn-add-price");
      if (addBtnEl) {
        if (statusEstoquePdp === "esgotado") {
          addBtnEl.disabled = true;
          addBtnEl.classList.add("btn-out-of-stock");
          addBtnEl.textContent = "🔴 Esgotado no Momento";
        } else {
          addBtnEl.disabled = false;
          addBtnEl.classList.remove("btn-out-of-stock");
          if (addBtnPriceEl) {
            addBtnPriceEl.textContent = precoUnit > 0 ? formatarMoedaBR(precoUnit * qtdAtiva) : precoTxt;
          } else {
            addBtnEl.textContent =
              precoUnit > 0
                ? `Adicionar ao Pedido — ${formatarMoedaBR(precoUnit * qtdAtiva)}`
                : "Adicionar ao Pedido";
          }
        }
      }

      if (stickyAddBtnEl) {
        if (statusEstoquePdp === "esgotado") {
          stickyAddBtnEl.disabled = true;
          stickyAddBtnEl.classList.add("btn-out-of-stock");
          stickyAddBtnEl.textContent = "🔴 Esgotado";
        } else {
          stickyAddBtnEl.disabled = false;
          stickyAddBtnEl.classList.remove("btn-out-of-stock");
          stickyAddBtnEl.textContent = "+ Adicionar";
        }
      }

      // Sincroniza a Barra Fixa Mobile (Sticky Bar) da PDP
      const stickyDotEl = document.getElementById("pdp-sticky-dot");
      const stickyTitleEl = document.getElementById("pdp-sticky-title");
      const stickyPriceEl = document.getElementById("pdp-sticky-price");
      if (stickyDotEl && corAtiva) {
        stickyDotEl.style.backgroundColor = corAtiva.hex;
      }
      if (stickyTitleEl) {
        stickyTitleEl.textContent = corAtiva
          ? `${corAtiva.nome} (CÓD. ${corAtiva.cod})`
          : `${tituloPagina}${opcao1Ativa ? ` • ${opcao1Ativa}` : ""}`;
      }
      if (stickyPriceEl) {
        stickyPriceEl.textContent =
          precoUnit > 0 && qtdAtiva > 1
            ? `${qtdAtiva}x • ${formatarMoedaBR(precoUnit * qtdAtiva)}`
            : precoTxt;
      }

      // Destaca a bolinha ativa
      pdpView.querySelectorAll(".pdp-swatch-circle").forEach((b) => {
        b.classList.toggle("active", Number(b.dataset.pdpColorIdx) === idxCorAtiva);
      });

      const dropEl = document.getElementById("pdp-color-dropdown");
      if (dropEl && Number(dropEl.value) !== idxCorAtiva) {
        dropEl.value = String(idxCorAtiva);
      }
    }

    sincronizarEstadoPDP();

    // Eventos de Voltar ao Catálogo e Ver Pedido na Gaveta
    document.getElementById("pdp-back-btn")?.addEventListener("click", () => fecharPaginaProduto(false));
    document.getElementById("pdp-bc-home")?.addEventListener("click", () => fecharPaginaProduto(false));
    document.getElementById("pdp-bc-cat")?.addEventListener("click", () => fecharPaginaProduto(false));
    document.getElementById("pdp-see-all-btn")?.addEventListener("click", () => fecharPaginaProduto(false));
    document.getElementById("pdp-view-order-btn")?.addEventListener("click", () => abrirGavetaPedido());

    // Alternar entre Marcas (Masterprint vs Bambu Lab) na PDP
    pdpView.querySelectorAll("[data-pdp-switch-brand]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const marca = btn.dataset.pdpSwitchBrand;
        if (marca === "Bambu Lab") {
          abrirPaginaProduto("fil-pla-bambulab");
        } else {
          abrirPaginaProduto("fil-pla-maxprint");
        }
      });
    });

    // Alternar entre materiais/tipos de filamento na PDP
    pdpView.querySelectorAll("[data-pdp-switch-item]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const novoId = btn.dataset.pdpSwitchItem;
        if (novoId && novoId !== item.id) {
          abrirPaginaProduto(novoId);
        }
      });
    });

    // Alternar entre as miniaturas (Rolo + Peça vs Peça Oficial do Catálogo)
    pdpView.querySelectorAll("[data-pdp-thumb-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        pdpView.querySelectorAll("[data-pdp-thumb-mode]").forEach((b) => b.classList.toggle("active", b === btn));
        const mode = btn.dataset.pdpThumbMode;
        const mainImg = document.getElementById("pdp-main-img");
        if (!mainImg || !corAtiva) return;

        if (mode === "catalogo" && corAtiva.imgCatalogo) {
          mainImg.src = corAtiva.imgCatalogo;
          mainImg.style.filter = "none";
        } else {
          sincronizarEstadoPDP();
        }
      });
    });

    // Clique nas pílulas do Seletor 1 (Apresentação / Condição)
    pdpView.querySelectorAll("[data-pdp-sel1]").forEach((btn) => {
      btn.addEventListener("click", () => {
        opcao1Ativa = btn.dataset.pdpSel1;
        const lbl = document.getElementById("pdp-sel1-label");
        if (lbl) lbl.textContent = opcao1Ativa;
        pdpView.querySelectorAll("[data-pdp-sel1]").forEach((b) => b.classList.toggle("active", b === btn));

        // Se for Bambu Lab e clicou em Refil vs Carretel, sincroniza a cor correspondente
        if (item.tipoFilamento && listaCores) {
          if (opcao1Ativa.includes("Refil")) {
            const idxRefil = listaCores.findIndex((c) => (c.nome || "").toLowerCase().includes("refil"));
            if (idxRefil >= 0) {
              idxCorAtiva = idxRefil;
              corAtiva = listaCores[idxCorAtiva];
            }
          } else if (opcao1Ativa.includes("Carretel") && (corAtiva?.nome || "").toLowerCase().includes("refil")) {
            idxCorAtiva = 0;
            corAtiva = listaCores[0];
          }
        }
        sincronizarEstadoPDP();
      });
    });

    // Clique nas pílulas do Seletor 2 (para Impressoras, Peças e Manutenção)
    pdpView.querySelectorAll("[data-pdp-sel2]").forEach((btn) => {
      btn.addEventListener("click", () => {
        opcao2Ativa = btn.dataset.pdpSel2;
        const lbl = document.getElementById("pdp-sel2-label");
        if (lbl) lbl.textContent = opcao2Ativa;
        pdpView.querySelectorAll("[data-pdp-sel2]").forEach((b) => b.classList.toggle("active", b === btn));
        sincronizarEstadoPDP();
      });
    });

    // Interação com a troca de diâmetro em Peças (Hotends Bambu Lab 0.2, 0.4, 0.6, 0.8 mm)
    if (item.variantesDiametro && item.variantesDiametro.length > 0) {
      pdpView.querySelectorAll("[data-pdp-diam-btn]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const diam = btn.dataset.pdpDiamBtn;
          const v = item.variantesDiametro.find((x) => x.diametro === diam);
          if (!v) return;

          varDiamAtiva = v;
          opcao1Ativa = v.diametro;
          opcao2Ativa = v.material;

          pdpView.querySelectorAll("[data-pdp-diam-btn]").forEach((b) => {
            b.classList.toggle("active", b === btn);
          });

          const mainImg = document.getElementById("pdp-main-img");
          if (mainImg && v.imagem) {
            mainImg.src = v.imagem;
            mainImg.style.filter = "none";
          }

          const activeTitleEl = document.getElementById("pdp-diam-active-title");
          if (activeTitleEl) {
            activeTitleEl.textContent = `${v.diametro} — ${v.material}`;
          }

          const instDiamLbl = document.getElementById("pdp-inst-diam-label");
          if (instDiamLbl) instDiamLbl.textContent = v.diametro;

          const instMatLbl = document.getElementById("pdp-inst-mat-label");
          if (instMatLbl) instMatLbl.textContent = v.material;

          const instTxtEl = document.getElementById("pdp-inst-text");
          if (instTxtEl) instTxtEl.textContent = v.instrucao;

          sincronizarEstadoPDP();
        });
      });
    }

    // Interação com as bolinhas circulares de cor: Hover instantâneo e Clique
    const colorLabelEl = document.getElementById("pdp-color-name-label");
    const dotIndicatorEl = document.getElementById("pdp-color-dot-indicator");
    const swatchesGrid = document.getElementById("pdp-swatches-grid");

    pdpView.querySelectorAll("[data-pdp-color-idx]").forEach((swatchBtn) => {
      // Ao passar o mouse em cima da cor -> mostra o nome, CÓD. e preço na hora!
      swatchBtn.addEventListener("mouseenter", () => {
        const nome = swatchBtn.dataset.nome;
        const cod = swatchBtn.dataset.cod;
        const preco = swatchBtn.dataset.preco;
        const hex = swatchBtn.dataset.hex;
        if (colorLabelEl && nome) {
          colorLabelEl.textContent = item.tipoFilamento ? nome : `${nome} — CÓD. ${cod} (${preco})`;
        }
        const showcaseColorEl = document.getElementById("pdp-showcase-color-name");
        if (showcaseColorEl && nome) {
          showcaseColorEl.textContent = nome;
        }
        if (dotIndicatorEl && hex) {
          dotIndicatorEl.style.backgroundColor = hex;
        }
      });

      // Ao clicar -> seleciona a cor permanentemente
      swatchBtn.addEventListener("click", () => {
        idxCorAtiva = Number(swatchBtn.dataset.pdpColorIdx);
        corAtiva = listaCores[idxCorAtiva];
        sincronizarEstadoPDP();
      });
    });

    // Ao tirar o mouse da grade de cores -> restaura para a cor ativa selecionada
    swatchesGrid?.addEventListener("mouseleave", () => {
      if (corAtiva) {
        if (colorLabelEl) {
          colorLabelEl.textContent = item.tipoFilamento ? corAtiva.nome : `${corAtiva.nome} — CÓD. ${corAtiva.cod} (${corAtiva.preco})`;
        }
        const showcaseColorEl = document.getElementById("pdp-showcase-color-name");
        if (showcaseColorEl) {
          showcaseColorEl.textContent = corAtiva.nome;
        }
        if (dotIndicatorEl) {
          dotIndicatorEl.style.backgroundColor = corAtiva.hex;
        }
      }
    });

    // Mudança no dropdown de cor da PDP
    document.getElementById("pdp-color-dropdown")?.addEventListener("change", (e) => {
      idxCorAtiva = Number(e.target.value);
      corAtiva = listaCores[idxCorAtiva];
      sincronizarEstadoPDP();
    });

    // Controle de Quantidade (- 1 +)
    const qtyInput = document.getElementById("pdp-qty-input");
    document.getElementById("pdp-qty-dec")?.addEventListener("click", () => {
      if (qtdAtiva > 1) {
        qtdAtiva -= 1;
        if (qtyInput) qtyInput.value = String(qtdAtiva);
        sincronizarEstadoPDP();
      }
    });
    document.getElementById("pdp-qty-inc")?.addEventListener("click", () => {
      qtdAtiva += 1;
      if (qtyInput) qtyInput.value = String(qtdAtiva);
      sincronizarEstadoPDP();
    });

    // Botão Primário e Botão Sticky Mobile: Adicionar ao Pedido
    const addBtn = document.getElementById("pdp-btn-add");
    const stickyAddBtn = document.getElementById("pdp-sticky-add-btn");
    const dispararAdicaoPDP = (botaoRef) => {
      adicionarItemNaCaixa(item.id, botaoRef, {
        marca: marcaAtual,
        detalhe1: opcao1Ativa,
        detalhe2: opcao2Ativa,
        corObj: corAtiva,
        qtd: qtdAtiva
      });
    };
    addBtn?.addEventListener("click", () => dispararAdicaoPDP(addBtn));
    stickyAddBtn?.addEventListener("click", () => dispararAdicaoPDP(stickyAddBtn));

    // Botão Secundário: Comprar Agora pelo WhatsApp
    document.getElementById("pdp-btn-buy-now")?.addEventListener("click", () => {
      const { whatsapp } = window.SITE_DATA.loja;

      if (item.categoria === "pecas") {
        const diamMsg = item.variantesDiametro
          ? `\n• *Diâmetro do Bico:* ${opcao1Ativa} (${opcao2Ativa})`
          : `\n• *Opção / Modelo:* ${opcao1Ativa || opcao2Ativa || "Padrão"}`;
        const msgPeca = encodeURIComponent(
          `Olá *Loja SJ 3D*! Gostaria de consultar a disponibilidade e valores da peça:\n\n` +
          `• *Peça:* ${tituloPagina}${diamMsg}\n\n` +
          `Vocês têm a pronta entrega na loja de Umuarama?`
        );
        window.open(`https://wa.me/${whatsapp}?text=${msgPeca}`, "_blank");
        return;
      }

      const precoUnit = corAtiva
        ? Number(corAtiva.valor || 0)
        : Number(item.precoVistaValor || 0);
      const detalheCorOuOpcao = corAtiva
        ? `${corAtiva.nome} (CÓD. ${corAtiva.cod} — ${corAtiva.preco})`
        : opcao2Ativa;
      const subtotalStr =
        precoUnit > 0 ? `\n*Valor Total:* ${formatarMoedaBR(precoUnit * qtdAtiva)}` : "";

      const msg = encodeURIComponent(
        `Olá *Loja SJ 3D*! Estou na página do produto e quero pedir:\n\n` +
        `• *${qtdAtiva}x ${tituloPagina}*\n` +
        `• *Opção:* ${opcao1Ativa}\n` +
        `• *Escolha / Cor:* ${detalheCorOuOpcao}${subtotalStr}\n\n` +
        `Pode confirmar a disponibilidade para mim?`
      );
      window.open(`https://wa.me/${whatsapp}?text=${msg}`, "_blank");
    });

    // Atalho rápido Admin na página de detalhes do produto
    document.getElementById("pdp-admin-edit-btn")?.addEventListener("click", () => {
      abrirPainelAdminCms("produtos", item.id);
    });

    // Abas acessíveis abaixo da dobra (Descrição / Especificações / Compatibilidade)
    const pdpTabBtns = Array.from(pdpView.querySelectorAll(".sj-pdp-tab-btn[role='tab']"));
    function ativarPdpTab(tabEl, focusTab) {
      pdpTabBtns.forEach((b) => {
        const ativo = b === tabEl;
        b.classList.toggle("active", ativo);
        b.setAttribute("aria-selected", ativo ? "true" : "false");
        b.setAttribute("tabindex", ativo ? "0" : "-1");
        const panelId = b.getAttribute("data-tab-panel");
        const panel = panelId ? document.getElementById(panelId) : null;
        if (panel) panel.hidden = !ativo;
      });
      if (focusTab && tabEl) tabEl.focus();
    }
    pdpTabBtns.forEach((btn, idx) => {
      btn.addEventListener("click", () => ativarPdpTab(btn, false));
      btn.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight") {
          e.preventDefault();
          ativarPdpTab(pdpTabBtns[(idx + 1) % pdpTabBtns.length], true);
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          ativarPdpTab(pdpTabBtns[(idx - 1 + pdpTabBtns.length) % pdpTabBtns.length], true);
        }
      });
    });

    // Galeria interativa da PDP (miniaturas, setas, swipe no celular, hover zoom no desktop e lightbox tela cheia)
    if (temGaleriaPdp) {
      let idxFotoAtiva = 0;
      const mainImgBox = document.getElementById("pdp-main-image-box");
      const mainImgEl = document.getElementById("pdp-main-img");
      const counterEl = document.getElementById("pdp-gallery-counter");
      const thumbBtns = Array.from(pdpView.querySelectorAll("[data-pdp-gallery-idx]"));

      function atualizarFotoGaleria(novoIdx) {
        idxFotoAtiva = (novoIdx + galeriaPdp.length) % galeriaPdp.length;
        if (mainImgEl) {
          mainImgEl.src = galeriaPdp[idxFotoAtiva];
          mainImgEl.style.transform = "";
          mainImgEl.style.transformOrigin = "";
        }
        if (counterEl) {
          counterEl.textContent = `${idxFotoAtiva + 1} / ${galeriaPdp.length}`;
        }
        thumbBtns.forEach((btn, i) => {
          const ativo = i === idxFotoAtiva;
          btn.classList.toggle("active", ativo);
          btn.setAttribute("aria-pressed", ativo ? "true" : "false");
          if (ativo && typeof btn.scrollIntoView === "function") {
            btn.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
          }
        });
      }

      thumbBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          atualizarFotoGaleria(Number(btn.dataset.pdpGalleryIdx || 0));
        });
      });

      document.getElementById("pdp-gallery-prev")?.addEventListener("click", (e) => {
        e.stopPropagation();
        atualizarFotoGaleria(idxFotoAtiva - 1);
      });

      document.getElementById("pdp-gallery-next")?.addEventListener("click", (e) => {
        e.stopPropagation();
        atualizarFotoGaleria(idxFotoAtiva + 1);
      });

      // Hover zoom suave no desktop (dispositivos com ponteiro fino)
      if (mainImgBox && mainImgEl) {
        const podeHoverZoom = () =>
          window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;

        mainImgBox.addEventListener("mousemove", (e) => {
          if (!podeHoverZoom()) return;
          if (e.target && e.target.closest && e.target.closest(".pdp-gallery-nav")) {
            mainImgEl.style.transform = "";
            return;
          }
          const rect = mainImgBox.getBoundingClientRect();
          const xPct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
          const yPct = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
          mainImgEl.style.transformOrigin = `${xPct.toFixed(1)}% ${yPct.toFixed(1)}%`;
          mainImgEl.style.transform = "scale(1.4)";
        });

        mainImgBox.addEventListener("mouseleave", () => {
          mainImgEl.style.transform = "";
          mainImgEl.style.transformOrigin = "";
        });

        // Swipe horizontal no celular
        let touchStartX = 0;
        let touchStartY = 0;
        mainImgBox.addEventListener(
          "touchstart",
          (e) => {
            if (!e.touches || e.touches.length !== 1) return;
            touchStartX = e.touches[0].clientX;
            touchStartY = e.touches[0].clientY;
          },
          { passive: true }
        );
        mainImgBox.addEventListener(
          "touchend",
          (e) => {
            if (!e.changedTouches || e.changedTouches.length !== 1) return;
            const dx = e.changedTouches[0].clientX - touchStartX;
            const dy = e.changedTouches[0].clientY - touchStartY;
            if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
              atualizarFotoGaleria(dx < 0 ? idxFotoAtiva + 1 : idxFotoAtiva - 1);
            }
          },
          { passive: true }
        );

        // Lightbox tela cheia ao clicar/tocar na foto principal
        function abrirLightboxGaleria() {
          let lb = document.getElementById("sj-pdp-lightbox");
          if (!lb) {
            lb = document.createElement("div");
            lb.id = "sj-pdp-lightbox";
            lb.className = "sj-pdp-lightbox";
            lb.setAttribute("role", "dialog");
            lb.setAttribute("aria-modal", "true");
            lb.setAttribute("aria-label", "Visualização ampliada da foto do produto");
            lb.innerHTML = `
              <button type="button" class="sj-lb-close" id="sj-lb-close" aria-label="Fechar ampliação">×</button>
              <button type="button" class="sj-lb-nav prev" id="sj-lb-prev" aria-label="Foto anterior">‹</button>
              <div class="sj-lb-stage">
                <img id="sj-lb-img" src="" alt="" />
              </div>
              <button type="button" class="sj-lb-nav next" id="sj-lb-next" aria-label="Próxima foto">›</button>
              <div class="sj-lb-counter" id="sj-lb-counter"></div>
            `;
            document.body.appendChild(lb);
          }

          const lbImg = lb.querySelector("#sj-lb-img");
          const lbCounter = lb.querySelector("#sj-lb-counter");
          const lbClose = lb.querySelector("#sj-lb-close");
          const lbPrev = lb.querySelector("#sj-lb-prev");
          const lbNext = lb.querySelector("#sj-lb-next");

          function syncLightbox() {
            if (lbImg) {
              lbImg.src = galeriaPdp[idxFotoAtiva];
              lbImg.alt = `${tituloPagina} — foto ${idxFotoAtiva + 1}`;
            }
            if (lbCounter) {
              lbCounter.textContent = `${idxFotoAtiva + 1} / ${galeriaPdp.length}`;
            }
          }

          function fecharLightbox() {
            lb.classList.remove("open");
            document.removeEventListener("keydown", onLbKey);
          }

          function onLbKey(ev) {
            if (ev.key === "Escape") fecharLightbox();
            else if (ev.key === "ArrowRight") {
              atualizarFotoGaleria(idxFotoAtiva + 1);
              syncLightbox();
            } else if (ev.key === "ArrowLeft") {
              atualizarFotoGaleria(idxFotoAtiva - 1);
              syncLightbox();
            }
          }

          lbClose.onclick = fecharLightbox;
          lbPrev.onclick = (ev) => {
            ev.stopPropagation();
            atualizarFotoGaleria(idxFotoAtiva - 1);
            syncLightbox();
          };
          lbNext.onclick = (ev) => {
            ev.stopPropagation();
            atualizarFotoGaleria(idxFotoAtiva + 1);
            syncLightbox();
          };
          lb.onclick = (ev) => {
            if (ev.target === lb) fecharLightbox();
          };

          let lbTouchX = 0;
          lb.ontouchstart = (ev) => {
            if (ev.touches && ev.touches.length === 1) lbTouchX = ev.touches[0].clientX;
          };
          lb.ontouchend = (ev) => {
            if (!ev.changedTouches || ev.changedTouches.length !== 1) return;
            const dx = ev.changedTouches[0].clientX - lbTouchX;
            if (Math.abs(dx) > 40) {
              atualizarFotoGaleria(dx < 0 ? idxFotoAtiva + 1 : idxFotoAtiva - 1);
              syncLightbox();
            }
          };

          syncLightbox();
          lb.classList.add("open");
          document.addEventListener("keydown", onLbKey);
        }

        mainImgBox.addEventListener("click", (e) => {
          if (e.target && e.target.closest && e.target.closest(".pdp-gallery-nav")) return;
          abrirLightboxGaleria();
        });
      }
    }

    // Vincula também os cards da seção "Você também pode gostar" no rodapé da PDP
    const relatedContainer = pdpView.querySelector(".pdp-related-section");
    if (relatedContainer) {
      vincularEventosDosCards(relatedContainer);
    }
  }

  // =========================================================================
  // 9. SISTEMA DE ORÇAMENTO TIMBRADO OFICIAL GRUPO SJ & LOGIN GOOGLE / DADOS
  // =========================================================================

  const STORAGE_KEY_GOOGLE_USER = "sj_google_user_v1";
  const STORAGE_KEY_ORCAMENTOS = "lojasj3d_orcamentos_salvos_v1";

  function ehUsuarioEquipe(u) {
    if (!u) return false;
    const cargo = String(u.cargo || "").toLowerCase();
    const tipo = String(u.tipo || "").toLowerCase();
    const email = String(u.email || "").toLowerCase();
    if (tipo === "cliente" || cargo === "cliente") return false;
    if (!email) return false;
    // Só é equipe quem está APROVADO na tabela administrativa (SJ_DB.auth)
    if (u.status && u.status !== "aprovado") return false;
    if (u.ativo === false) return false;
    if (window.SJ_DB && window.SJ_DB.auth && typeof window.SJ_DB.auth.listarUsuarios === "function") {
      const registro = (window.SJ_DB.auth.listarUsuarios() || []).find(
        (r) => String(r.email || "").toLowerCase() === email
      );
      return Boolean(registro && registro.status === "aprovado");
    }
    return email === "jt.designer21@gmail.com";
  }

  // Carrega operador / vendedor salvo localmente ou via Banco de Dados
  function carregarUsuarioGoogle() {
    function filtrarApenasEquipe(u) {
      return (u && ehUsuarioEquipe(u)) ? u : null;
    }

    let sessao = null;
    try {
      const raw = localStorage.getItem("loja_sj_sessao_admin_v1");
      if (raw) sessao = JSON.parse(raw);
    } catch (_) { }

    if (sessao && filtrarApenasEquipe(sessao)) {
      state.usuarioGoogle = sessao;
      atualizarBadgeUsuarioHeader();
      return;
    }

    if (window.SJ_DB && window.SJ_DB.auth) {
      state.usuarioGoogle = filtrarApenasEquipe(window.SJ_DB.auth.getUsuarioAtual());
      window.SJ_DB.auth.onAuthStateChanged((u) => {
        state.usuarioGoogle = filtrarApenasEquipe(u);
        atualizarBadgeUsuarioHeader();
      });
    } else {
      try {
        const raw = window.localStorage && window.localStorage.getItem(STORAGE_KEY_GOOGLE_USER);
        if (raw) {
          state.usuarioGoogle = filtrarApenasEquipe(JSON.parse(raw));
        }
      } catch (_) { }
    }
    atualizarBadgeUsuarioHeader();
  }

  function mostrarFeedbackAuth(tipo, mensagem) {
    const box = document.getElementById("auth-feedback-box");
    if (!box) return;
    box.className = `auth-feedback-box ${tipo}`;
    box.textContent = mensagem;
    box.style.display = "block";
    if (tipo === "error") {
      setTimeout(() => {
        if (box) box.style.display = "none";
      }, 5000);
    }
  }

  async function salvarLoginUsuario(usuario, executarCallback = true) {
    state.usuarioGoogle = usuario;
    if (window.SJ_DB && window.SJ_DB.auth) {
      if (usuario.tipo === "google") {
        await window.SJ_DB.auth.loginGoogle(usuario);
      }
    } else {
      try {
        if (window.localStorage) {
          window.localStorage.setItem(STORAGE_KEY_GOOGLE_USER, JSON.stringify(usuario));
        }
      } catch (_) { }
    }

    atualizarBadgeUsuarioHeader();
    fecharModalAuthGoogle();

    if (executarCallback && typeof state.callbackPosLoginGoogle === "function") {
      const cb = state.callbackPosLoginGoogle;
      state.callbackPosLoginGoogle = null;
      cb();
    }
  }

  function fazerLogoutGoogle() {
    state.usuarioGoogle = null;
    try {
      if (window.localStorage) {
        window.localStorage.removeItem("loja_sj_sessao_admin_v1");
        window.localStorage.removeItem(STORAGE_KEY_GOOGLE_USER);
        window.localStorage.removeItem("SJ_DB_USUARIO_ATIVO_V1");
      }
    } catch (_) { }
    if (window.SJ_DB && window.SJ_DB.auth) {
      window.SJ_DB.auth.logout();
    }
    if (window.SJ_SUPABASE && window.SJ_SUPABASE.auth && typeof window.SJ_SUPABASE.auth.logout === "function") {
      window.SJ_SUPABASE.auth.logout();
    }
    atualizarBadgeUsuarioHeader();
    if (state.emissorAberto) {
      fecharEmissorOrcamento();
    }
  }

  function atualizarBadgeUsuarioHeader() {
    const adminTopbar = document.getElementById("admin-vendor-topbar");
    const cartQuoteBtn = document.getElementById("btn-cart-to-quote");
    const drawerQuoteBtn = document.getElementById("drawer-btn-cart-to-quote");
    const nameEl = document.getElementById("admin-topbar-user-name");
    const roleEl = document.getElementById("admin-topbar-user-role");

    // SÓ ativa modo admin se houver operador administrativo legítimo da equipe
    const ehAdmin = Boolean(state.usuarioGoogle && ehUsuarioEquipe(state.usuarioGoogle));

    document.body.classList.toggle("is-admin-logged-in", ehAdmin);

    if (!ehAdmin) {
      // Usuário NÃO é admin (ou é cliente comum) -> Site 100% público e limpo (sem barra nem botão de orçamento)
      if (adminTopbar) adminTopbar.style.display = "none";
      if (cartQuoteBtn) cartQuoteBtn.style.display = "none";
      if (drawerQuoteBtn) drawerQuoteBtn.style.display = "none";
    } else {
      // Vendedor / Administrador AUTENTICADO -> Exibe a Barra Administrativa
      const u = state.usuarioGoogle;
      if (adminTopbar) adminTopbar.style.display = "block";
      if (cartQuoteBtn) cartQuoteBtn.style.display = "flex";
      if (drawerQuoteBtn) drawerQuoteBtn.style.display = "flex";
      if (nameEl) nameEl.textContent = u.nome || "Administrador";
      if (roleEl) roleEl.textContent = u.cargo || "Administrador";
      // Atualiza aviso de solicitações pendentes (sincroniza com a nuvem)
      if (window.SJ_DB && window.SJ_DB.auth && typeof window.SJ_DB.auth.sincronizarEquipeNuvem === "function") {
        window.SJ_DB.auth.sincronizarEquipeNuvem()
          .then((lista) => atualizarBadgesSolicitacoesPendentes(lista))
          .catch(() => { });
      }
    }
  }

  // Sincronização oficial da sessão Supabase com o portal do Cliente e Área Restrita
  window.addEventListener("sj-auth-state-changed", (evt) => {
    const u = evt.detail?.usuario;
    if (!u) return;

    if (!u.ehEquipe) {
      // 1. USUÁRIO É CLIENTE (Login Google ou Cadastro Normal na Loja)
      const salvoDb = buscarDadosClienteSalvoPorEmail(u.email) || {};
      const atualLocal =
        state.clienteLogado && String(state.clienteLogado.email || "").toLowerCase() === String(u.email || "").toLowerCase()
          ? state.clienteLogado
          : {};

      const clienteData = {
        ...salvoDb,
        ...atualLocal,
        id: u.id || salvoDb.id || atualLocal.id || ("cli-" + Date.now()),
        nome: atualLocal.nome || salvoDb.nome || u.nome,
        email: u.email,
        foto: u.foto || atualLocal.foto || salvoDb.foto || null,
        whatsapp: atualLocal.whatsapp || salvoDb.whatsapp || u.whatsapp || "",
        cpf: atualLocal.cpf || salvoDb.cpf || salvoDb.cnpjCpf || "",
        cnpjCpf: atualLocal.cnpjCpf || salvoDb.cnpjCpf || atualLocal.cpf || "",
        tipo: "cliente"
      };

      const precisaNf = Boolean(state.precisaNotaFiscalPedido || clienteData.precisaNotaFiscal);
      const validacao = validarDadosCliente(clienteData, precisaNf);
      clienteData.cadastroAprovado = validacao.valido;

      salvarClienteLocal(clienteData);

      // Garante que o cliente NÃO tenha nenhum privilégio de administrador
      state.usuarioGoogle = null;
      atualizarBadgeUsuarioHeader();

      fecharModalAuthCliente();
      mostrarToastNotificacao(`🎉 Bem-vindo(a), ${clienteData.nome}!`, "sucesso");
    } else {
      // 2. USUÁRIO É EQUIPE / ADMINISTRADOR (Entrou pela Área Restrita)
      state.usuarioGoogle = u;
      atualizarBadgeUsuarioHeader();
      fecharModalAuthGoogle();
    }
  });

  function renderizarChipsVendedoresRapidos() {
    // Acesso rápido sem senha foi desativado por segurança (somente login com senha na Área Restrita)
    const container = document.getElementById("quick-saved-operators");
    if (container) container.innerHTML = "";
    return;
    // eslint-disable-next-line no-unreachable
    if (!container || !window.SJ_DB || !window.SJ_DB.auth) return;

    const usuarios = window.SJ_DB.auth.listarUsuarios() || [];
    if (usuarios.length === 0) {
      container.innerHTML = "";
      return;
    }

    container.innerHTML = usuarios.slice(0, 4).map((u, idx) => {
      const inicial = (u.nome || "V").charAt(0).toUpperCase();
      const primeiroNome = (u.nome || "Vendedor").split(" ")[0];
      return `
        <button type="button" class="quick-operator-chip" data-quick-user-idx="${idx}" title="Entrar rapidamente como ${u.nome} (${u.email})">
          <span class="quick-operator-chip-avatar">${inicial}</span>
          <span>${primeiroNome}</span>
        </button>
      `;
    }).join("");

    container.querySelectorAll("[data-quick-user-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const u = usuarios[Number(btn.dataset.quickUserIdx)];
        if (!u) return;
        const nameInput = document.getElementById("operator-name-input");
        const emailInput = document.getElementById("operator-email-input");
        if (nameInput) nameInput.value = u.nome;
        if (emailInput) emailInput.value = u.email;
        salvarLoginUsuario({
          id: u.id,
          nome: u.nome,
          email: u.email,
          cargo: u.cargo || "Vendedor",
          foto: u.foto || null,
          tipo: u.tipo || "operador"
        });
      });
    });
  }

  function selecionarAbaModalAuth(tabId) {
    document.querySelectorAll("[data-auth-tab]").forEach((b) => {
      const ativo = b.dataset.authTab === tabId;
      b.classList.toggle("active", ativo);
      b.setAttribute("aria-selected", ativo ? "true" : "false");
    });

    const panes = ["pane-auth-google", "pane-auth-email", "pane-auth-register"];
    const paneMap = { google: "pane-auth-google", email: "pane-auth-email", register: "pane-auth-register" };
    panes.forEach((paneId) => {
      const el = document.getElementById(paneId);
      if (el) {
        el.style.display = (paneId === paneMap[tabId]) ? "block" : "none";
      }
    });
  }

  function abrirModalAuthGoogle(callbackApos = null, abaInicial = "email") {
    state.callbackPosLoginGoogle = callbackApos;
    const modal = document.getElementById("modal-google-auth");
    if (modal) modal.style.display = "flex";

    const feedbackBox = document.getElementById("auth-feedback-box");
    if (feedbackBox) feedbackBox.style.display = "none";

    selecionarAbaModalAuth(abaInicial || "email");

    renderizarChipsVendedoresRapidos();

    try {
      if (window.google && window.google.accounts && window.google.accounts.id) {
        window.google.accounts.id.renderButton(
          document.getElementById("google-gis-btn-container"),
          { theme: "outline", size: "large", text: "continue_with", width: 280, shape: "rectangular" }
        );
      }
    } catch (_) { }
  }

  function fecharModalAuthGoogle() {
    const modal = document.getElementById("modal-google-auth");
    if (modal) modal.style.display = "none";
  }

  // Hook global chamado pelo Google Identity Services
  // Login Google NUNCA concede acesso administrativo (Área Restrita exige e-mail + senha aprovados)
  window.onGoogleSignInSuccess = function () {
    mostrarFeedbackAuth("error", "A Área Restrita aceita apenas login com e-mail e senha de administrador autorizado.");
  };

  // Estado temporário do Assistente de Orçamento (Wizard)
  const wizardState = {
    itens: [],
    metodoPagamento: "pix", // "pix" | "dinheiro" | "debito" | "credito"
    descontoPercentual: 0   // 0 | 5
  };

  function obterItensParaWizard(itensIniciais = null) {
    if (Array.isArray(itensIniciais) && itensIniciais.length > 0) {
      return itensIniciais;
    }
    if (state.itensCaixa && state.itensCaixa.length > 0) {
      return state.itensCaixa.map((item, index) => {
        let desc = item.nome;
        if (item.detalhe1) desc += ` — ${item.detalhe1}`;
        if (item.detalhe2) desc += ` (${item.detalhe2})`;
        return {
          id: "item-" + Date.now() + "-" + index,
          descricao: desc,
          qtd: Number(item.qtd || 1),
          precoUnitario: Number(item.precoUnitario || 0)
        };
      });
    }
    if (state.itensOrcamento && state.itensOrcamento.length > 0) {
      return state.itensOrcamento;
    }
    return [
      {
        id: "item-" + Date.now(),
        descricao: "Filamento PLA Masterprint 1.75mm (1kg)",
        qtd: 1,
        precoUnitario: 84.90
      }
    ];
  }

  function atualizarResumoFinanceiroWizard() {
    const subtotal = (wizardState.itens || []).reduce(
      (acc, it) => acc + (Number(it.qtd) || 0) * (Number(it.precoUnitario) || 0),
      0
    );
    const valor5Porcento = Number((subtotal * 0.05).toFixed(2));
    const descontoAplicado = wizardState.descontoPercentual === 5 ? valor5Porcento : 0;
    const totalFinal = Math.max(0, subtotal - descontoAplicado);

    const txt5 = document.getElementById("wiz-disc-5-amount-txt");
    if (txt5) txt5.textContent = `- ${formatarMoedaBR(valor5Porcento)} no total`;

    const elSub = document.getElementById("wiz-sum-subtotal");
    const elDiscRow = document.getElementById("wiz-sum-discount-row");
    const elDiscVal = document.getElementById("wiz-sum-discount");
    const elTot = document.getElementById("wiz-sum-total");

    if (elSub) elSub.textContent = formatarMoedaBR(subtotal);
    if (elDiscRow) elDiscRow.style.display = wizardState.descontoPercentual === 5 ? "flex" : "none";
    if (elDiscVal) elDiscVal.textContent = `- ${formatarMoedaBR(descontoAplicado)}`;
    if (elTot) elTot.textContent = formatarMoedaBR(totalFinal);
  }

  function abrirAssistenteOrcamento(itensIniciais = null) {
    wizardState.itens = obterItensParaWizard(itensIniciais);

    const modal = document.getElementById("modal-quote-wizard");
    if (!modal) {
      abrirEmissorOrcamento(wizardState.itens);
      return;
    }

    // Se já houver metadados de cliente em edição, mantém preenchido
    const cliAtual = (state.orcamentoMetadados && state.orcamentoMetadados.cliente) || {};
    const inpName = document.getElementById("wiz-client-name");
    const inpPhone = document.getElementById("wiz-client-phone");
    const inpCpf = document.getElementById("wiz-client-cpf");
    const badgeStatus = document.getElementById("wiz-client-badge-status");
    const clearBtn = document.getElementById("wiz-client-clear-btn");
    const docFeedback = document.getElementById("wiz-client-doc-feedback");
    const infoBox = document.getElementById("wiz-client-info-box");

    if (inpName) {
      if (cliAtual.nome) {
        inpName.value = cliAtual.nome;
        wizardState.clienteSelecionado = cliAtual;
        if (clearBtn) clearBtn.style.display = "flex";
        if (badgeStatus) {
          badgeStatus.textContent = "✓ Cliente em Edição";
          badgeStatus.className = "wiz-client-status-pill";
          badgeStatus.style.display = "inline-flex";
        }
      } else {
        wizardState.clienteSelecionado = null;
        if (clearBtn) clearBtn.style.display = "none";
        if (badgeStatus) badgeStatus.style.display = "none";
        if (infoBox) infoBox.style.display = "none";
      }
    }

    if (inpPhone && cliAtual.cepTelefone) inpPhone.value = cliAtual.cepTelefone;
    if (inpCpf && cliAtual.cnpjCpf) {
      inpCpf.value = cliAtual.cnpjCpf;
      if (docFeedback) {
        const check = validarDocumentoCpfOuCnpj(cliAtual.cnpjCpf);
        docFeedback.textContent = check.mensagem;
        docFeedback.style.color = check.valido ? "#10b981" : "#ef4444";
      }
    }

    // Resumo de quantidade de itens no subtítulo
    const qtdTotalUnidades = wizardState.itens.reduce((acc, i) => acc + (Number(i.qtd) || 1), 0);
    const summaryEl = document.getElementById("wizard-items-summary-txt");
    if (summaryEl) {
      summaryEl.innerHTML = `<strong>${wizardState.itens.length} ${wizardState.itens.length === 1 ? "item selecionado" : "itens selecionados"} (${qtdTotalUnidades} un.)</strong> — Configure o cliente, desconto à vista e pagamento para gerar o timbrado.`;
    }

    atualizarResumoFinanceiroWizard();
    modal.style.display = "flex";
    setTimeout(() => inpName?.focus(), 80);
  }

  function fecharAssistenteOrcamento() {
    const modal = document.getElementById("modal-quote-wizard");
    if (modal) modal.style.display = "none";
    const dropdown = document.getElementById("wiz-client-dropdown");
    if (dropdown) dropdown.style.display = "none";
  }

  function abrirEmissorOuPedirLogin(itensIniciais = null) {
    const executar = () => abrirAssistenteOrcamento(itensIniciais);
    if (window.SJ_SUPABASE) {
      window.SJ_SUPABASE.guardiao.validarAcessoRota("#orcamento", executar, () => {
        abrirModalAuthGoogle(executar);
      });
      return;
    }
    if (!state.usuarioGoogle) {
      abrirModalAuthGoogle(executar);
      return;
    }
    executar();
  }

  function importarCarrinhoParaOrcamento() {
    const itensConvertidos = (state.itensCaixa || []).map((item, index) => {
      let desc = item.nome;
      if (item.detalhe1) desc += ` — ${item.detalhe1}`;
      if (item.detalhe2) desc += ` (${item.detalhe2})`;
      return {
        id: "item-" + Date.now() + "-" + index,
        descricao: desc,
        qtd: Number(item.qtd || 1),
        precoUnitario: Number(item.precoUnitario || 0)
      };
    });

    abrirEmissorOuPedirLogin(itensConvertidos);
  }

  function gerarNumeroOrcamento() {
    const ano = new Date().getFullYear();
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `SJ-${ano}-${rand}`;
  }

  function obterDataHojeFormatada() {
    const hoje = new Date();
    const d = String(hoje.getDate()).padStart(2, "0");
    const m = String(hoje.getMonth() + 1).padStart(2, "0");
    const y = hoje.getFullYear();
    return `${d}/${m}/${y}`;
  }

  function fecharEmissorOrcamento() {
    const quoteView = document.getElementById("quote-studio-view");
    if (quoteView) quoteView.style.display = "none";
    state.emissorAberto = false;

    const adminWorkspace = document.querySelector(".admin-standalone-workspace");
    const adminTopBar = document.querySelector(".admin-standalone-topbar");
    if (adminWorkspace) adminWorkspace.style.display = "block";
    if (adminTopBar) adminTopBar.style.display = "flex";

    if (!window.location.pathname.includes("admin")) {
      atualizarVisaoPrincipal();
      try {
        if (window.location.hash === "#orcamento") {
          history.replaceState(null, "", window.location.pathname);
        }
      } catch (_) { }
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function abrirEmissorOrcamento(dadosIniciais = null) {
    const homeView = document.getElementById("home-landing-view");
    const pdpView = document.getElementById("product-detail-view");
    const gridView = document.getElementById("catalog-grid-view");
    const clientView = document.getElementById("client-account-view");
    const quoteView = document.getElementById("quote-studio-view");
    const mobileCart = document.getElementById("mobile-floating-cart");
    const adminWorkspace = document.querySelector(".admin-standalone-workspace");
    const adminTopBar = document.querySelector(".admin-standalone-topbar");

    if (homeView) homeView.style.display = "none";
    if (pdpView) pdpView.style.display = "none";
    if (gridView) gridView.style.display = "none";
    if (clientView) clientView.style.display = "none";
    if (mobileCart) mobileCart.style.display = "none";
    if (adminWorkspace) adminWorkspace.style.display = "none";
    if (adminTopBar) adminTopBar.style.display = "none";

    state.emissorAberto = true;
    state.orcamentoModoVisao = "editor"; // "editor" (Workspace amplo) | "timbrado" (Folha A4)

    if (Array.isArray(dadosIniciais)) {
      state.itensOrcamento = dadosIniciais;
      state.orcamentoMetadados = {
        numero: gerarNumeroOrcamento(),
        data: obterDataHojeFormatada(),
        validade: "15 dias",
        frete: 0,
        desconto: 0,
        tipoDesconto: "nenhum",
        formaPagamento: "PIX à Vista (5% OFF)",
        prazoEntrega: "Pronta Entrega / Imediato",
        observacoes: "Produtos novos lacrados com garantia oficial Grupo SJ. Av. Portugal, 6759 - Umuarama/PR. Chave PIX CNPJ: 66.275.129/0001-10",
        cliente: {
          nome: "",
          cnpjCpf: "",
          endereco: "",
          bairroCidadeUf: "Umuarama / PR",
          cepTelefone: "",
          email: ""
        }
      };
    } else if (dadosIniciais && typeof dadosIniciais === "object" && dadosIniciais.itens) {
      state.itensOrcamento = dadosIniciais.itens;
      state.orcamentoMetadados = { ...dadosIniciais.metadados };
      if (!state.orcamentoMetadados.tipoDesconto) {
        state.orcamentoMetadados.tipoDesconto = Number(state.orcamentoMetadados.desconto) > 0 ? "personalizado" : "nenhum";
      }
    } else if (dadosIniciais && typeof dadosIniciais === "object" && dadosIniciais.metadados) {
      state.orcamentoMetadados = {
        numero: gerarNumeroOrcamento(),
        data: obterDataHojeFormatada(),
        validade: "15 dias",
        frete: 0,
        desconto: 0,
        tipoDesconto: "nenhum",
        formaPagamento: "PIX à Vista (5% OFF)",
        prazoEntrega: "Pronta Entrega / Imediato",
        observacoes: "Produtos novos lacrados com garantia oficial Grupo SJ. Av. Portugal, 6759 - Umuarama/PR. Chave PIX CNPJ: 66.275.129/0001-10",
        ...dadosIniciais.metadados
      };
      if (!Array.isArray(state.itensOrcamento) || state.itensOrcamento.length === 0) {
        state.itensOrcamento = [
          {
            id: "item-" + Date.now(),
            descricao: "Filamento PLA Masterprint 1.75mm (1kg)",
            codigo: "CÓD. 34",
            imagem: "assets/produtos/filamentos/masterprint-pla-preto.jpg",
            qtd: 1,
            precoUnitario: 84.90
          }
        ];
      }
    } else if (!state.orcamentoMetadados) {
      state.orcamentoMetadados = {
        numero: gerarNumeroOrcamento(),
        data: obterDataHojeFormatada(),
        validade: "15 dias",
        frete: 0,
        desconto: 0,
        tipoDesconto: "nenhum",
        formaPagamento: "PIX à Vista (5% OFF)",
        prazoEntrega: "Pronta Entrega / Imediato",
        observacoes: "Produtos novos lacrados com garantia oficial Grupo SJ. Av. Portugal, 6759 - Umuarama/PR. Chave PIX CNPJ: 66.275.129/0001-10",
        cliente: {
          nome: "",
          cnpjCpf: "",
          endereco: "",
          bairroCidadeUf: "Umuarama / PR",
          cepTelefone: "",
          email: ""
        }
      };
      if (!Array.isArray(state.itensOrcamento) || state.itensOrcamento.length === 0) {
        state.itensOrcamento = [
          {
            id: "item-" + Date.now(),
            descricao: "Filamento PLA Masterprint 1.75mm (1kg)",
            codigo: "CÓD. 34",
            imagem: "assets/produtos/filamentos/masterprint-pla-preto.jpg",
            qtd: 1,
            precoUnitario: 84.90
          }
        ];
      }
    }

    if (quoteView) {
      quoteView.style.display = "block";
      renderizarTelaOrcamento();
      try {
        if (!window.location.pathname.includes("admin")) {
          if (window.location.hash !== "#orcamento") {
            window.location.hash = "#orcamento";
          }
        }
      } catch (_) { }
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function renderizarTelaOrcamento() {
    const quoteView = document.getElementById("quote-studio-view");
    if (!quoteView) return;

    if (state.orcamentoModoVisao === "timbrado") {
      renderizarFolhaTimbradaOrcamento(quoteView);
      vincularEventosFolhaTimbradaOrcamento(quoteView);
    } else {
      renderizarWorkspaceEditorOrcamento(quoteView);
      vincularEventosWorkspaceEditorOrcamento(quoteView);
    }
  }

  function renderizarWorkspaceEditorOrcamento(quoteView) {
    const meta = state.orcamentoMetadados || {};
    const cliente = meta.cliente || {};
    const vendedorNome = state.usuarioGoogle ? state.usuarioGoogle.nome : "Thiago Novais (Admin Oficial)";
    const temCliente = Boolean((cliente.nome && cliente.nome.trim()) || (cliente.cepTelefone && cliente.cepTelefone.trim()) || (cliente.cnpjCpf && cliente.cnpjCpf.trim()));

    const subtotal = state.itensOrcamento.reduce(
      (acc, it) => acc + (Number(it.qtd) || 0) * (Number(it.precoUnitario) || 0),
      0
    );

    // Desconto dinâmico
    let descontoCalculado = Number(meta.desconto) || 0;
    if (meta.tipoDesconto === "vista5") {
      descontoCalculado = Math.round(subtotal * 0.05 * 100) / 100;
      meta.desconto = descontoCalculado;
    } else if (meta.tipoDesconto === "nenhum") {
      descontoCalculado = 0;
      meta.desconto = 0;
    }

    const frete = Number(meta.frete) || 0;
    const totalGeral = Math.max(0, subtotal + frete - descontoCalculado);
    const totalUnidades = state.itensOrcamento.reduce((acc, it) => acc + (Number(it.qtd) || 0), 0);

    const itensRapidos = [
      { nome: "PLA Masterprint (CÓD. 34)", cod: "CÓD. 34", preco: 84.90, full: "Filamento PLA Masterprint 1.75mm (1kg)" },
      { nome: "Bambu Lab PLA (CÓD. 137)", cod: "CÓD. 137", preco: 139.90, full: "Filamento Bambu Lab PLA Basic RFID (1kg)" },
      { nome: "Bambu Lab A1 Combo", cod: "BAMBU-02", preco: 4409.10, full: "Impressora 3D Bambu Lab A1 Combo (AMS Lite)" },
      { nome: "Bambu Lab A1 Mini Combo", cod: "BAMBU-01", preco: 3509.10, full: "Impressora 3D Bambu Lab A1 Mini Combo" },
      { nome: "Bico Hotend Aço 0.4mm", cod: "PECA-01", preco: 119.00, full: "Bico Hotend Aço Endurecido 0.4mm Bambu Lab" }
    ];

    const tabelaLinhasHtml = state.itensOrcamento.map((item, idx) => {
      const rowTot = (Number(item.qtd) || 0) * (Number(item.precoUnitario) || 0);
      return `
        <tr data-row-idx="${idx}">
          <td class="col-center" style="font-weight:700; color:#64748b;">${idx + 1}</td>
          <td>
            <div class="qb-product-search-wrap">
              <input 
                type="text" 
                class="qb-product-search-input" 
                data-idx="${idx}" 
                value="${escaparHtml(item.descricao || '')}" 
                placeholder="🔍 Digite código (ex: 34, 137, BAMBU) ou nome do produto..." 
                autocomplete="off" 
              />
              <div class="qb-product-predict-dropdown" id="qb-product-predict-${idx}" style="display:none;"></div>
            </div>
          </td>
          <td class="col-center">
            <div class="qb-qty-stepper">
              <button type="button" class="qb-qty-btn btn-qty-minus" data-idx="${idx}" title="Diminuir">&minus;</button>
              <input type="number" min="1" step="1" class="qb-qty-input" data-idx="${idx}" value="${item.qtd || 1}" />
              <button type="button" class="qb-qty-btn btn-qty-plus" data-idx="${idx}" title="Aumentar">+</button>
            </div>
          </td>
          <td class="col-right">
            <div class="qb-price-field">
              <span class="qb-currency-symbol">R$</span>
              <input type="number" step="0.01" min="0" class="qb-price-input" data-idx="${idx}" value="${(Number(item.precoUnitario) || 0).toFixed(2)}" />
            </div>
          </td>
          <td class="col-right">
            <strong class="qb-row-total" id="qb-row-total-${idx}">${formatarMoedaBR(rowTot)}</strong>
          </td>
          <td class="col-center">
            <button type="button" class="qb-row-del-btn" data-idx="${idx}" title="Remover item da proposta">
              ✕
            </button>
          </td>
        </tr>
      `;
    }).join("");

    quoteView.innerHTML = `
      <div class="quote-builder-workspace">
        
        <!-- 1. TOPBAR DO WORKSPACE -->
        <div class="qb-topbar">
          <div class="qb-topbar-left">
            <button type="button" class="qb-btn-back" id="btn-qb-back-catalog">
              ← Voltar ao Catálogo
            </button>
            <div class="qb-topbar-title-wrap">
              <h2 class="qb-doc-title">Orçamento Comercial</h2>
              <span class="qb-doc-num-badge">${escaparHtml(meta.numero || 'SJ-2026')}</span>
            </div>
          </div>
          <div class="qb-topbar-right">
            <div class="qb-operator-pill">
              <span>👤 Operador: <strong>${escaparHtml(vendedorNome)}</strong></span>
            </div>
            <button type="button" class="qb-btn-top-action secondary" id="btn-qb-history">
              📂 Histórico
            </button>
            <button type="button" class="qb-btn-top-action" id="btn-qb-generate-top" style="background:#E84520; border-color:#E84520; color:#ffffff; font-weight:800;">
              📄 Gerar Timbrado Oficial →
            </button>
            <button type="button" class="qb-btn-top-action primary" id="btn-qb-preview-timbrado">
              👁️ Ver Folha Timbrada
            </button>
          </div>
        </div>

        <!-- 2. ETAPA 1: CLIENTE & CONTATO -->
        <div class="qb-card">
          <div class="qb-card-header">
            <div class="qb-card-header-left">
              <span class="qb-step-badge">1</span>
              <div>
                <h3 class="qb-card-title">Identificação do Cliente</h3>
                <p class="qb-card-subtitle">Busque por WhatsApp, Nome ou CPF/CNPJ cadastrado, ou cadastre rapidamente.</p>
              </div>
            </div>
          </div>

          <!-- CARD DE CLIENTE CONFIRMADO -->
          <div id="qb-client-confirmed-card" class="qb-confirmed-client-box" style="display: ${temCliente ? 'flex' : 'none'};">
            <div class="qb-confirmed-left">
              <div class="qb-confirmed-header-line">
                <strong class="qb-confirmed-name" id="qb-confirmed-name-text">${escaparHtml(cliente.nome || 'Cliente Selecionado')}</strong>
                <span class="qb-confirmed-badge">✓ Cliente Selecionado</span>
              </div>
              <div class="qb-confirmed-meta-row">
                <span>📱 <a href="https://wa.me/55${(cliente.cepTelefone || '').replace(/\D/g, '')}" target="_blank" rel="noopener" id="qb-confirmed-phone-text">${escaparHtml(cliente.cepTelefone || 'Sem telefone')}</a></span>
                <span>📄 <strong id="qb-confirmed-doc-text">${escaparHtml(cliente.cnpjCpf || 'Sem documento')}</strong></span>
                <span>📍 <span id="qb-confirmed-addr-text">${escaparHtml((cliente.endereco || '') + (cliente.bairroCidadeUf ? ' — ' + cliente.bairroCidadeUf : ''))}</span></span>
              </div>
            </div>
            <button type="button" class="qb-btn-edit-client" id="btn-qb-change-client">
              ✏️ Trocar Cliente
            </button>
          </div>

          <!-- BUSCA DE CLIENTE -->
          <div id="qb-client-search-section" style="display: ${temCliente ? 'none' : 'block'};">
            <div class="qb-client-search-row">
              <div class="qb-search-input-wrap">
                <svg class="qb-search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
                <input 
                  type="text" 
                  id="qb-client-search-input" 
                  class="qb-search-input" 
                  placeholder="Pesquisar cliente por WhatsApp, Nome ou CPF/CNPJ..." 
                  autocomplete="off" 
                />
                <div id="qb-client-search-results" class="qb-client-dropdown" style="display:none;"></div>
              </div>
              <button type="button" class="qb-btn-new-client" id="btn-qb-toggle-new-client">
                ➕ Novo Cliente
              </button>
            </div>
          </div>

          <!-- CADASTRO RÁPIDO INLINE -->
          <div id="qb-new-client-box" class="qb-new-client-box" style="display:none;">
            <div style="display:flex; align-items:center; justify-content:space-between;">
              <strong style="font-size:0.95rem; color:#0f172a;">Cadastrar Novo Cliente no Sistema</strong>
              <button type="button" id="btn-qb-close-new-client" style="background:none; border:none; color:#64748b; font-size:1.1rem; cursor:pointer;">✕</button>
            </div>
            <form id="qb-form-inline-new-client">
              <div class="qb-form-grid-3">
                <div class="qb-field">
                  <label>Nome Completo / Razão Social *</label>
                  <input type="text" id="qb-input-new-name" placeholder="Ex: Roberto Silva" required />
                </div>
                <div class="qb-field">
                  <label>WhatsApp / Telefone *</label>
                  <input type="tel" id="qb-input-new-phone" placeholder="(44) 99999-9999" required />
                </div>
                <div class="qb-field">
                  <label>CPF ou CNPJ</label>
                  <input type="text" id="qb-input-new-doc" placeholder="000.000.000-00" />
                  <span class="qb-doc-feedback" id="qb-new-doc-feedback"></span>
                </div>
              </div>
              <div class="qb-form-grid-3" style="margin-top:10px;">
                <div class="qb-field">
                  <label>CEP (Busca Automática)</label>
                  <input type="text" id="qb-input-new-cep" placeholder="87501-000" maxlength="9" />
                </div>
                <div class="qb-field">
                  <label>Endereço / Logradouro</label>
                  <input type="text" id="qb-input-new-addr" placeholder="Rua, Número, Bairro" />
                </div>
                <div class="qb-field">
                  <label>Cidade / UF</label>
                  <input type="text" id="qb-input-new-city" value="Umuarama / PR" />
                </div>
              </div>
              <div style="margin-top:12px; display:flex; justify-content:flex-end;">
                <button type="submit" class="qb-btn-top-action primary" style="background:#16a34a; border-color:#16a34a;">
                  ✓ Salvar e Selecionar no Orçamento
                </button>
              </div>
            </form>
          </div>
        </div>

        <!-- 3. ETAPA 2: FORMA DE PAGAMENTO & DESCONTO -->
        <div class="qb-card">
          <div class="qb-card-header">
            <div class="qb-card-header-left">
              <span class="qb-step-badge">2</span>
              <div>
                <h3 class="qb-card-title">Condições de Pagamento &amp; Desconto</h3>
                <p class="qb-card-subtitle">Forma de pagamento, desconto à vista ou personalizado e prazos de entrega.</p>
              </div>
            </div>
          </div>

          <div class="qb-condicoes-grid">
            <!-- COLUNA PAGAMENTO -->
            <div>
              <div class="qb-section-subtitle">Forma de Pagamento:</div>
              <div class="qb-pay-grid">
                <div class="qb-pay-card ${meta.formaPagamento.includes('PIX') ? 'active' : ''}" data-pay="PIX à Vista (5% OFF)">
                  <div class="qb-pay-top">
                    <span class="qb-pay-name">⚡ PIX à Vista</span>
                    <span class="qb-pay-badge-off">5% OFF</span>
                  </div>
                  <span class="qb-pay-sub">Desconto imediato</span>
                </div>

                <div class="qb-pay-card ${meta.formaPagamento === 'Dinheiro à Vista' ? 'active' : ''}" data-pay="Dinheiro à Vista">
                  <div class="qb-pay-top">
                    <span class="qb-pay-name">💵 Dinheiro</span>
                  </div>
                  <span class="qb-pay-sub">No balcão</span>
                </div>

                <div class="qb-pay-card ${meta.formaPagamento === 'Cartão Débito' ? 'active' : ''}" data-pay="Cartão Débito">
                  <div class="qb-pay-top">
                    <span class="qb-pay-name">💳 Débito</span>
                  </div>
                  <span class="qb-pay-sub">Todas as bandeiras</span>
                </div>

                <div class="qb-pay-card ${meta.formaPagamento.includes('Crédito') ? 'active' : ''}" data-pay="Cartão Crédito (até 12x)">
                  <div class="qb-pay-top">
                    <span class="qb-pay-name">💳 Crédito</span>
                  </div>
                  <span class="qb-pay-sub">Até 12x</span>
                </div>

                <div class="qb-pay-card ${meta.formaPagamento.includes('Faturado') || meta.formaPagamento.includes('Boleto') ? 'active' : ''}" data-pay="Boleto / Faturado PJ">
                  <div class="qb-pay-top">
                    <span class="qb-pay-name">📑 Faturado PJ</span>
                  </div>
                  <span class="qb-pay-sub">Boleto empresarial</span>
                </div>
              </div>
            </div>

            <!-- COLUNA DESCONTO & PRAZOS -->
            <div class="qb-discount-group">
              <div class="qb-section-subtitle">Desconto Comercial:</div>
              <div class="qb-discount-pills">
                <button type="button" class="qb-discount-btn ${meta.tipoDesconto === 'nenhum' ? 'active' : ''}" data-discount="nenhum">
                  Sem Desconto
                </button>
                <button type="button" class="qb-discount-btn ${meta.tipoDesconto === 'vista5' ? 'active' : ''}" data-discount="vista5" id="qb-btn-discount-5">
                  5% à Vista (- ${formatarMoedaBR(Math.round(subtotal * 0.05 * 100) / 100)})
                </button>
                <button type="button" class="qb-discount-btn ${meta.tipoDesconto === 'personalizado' ? 'active' : ''}" data-discount="personalizado">
                  Personalizado (R$)
                </button>
              </div>

              <div id="qb-custom-discount-wrap" class="qb-custom-discount-wrap" style="display:${meta.tipoDesconto === 'personalizado' ? 'flex' : 'none'};">
                <div class="qb-price-field">
                  <span class="qb-currency-symbol">R$</span>
                  <input type="number" step="0.01" min="0" id="qb-custom-discount-input" value="${(Number(meta.desconto) || 0).toFixed(2)}" placeholder="0.00" />
                </div>
                <span style="font-size:0.8rem; color:#64748b;">Valor em R$ a ser abatido</span>
              </div>

              <div class="qb-terms-row">
                <div class="qb-field">
                  <label>Prazo de Entrega:</label>
                  <select id="qb-select-delivery" class="qb-select">
                    <option value="Pronta Entrega / Imediato" ${meta.prazoEntrega === 'Pronta Entrega / Imediato' ? 'selected' : ''}>Pronta Entrega / Imediato</option>
                    <option value="1 a 2 dias úteis" ${meta.prazoEntrega === '1 a 2 dias úteis' ? 'selected' : ''}>1 a 2 dias úteis</option>
                    <option value="3 a 5 dias úteis" ${meta.prazoEntrega === '3 a 5 dias úteis' ? 'selected' : ''}>3 a 5 dias úteis</option>
                    <option value="Sob Encomenda (7 a 10 dias)" ${meta.prazoEntrega.includes('Encomenda') ? 'selected' : ''}>Sob Encomenda</option>
                  </select>
                </div>
                <div class="qb-field">
                  <label>Validade da Proposta:</label>
                  <select id="qb-select-validity" class="qb-select">
                    <option value="15 dias" ${meta.validade === '15 dias' ? 'selected' : ''}>15 dias</option>
                    <option value="30 dias" ${meta.validade === '30 dias' ? 'selected' : ''}>30 dias</option>
                    <option value="7 dias" ${meta.validade === '7 dias' ? 'selected' : ''}>7 dias</option>
                    <option value="3 dias" ${meta.validade === '3 dias' ? 'selected' : ''}>3 dias</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 4. ETAPA 3: ITENS DO ORÇAMENTO -->
        <div class="qb-card">
          <div class="qb-card-header">
            <div class="qb-card-header-left">
              <span class="qb-step-badge">3</span>
              <div>
                <h3 class="qb-card-title">Itens do Orçamento</h3>
                <p class="qb-card-subtitle">Pesquise por código ou nome, ajuste as quantidades e confira os preços.</p>
              </div>
            </div>
          </div>

          <div class="qb-table-wrap">
            <table class="qb-table">
              <thead>
                <tr>
                  <th class="center" style="width: 40px;">#</th>
                  <th>Produto / Descrição (Pesquise por Nome ou Código)</th>
                  <th class="center" style="width: 130px;">Qtd.</th>
                  <th class="right" style="width: 140px;">Valor Unitário</th>
                  <th class="right" style="width: 130px;">Subtotal</th>
                  <th class="center" style="width: 46px;"></th>
                </tr>
              </thead>
              <tbody id="qb-table-body">
                ${tabelaLinhasHtml}
              </tbody>
            </table>
          </div>

          <div class="qb-table-bottom-bar">
            <button type="button" class="qb-btn-add-item" id="btn-qb-add-row">
              ➕ Adicionar Linha de Produto
            </button>
            <div class="qb-quick-chips-wrap">
              <span class="qb-quick-chips-title">Inclusão Rápida:</span>
              ${itensRapidos.map((it, qIdx) => `
                <button type="button" class="qb-quick-chip" data-quick-idx="${qIdx}">
                  + ${it.nome} • ${formatarMoedaBR(it.preco)}
                </button>
              `).join("")}
            </div>
          </div>
        </div>

        <!-- 5. PARTE DE BAIXO: OBSERVAÇÕES & RESUMO FINANCEIRO -->
        <div class="qb-card">
          <div class="qb-bottom-grid">
            <div class="qb-notes-box">
              <label style="font-size:0.8rem; font-weight:800; color:#475569; text-transform:uppercase;">📝 Observações da Proposta Comercial:</label>
              <textarea class="qb-notes-textarea" id="qb-input-obs" placeholder="Termos de garantia, dados bancários do Grupo SJ, observações de entrega...">${escaparHtml(meta.observacoes || '')}</textarea>
            </div>

            <div class="qb-totals-panel">
              <div class="qb-totals-row">
                <span>Subtotal (${totalUnidades} unid.):</span>
                <strong id="qb-summary-subtotal">${formatarMoedaBR(subtotal)}</strong>
              </div>
              <div class="qb-totals-row discount-row" id="qb-summary-discount-row" style="display:${descontoCalculado > 0 ? 'flex' : 'none'};">
                <span id="qb-summary-discount-label">Desconto:</span>
                <strong id="qb-summary-discount">- ${formatarMoedaBR(descontoCalculado)}</strong>
              </div>
              <div class="qb-totals-row">
                <span>Frete / Entrega:</span>
                <div class="qb-price-field" style="height:32px;">
                  <span class="qb-currency-symbol">R$</span>
                  <input type="number" step="0.01" min="0" id="qb-input-frete" value="${(Number(meta.frete) || 0).toFixed(2)}" style="width:70px;" />
                </div>
              </div>

              <div class="qb-totals-divider"></div>

              <div class="qb-totals-grand-row">
                <div>
                  <span class="qb-grand-title">TOTAL DO ORÇAMENTO</span>
                  <span class="qb-grand-sub" id="qb-summary-pay-desc">${escaparHtml(meta.formaPagamento)}</span>
                </div>
                <strong class="qb-grand-val" id="qb-summary-grand-total">${formatarMoedaBR(totalGeral)}</strong>
              </div>

              <button type="button" class="qb-btn-generate-quote" id="btn-qb-generate-official-quote">
                <span>📄 Gerar Orçamento Timbrado Oficial →</span>
              </button>
            </div>
          </div>
        </div>

      </div>
    `;
  }

  function vincularEventosWorkspaceEditorOrcamento(quoteView) {
    const meta = state.orcamentoMetadados;

    // Voltar ao Catálogo
    document.getElementById("btn-qb-back-catalog")?.addEventListener("click", () => {
      fecharEmissorOrcamento();
    });

    // Histórico
    document.getElementById("btn-qb-history")?.addEventListener("click", () => {
      abrirModalHistoricoOrcamentos();
    });

    // Visualizar Folha Timbrada
    document.getElementById("btn-qb-preview-timbrado")?.addEventListener("click", () => {
      state.orcamentoModoVisao = "timbrado";
      renderizarTelaOrcamento();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    // Gerar Orçamento Timbrado Oficial (Top e Bottom)
    const acaoGerarTimbrado = () => {
      salvarOrcamentoNoHistorico();
      state.orcamentoModoVisao = "timbrado";
      renderizarTelaOrcamento();
      window.scrollTo({ top: 0, behavior: "smooth" });
      mostrarToast("📄 Orçamento Timbrado gerado com sucesso!", "success");
    };

    document.getElementById("btn-qb-generate-top")?.addEventListener("click", acaoGerarTimbrado);
    document.getElementById("btn-qb-generate-official-quote")?.addEventListener("click", acaoGerarTimbrado);

    // =========================================================================
    // ETAPA 1: CLIENTES & BUSCA INTELIGENTE
    // =========================================================================
    const searchInput = document.getElementById("qb-client-search-input");
    const searchResults = document.getElementById("qb-client-search-results");
    const btnToggleNewClient = document.getElementById("btn-qb-toggle-new-client");
    const newClientBox = document.getElementById("qb-new-client-box");
    const btnCloseNewClient = document.getElementById("btn-qb-close-new-client");
    const btnChangeClient = document.getElementById("btn-qb-change-client");
    const searchSection = document.getElementById("qb-client-search-section");
    const confirmedCard = document.getElementById("qb-client-confirmed-card");

    btnChangeClient?.addEventListener("click", () => {
      confirmedCard.style.display = "none";
      searchSection.style.display = "block";
      searchInput.value = "";
      searchInput.focus();
    });

    btnToggleNewClient?.addEventListener("click", () => {
      newClientBox.style.display = newClientBox.style.display === "none" ? "block" : "none";
      if (newClientBox.style.display === "block") {
        document.getElementById("qb-input-new-name")?.focus();
      }
    });

    btnCloseNewClient?.addEventListener("click", () => {
      newClientBox.style.display = "none";
    });

    if (searchInput) {
      searchInput.addEventListener("input", () => {
        const query = searchInput.value.trim().toLowerCase();
        if (!query) {
          searchResults.style.display = "none";
          searchResults.innerHTML = "";
          return;
        }

        const listaClientes = (window.SJ_DB && window.SJ_DB.clientes && typeof window.SJ_DB.clientes.listar === "function")
          ? window.SJ_DB.clientes.listar()
          : [];

        const limpoQuery = query.replace(/\D/g, "");
        const filtrados = listaClientes.filter((c) => {
          const nomeMatch = (c.nome || "").toLowerCase().includes(query);
          const emailMatch = (c.email || "").toLowerCase().includes(query);
          const doc = (c.cnpjCpf || c.cpf || "").replace(/\D/g, "");
          const fone = (c.whatsapp || c.cepTelefone || "").replace(/\D/g, "");
          const docMatch = limpoQuery && doc.includes(limpoQuery);
          const foneMatch = limpoQuery && fone.includes(limpoQuery);
          return nomeMatch || emailMatch || docMatch || foneMatch;
        });

        if (filtrados.length === 0) {
          searchResults.innerHTML = `
            <div style="padding: 12px; font-size: 0.82rem; color: #64748b; text-align: center;">
              Nenhum cliente encontrado com "<strong>${escaparHtml(searchInput.value)}</strong>".
              <button type="button" id="btn-qb-quick-add-from-search" style="margin-top: 6px; display: block; width: 100%; background: #fff5f2; border: 1px solid #fdba74; color: #c2410c; border-radius: 8px; padding: 6px; font-weight: 700; cursor: pointer;">+ Cadastrar este cliente</button>
            </div>
          `;
          searchResults.style.display = "block";

          document.getElementById("btn-qb-quick-add-from-search")?.addEventListener("click", () => {
            searchResults.style.display = "none";
            newClientBox.style.display = "block";
            const isNum = /^\d+$/.test(query.replace(/\D/g, ""));
            if (isNum && query.length >= 8) {
              const phoneInput = document.getElementById("qb-input-new-phone");
              if (phoneInput) phoneInput.value = searchInput.value;
              document.getElementById("qb-input-new-name")?.focus();
            } else {
              const nameInput = document.getElementById("qb-input-new-name");
              if (nameInput) nameInput.value = searchInput.value;
              document.getElementById("qb-input-new-phone")?.focus();
            }
          });
          return;
        }

        searchResults.innerHTML = filtrados.slice(0, 6).map((c) => `
          <div class="qb-client-dropdown-item" data-client-id="${c.id}">
            <div>
              <strong style="font-size:0.88rem; color:#0f172a;">${escaparHtml(c.nome)}</strong>
              <div style="font-size:0.75rem; color:#64748b;">📱 ${escaparHtml(c.whatsapp || c.cepTelefone || 'Sem tel')} • 📄 ${escaparHtml(c.cnpjCpf || c.cpf || 'Sem doc')}</div>
            </div>
            <span style="font-size:0.75rem; font-weight:800; color:#E84520;">Selecionar →</span>
          </div>
        `).join("");
        searchResults.style.display = "block";

        searchResults.querySelectorAll(".qb-client-dropdown-item").forEach((item) => {
          item.addEventListener("click", () => {
            const cid = item.dataset.clientId;
            const selecionado = filtrados.find((c) => String(c.id) === String(cid));
            if (selecionado) {
              meta.cliente = {
                nome: selecionado.nome || "",
                cnpjCpf: selecionado.cnpjCpf || selecionado.cpf || "",
                endereco: selecionado.endereco || "",
                bairroCidadeUf: selecionado.bairroCidadeUf || selecionado.cidade || "Umuarama / PR",
                cepTelefone: selecionado.whatsapp || selecionado.cepTelefone || "",
                email: selecionado.email || ""
              };
              searchResults.style.display = "none";
              searchSection.style.display = "none";
              newClientBox.style.display = "none";

              document.getElementById("qb-confirmed-name-text").textContent = meta.cliente.nome;
              document.getElementById("qb-confirmed-phone-text").textContent = meta.cliente.cepTelefone || "Não informado";
              document.getElementById("qb-confirmed-phone-text").href = "https://wa.me/55" + (meta.cliente.cepTelefone || "").replace(/\D/g, "");
              document.getElementById("qb-confirmed-doc-text").textContent = meta.cliente.cnpjCpf || "Não informado";
              document.getElementById("qb-confirmed-addr-text").textContent = (meta.cliente.endereco || "") + (meta.cliente.bairroCidadeUf ? " — " + meta.cliente.bairroCidadeUf : "");
              confirmedCard.style.display = "flex";

              mostrarToast(`Cliente <strong>${selecionado.nome}</strong> selecionado!`, "success");
            }
          });
        });
      });

      document.addEventListener("click", (e) => {
        if (!searchInput.contains(e.target) && !searchResults.contains(e.target)) {
          searchResults.style.display = "none";
        }
      });
    }

    // Formulário de Novo Cliente
    const formNewClient = document.getElementById("qb-form-inline-new-client");
    formNewClient?.addEventListener("submit", (e) => {
      e.preventDefault();
      const nome = document.getElementById("qb-input-new-name")?.value.trim();
      const phone = document.getElementById("qb-input-new-phone")?.value.trim();
      const doc = document.getElementById("qb-input-new-doc")?.value.trim();
      const addr = document.getElementById("qb-input-new-addr")?.value.trim();
      const city = document.getElementById("qb-input-new-city")?.value.trim() || "Umuarama / PR";

      if (!nome || !phone) {
        mostrarToast("Preencha Nome e WhatsApp.", "error");
        return;
      }

      const novoCliente = {
        id: "cli-" + Date.now(),
        nome,
        whatsapp: phone,
        cepTelefone: phone,
        cnpjCpf: doc,
        cpf: doc,
        endereco: addr,
        bairroCidadeUf: city,
        cidade: city,
        dataCadastro: new Date().toISOString()
      };

      if (window.SJ_DB && window.SJ_DB.clientes && typeof window.SJ_DB.clientes.salvar === "function") {
        window.SJ_DB.clientes.salvar(novoCliente);
      }

      meta.cliente = {
        nome: novoCliente.nome,
        cnpjCpf: novoCliente.cnpjCpf,
        endereco: novoCliente.endereco,
        bairroCidadeUf: novoCliente.bairroCidadeUf,
        cepTelefone: novoCliente.cepTelefone
      };

      newClientBox.style.display = "none";
      searchSection.style.display = "none";

      document.getElementById("qb-confirmed-name-text").textContent = meta.cliente.nome;
      document.getElementById("qb-confirmed-phone-text").textContent = meta.cliente.cepTelefone;
      document.getElementById("qb-confirmed-phone-text").href = "https://wa.me/55" + meta.cliente.cepTelefone.replace(/\D/g, "");
      document.getElementById("qb-confirmed-doc-text").textContent = meta.cliente.cnpjCpf || "Não informado";
      document.getElementById("qb-confirmed-addr-text").textContent = (meta.cliente.endereco || "") + (meta.cliente.bairroCidadeUf ? " — " + meta.cliente.bairroCidadeUf : "");
      confirmedCard.style.display = "flex";

      mostrarToast(`Cliente <strong>${novoCliente.nome}</strong> cadastrado e vinculado!`, "success");
    });

    // =========================================================================
    // ETAPA 2: FORMAS DE PAGAMENTO & DESCONTO
    // =========================================================================
    quoteView.querySelectorAll(".qb-pay-card").forEach((card) => {
      card.addEventListener("click", () => {
        quoteView.querySelectorAll(".qb-pay-card").forEach((c) => c.classList.remove("active"));
        card.classList.add("active");
        meta.formaPagamento = card.dataset.pay;

        const payDescEl = document.getElementById("qb-summary-pay-desc");
        if (payDescEl) payDescEl.textContent = meta.formaPagamento;

        if (meta.formaPagamento.includes("PIX") && meta.tipoDesconto === "nenhum") {
          meta.tipoDesconto = "vista5";
          atualizarBotoesDesconto();
        }
        recalcularTotaisWorkspace();
      });
    });

    function atualizarBotoesDesconto() {
      quoteView.querySelectorAll(".qb-discount-btn").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.discount === meta.tipoDesconto);
      });
      const customWrap = document.getElementById("qb-custom-discount-wrap");
      if (customWrap) customWrap.style.display = meta.tipoDesconto === "personalizado" ? "flex" : "none";
    }

    quoteView.querySelectorAll(".qb-discount-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        meta.tipoDesconto = btn.dataset.discount;
        atualizarBotoesDesconto();
        recalcularTotaisWorkspace();
      });
    });

    document.getElementById("qb-custom-discount-input")?.addEventListener("input", (e) => {
      meta.desconto = parseFloat(e.target.value) || 0;
      recalcularTotaisWorkspace();
    });

    document.getElementById("qb-input-frete")?.addEventListener("input", (e) => {
      meta.frete = parseFloat(e.target.value) || 0;
      recalcularTotaisWorkspace();
    });

    document.getElementById("qb-select-delivery")?.addEventListener("change", (e) => {
      meta.prazoEntrega = e.target.value;
    });

    document.getElementById("qb-select-validity")?.addEventListener("change", (e) => {
      meta.validade = e.target.value;
    });

    document.getElementById("qb-input-obs")?.addEventListener("input", (e) => {
      meta.observacoes = e.target.value;
    });

    // =========================================================================
    // ETAPA 3: AUTOCOMPLETE PREDITIVO E PESQUISA POR NOME / CÓDIGO
    // =========================================================================
    function vincularAutocompleteLinha(idx) {
      const inputEl = quoteView.querySelector(`.qb-product-search-input[data-idx="${idx}"]`);
      const dropdownEl = document.getElementById(`qb-product-predict-${idx}`);
      if (!inputEl || !dropdownEl) return;

      inputEl.addEventListener("input", () => {
        const query = inputEl.value.trim().toLowerCase();
        if (state.itensOrcamento[idx]) {
          state.itensOrcamento[idx].descricao = inputEl.value;
        }

        if (query.length < 1) {
          dropdownEl.style.display = "none";
          dropdownEl.innerHTML = "";
          return;
        }

        const todosItens = (typeof obterListaTodosItensCatalogoParaConsulta === "function")
          ? obterListaTodosItensCatalogoParaConsulta()
          : [];

        const correspondencias = todosItens.filter((it) => {
          const nomeMatch = (it.nome || "").toLowerCase().includes(query);
          const subMatch = (it.subtitulo || "").toLowerCase().includes(query);
          const marcaMatch = (it.marca || "").toLowerCase().includes(query);
          const codigoMatch = (it.codigo || "").toLowerCase().includes(query);
          return nomeMatch || subMatch || marcaMatch || codigoMatch;
        });

        if (correspondencias.length === 0) {
          dropdownEl.style.display = "none";
          return;
        }

        dropdownEl.innerHTML = correspondencias.slice(0, 8).map((item) => `
          <div class="qb-product-predict-item" data-idx="${idx}" data-price="${item.precoValor || 0}" data-desc="${escaparHtml(item.nome)}" data-sku="${escaparHtml(item.codigo || '')}">
            <div class="qb-prod-item-left">
              <img src="${item.imagem || 'assets/produtos/impressora-a1_mini.jpg'}" alt="" class="qb-prod-thumb" />
              <div class="qb-prod-details">
                <span class="qb-prod-name">${escaparHtml(item.nome)}</span>
                <div class="qb-prod-meta">
                  <span class="qb-prod-code-badge">${escaparHtml(item.codigo || 'PROD')}</span>
                  <span class="qb-prod-brand">${escaparHtml(item.marca || '')}</span>
                </div>
              </div>
            </div>
            <strong class="qb-prod-price">${formatarMoedaBR(item.precoValor || 0)}</strong>
          </div>
        `).join("");
        dropdownEl.style.display = "block";

        dropdownEl.querySelectorAll(".qb-product-predict-item").forEach((opt) => {
          opt.addEventListener("click", () => {
            const desc = opt.dataset.desc;
            const price = parseFloat(opt.dataset.price) || 0;
            const sku = opt.dataset.sku;

            if (state.itensOrcamento[idx]) {
              state.itensOrcamento[idx].descricao = desc;
              state.itensOrcamento[idx].precoUnitario = price;
              state.itensOrcamento[idx].codigo = sku;
            }

            inputEl.value = desc;
            dropdownEl.style.display = "none";

            const priceInput = quoteView.querySelector(`.qb-price-input[data-idx="${idx}"]`);
            if (priceInput) priceInput.value = price.toFixed(2);

            const rowTotEl = document.getElementById(`qb-row-total-${idx}`);
            if (rowTotEl) {
              const tot = (Number(state.itensOrcamento[idx].qtd) || 1) * price;
              rowTotEl.textContent = formatarMoedaBR(tot);
            }

            recalcularTotaisWorkspace();
          });
        });
      });

      document.addEventListener("click", (e) => {
        if (!inputEl.contains(e.target) && !dropdownEl.contains(e.target)) {
          dropdownEl.style.display = "none";
        }
      });
    }

    state.itensOrcamento.forEach((_, idx) => vincularAutocompleteLinha(idx));

    // Stepper de Quantidade (- e +)
    quoteView.querySelectorAll(".btn-qty-minus").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.idx);
        if (state.itensOrcamento[idx] && state.itensOrcamento[idx].qtd > 1) {
          state.itensOrcamento[idx].qtd -= 1;
          const inp = quoteView.querySelector(`.qb-qty-input[data-idx="${idx}"]`);
          if (inp) inp.value = state.itensOrcamento[idx].qtd;
          atualizarLinhaTotal(idx);
          recalcularTotaisWorkspace();
        }
      });
    });

    quoteView.querySelectorAll(".btn-qty-plus").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.idx);
        if (state.itensOrcamento[idx]) {
          state.itensOrcamento[idx].qtd = (Number(state.itensOrcamento[idx].qtd) || 0) + 1;
          const inp = quoteView.querySelector(`.qb-qty-input[data-idx="${idx}"]`);
          if (inp) inp.value = state.itensOrcamento[idx].qtd;
          atualizarLinhaTotal(idx);
          recalcularTotaisWorkspace();
        }
      });
    });

    quoteView.querySelectorAll(".qb-qty-input").forEach((inp) => {
      inp.addEventListener("input", (e) => {
        const idx = Number(e.target.dataset.idx);
        if (state.itensOrcamento[idx]) {
          state.itensOrcamento[idx].qtd = Math.max(1, parseInt(e.target.value) || 1);
          atualizarLinhaTotal(idx);
          recalcularTotaisWorkspace();
        }
      });
    });

    // Edição de Preço Unitário
    quoteView.querySelectorAll(".qb-price-input").forEach((inp) => {
      inp.addEventListener("input", (e) => {
        const idx = Number(e.target.dataset.idx);
        if (state.itensOrcamento[idx]) {
          state.itensOrcamento[idx].precoUnitario = parseFloat(e.target.value) || 0;
          atualizarLinhaTotal(idx);
          recalcularTotaisWorkspace();
        }
      });
    });

    function atualizarLinhaTotal(idx) {
      const rowTotEl = document.getElementById(`qb-row-total-${idx}`);
      if (rowTotEl && state.itensOrcamento[idx]) {
        const tot = (Number(state.itensOrcamento[idx].qtd) || 0) * (Number(state.itensOrcamento[idx].precoUnitario) || 0);
        rowTotEl.textContent = formatarMoedaBR(tot);
      }
    }

    // Excluir Linha
    quoteView.querySelectorAll(".qb-row-del-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.idx);
        if (state.itensOrcamento.length <= 1) {
          mostrarToast("O orçamento precisa de pelo menos 1 item.", "info");
          return;
        }
        state.itensOrcamento.splice(idx, 1);
        renderizarTelaOrcamento();
      });
    });

    // Adicionar Linha
    document.getElementById("btn-qb-add-row")?.addEventListener("click", () => {
      state.itensOrcamento.push({
        id: "item-" + Date.now(),
        descricao: "",
        codigo: "",
        qtd: 1,
        precoUnitario: 0
      });
      renderizarTelaOrcamento();
      const novoIdx = state.itensOrcamento.length - 1;
      const novoInput = quoteView.querySelector(`.qb-product-search-input[data-idx="${novoIdx}"]`);
      if (novoInput) novoInput.focus();
    });

    // Chips de Acesso Rápido
    const listaRapida = [
      { nome: "Filamento PLA Masterprint 1.75mm (1kg)", cod: "CÓD. 34", preco: 84.90 },
      { nome: "Filamento Bambu Lab PLA Basic RFID (1kg)", cod: "CÓD. 137", preco: 139.90 },
      { nome: "Impressora 3D Bambu Lab A1 Combo (AMS Lite)", cod: "BAMBU-02", preco: 4409.10 },
      { nome: "Impressora 3D Bambu Lab A1 Mini Combo", cod: "BAMBU-01", preco: 3509.10 },
      { nome: "Bico Hotend Aço Endurecido 0.4mm Bambu Lab", cod: "PECA-01", preco: 119.00 }
    ];

    quoteView.querySelectorAll(".qb-quick-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        const qIdx = Number(chip.dataset.quickIdx);
        const itemInfo = listaRapida[qIdx];
        if (itemInfo) {
          const ult = state.itensOrcamento[state.itensOrcamento.length - 1];
          if (ult && !ult.descricao && Number(ult.precoUnitario) === 0) {
            ult.descricao = itemInfo.nome;
            ult.codigo = itemInfo.cod;
            ult.precoUnitario = itemInfo.preco;
            ult.qtd = 1;
          } else {
            state.itensOrcamento.push({
              id: "item-" + Date.now(),
              descricao: itemInfo.nome,
              codigo: itemInfo.cod,
              qtd: 1,
              precoUnitario: itemInfo.preco
            });
          }
          renderizarTelaOrcamento();
          mostrarToast(`Item adicionado: <strong>${itemInfo.nome}</strong>`, "success");
        }
      });
    });

    function recalcularTotaisWorkspace() {
      const sub = state.itensOrcamento.reduce(
        (acc, it) => acc + (Number(it.qtd) || 0) * (Number(it.precoUnitario) || 0),
        0
      );

      let desc = Number(meta.desconto) || 0;
      if (meta.tipoDesconto === "vista5") {
        desc = Math.round(sub * 0.05 * 100) / 100;
        meta.desconto = desc;
      } else if (meta.tipoDesconto === "nenhum") {
        desc = 0;
        meta.desconto = 0;
      }

      // Atualiza texto do botão de 5% se ele existir
      const btn5 = document.getElementById("qb-btn-discount-5");
      if (btn5) {
        btn5.textContent = `5% à Vista (- ${formatarMoedaBR(Math.round(sub * 0.05 * 100) / 100)})`;
      }

      const fr = Number(meta.frete) || 0;
      const totGeral = Math.max(0, sub + fr - desc);

      const subEl = document.getElementById("qb-summary-subtotal");
      const descRowEl = document.getElementById("qb-summary-discount-row");
      const descEl = document.getElementById("qb-summary-discount");
      const grandEl = document.getElementById("qb-summary-grand-total");

      if (subEl) subEl.textContent = formatarMoedaBR(sub);
      if (descRowEl) descRowEl.style.display = desc > 0 ? "flex" : "none";
      if (descEl) descEl.textContent = "- " + formatarMoedaBR(desc);
      if (grandEl) grandEl.textContent = formatarMoedaBR(totGeral);
    }
  }

  function montarHtmlFolhaTimbradaOficial({ meta = {}, itens = [], vendedorNome = "Thiago Novais (Admin Oficial)" } = {}) {
    const cliente = meta.cliente || {};
    const listaItens = Array.isArray(itens) ? itens : [];

    const subtotal = listaItens.reduce(
      (acc, it) => acc + (Number(it.qtd) || 0) * (Number(it.precoUnitario) || 0),
      0
    );
    const frete = Number(meta.frete) || 0;
    const desconto = Number(meta.desconto) || 0;
    const totalGeral = Math.max(0, subtotal + frete - desconto);

    const linhasTabelaHtml = listaItens.map((item, idx) => {
      const descLinha = Number(item.descontoLinhaValor) || 0;
      const totBruto = (Number(item.qtd) || 0) * (Number(item.precoUnitario) || 0);
      const totLinha = Math.max(0, totBruto - descLinha);
      const detalhesExtra = [
        item.codigo ? `CÓD. ${escaparHtml(item.codigo)}` : "",
        item.observacaoLinha ? escaparHtml(item.observacaoLinha) : "",
        descLinha > 0 ? `Desconto item: - ${formatarMoedaBR(descLinha)}` : ""
      ].filter(Boolean).join(" • ");
      return `
        <tr class="quote-item-row">
          <td class="col-center item-num">${idx + 1}</td>
          <td>
            <div class="item-name">${escaparHtml(item.descricao || '')}</div>
            ${detalhesExtra ? `<div class="item-code">${detalhesExtra}</div>` : ''}
          </td>
          <td class="col-center item-qty">${item.qtd || 1}</td>
          <td class="col-right item-unit">${formatarMoedaBR(Number(item.precoUnitario) || 0)}</td>
          <td class="col-right item-total">${formatarMoedaBR(totLinha)}</td>
        </tr>
      `;
    }).join("");

    const subtotalLiquido = listaItens.reduce((acc, it) => {
      const descLinha = Number(it.descontoLinhaValor) || 0;
      const totBruto = (Number(it.qtd) || 0) * (Number(it.precoUnitario) || 0);
      return acc + Math.max(0, totBruto - descLinha);
    }, 0);
    const totalFinalLiquido = Math.max(0, subtotalLiquido + frete - desconto);

    return `
        <div class="quote-official-letterhead">
          
          <!-- FAIXA LARANJA DE TOPO -->
          <div class="quote-top-accent-bar"></div>

          <!-- MARCA D'ÁGUA SUTIL CENTRAL "SJ" -->
          <div class="quote-watermark-sj" aria-hidden="true">SJ</div>

          <!-- CABEÇALHO MODERNO -->
          <div class="quote-header-modern">
            <div class="header-brand-box">
              <div class="brand-logo-title">
                <span class="logo-loja">LOJA</span> <span class="logo-sj">SJ</span>
              </div>
              <div class="brand-slogan-lines">
                <p class="brand-slogan-main">Um grupo. Muitas soluções.</p>
                <p class="brand-slogan-sub">A mesma confiança.</p>
              </div>
            </div>

            <div class="header-doc-box">
              <div class="doc-badge-title">ORÇAMENTO / PROPOSTA COMERCIAL</div>
              <div class="doc-number-main">${escaparHtml(meta.numero || 'SJ-2026-0001')}</div>
              <div class="doc-emission-date">Emissão em ${escaparHtml(meta.data || obterDataHojeFormatada())}</div>
            </div>
          </div>

          <!-- CARDS FORNECEDOR E CLIENTE -->
          <div class="quote-cards-grid">
            <!-- FORNECEDOR -->
            <div class="quote-info-card">
              <div class="card-tag">FORNECEDOR</div>
              <div class="card-main-title">SJ NOVAIS E CIA LTDA</div>
              <div class="card-divider"></div>
              <div class="card-field-list">
                <div class="card-field"><strong>CNPJ</strong> <span>66.275.129/0001-10</span></div>
                <div class="card-field"><strong>Inscrição estadual</strong> <span>91222907-67</span></div>
                <div class="card-field"><strong>Endereço</strong> <span>Avenida Portugal, nº 6759</span></div>
                <div class="card-field"><strong>Bairro / Cidade / UF</strong> <span>Zona 1A - Umuarama/PR</span></div>
                <div class="card-field"><strong>Telefone</strong> <span>(44) 99135-1318</span></div>
                <div class="card-field"><strong>Vendedor</strong> <span>${escaparHtml(vendedorNome)}</span></div>
              </div>
            </div>

            <!-- CLIENTE -->
            <div class="quote-info-card">
              <div class="card-tag">CLIENTE</div>
                <div class="card-field"><strong>Documento (CPF/CNPJ)</strong> <span>${escaparHtml(cliente.cnpjCpf || 'Não informado')}</span></div>
                <div class="card-field"><strong>Endereço</strong> <span>${escaparHtml(cliente.endereco || 'Umuarama e Região')}</span></div>
                <div class="card-field"><strong>Cidade / UF</strong> <span>${escaparHtml(cliente.bairroCidadeUf || 'Umuarama / PR')}</span></div>
                <div class="card-field"><strong>Telefone / WhatsApp</strong> <span>${escaparHtml(cliente.cepTelefone || 'Não informado')}</span></div>
                <div class="card-field"><strong>E-mail</strong> <span>${escaparHtml(cliente.email || 'Não informado')}</span></div>
              </div>
            </div>
          </div>

          <!-- TÍTULO SEÇÃO ITENS -->
          <div class="quote-section-label">ITENS DO ORÇAMENTO</div>

          <!-- TABELA DE ITENS -->
          <div class="quote-table-wrapper">
            <table class="quote-items-table">
              <thead>
                <tr>
                  <th class="col-center" style="width: 44px;">ITEM</th>
                  <th>DESCRIÇÃO DO PRODUTO / SERVIÇO</th>
                  <th class="col-center" style="width: 48px;">QTD.</th>
                  <th class="col-right" style="width: 130px;">VALOR UNITÁRIO</th>
                  <th class="col-right" style="width: 130px;">VALOR TOTAL</th>
                </tr>
              </thead>
              <tbody>
                ${linhasTabelaHtml}
              </tbody>
            </table>
          </div>

          <!-- RESUMO FINANCEIRO (TOTAIS) -->
          <div class="quote-totals-container">
            <div class="totals-pill-box">
              <span class="totals-pill-lbl">Subtotal dos itens</span>
              <span class="totals-pill-val">${formatarMoedaBR(subtotalLiquido)}</span>
            </div>
            ${desconto > 0 ? `
              <div class="totals-pill-box discount-pill">
                <span class="totals-pill-lbl">Desconto comercial</span>
                <span class="totals-pill-val">- ${formatarMoedaBR(desconto)}</span>
              </div>
            ` : ''}
            ${frete > 0 ? `
              <div class="totals-pill-box">
                <span class="totals-pill-lbl">Frete / Entrega</span>
                <span class="totals-pill-val">+ ${formatarMoedaBR(frete)}</span>
              </div>
            ` : ''}
            <div class="totals-grand-highlight">
              <span class="grand-highlight-lbl">VALOR TOTAL</span>
              <span class="grand-highlight-val">${formatarMoedaBR(totalFinalLiquido)}</span>
            </div>
          </div>

          <!-- CONDIÇÕES COMERCIAIS & DADOS BANCÁRIOS -->
          <div class="quote-bottom-grid">
            <div class="bottom-col">
              <div class="bottom-col-title">CONDIÇÕES COMERCIAIS</div>
              <div class="bottom-field"><strong>Pagamento</strong> <span>${escaparHtml(meta.formaPagamento || 'PIX à vista (chave CNPJ)')}</span></div>
              <div class="bottom-field"><strong>Prazo de entrega</strong> <span>${escaparHtml(meta.prazoEntrega || 'Pronta entrega / imediato')}</span></div>
              <div class="bottom-field"><strong>Validade da proposta</strong> <span>${escaparHtml(meta.validade || '15 dias')}</span></div>
              <div class="bottom-warranty">${escaparHtml(meta.garantiaTexto || 'Garantia oficial do Grupo SJ em produtos novos lacrados.')}</div>
            </div>

            <div class="bottom-col">
              <div class="bottom-col-title">DADOS BANCÁRIOS / PIX</div>
              <div class="bottom-field"><strong>Favorecido</strong> <span>SJ NOVAIS E CIA LTDA</span></div>
              <div class="bottom-field"><strong>Chave PIX (CNPJ)</strong> <span>66.275.129/0001-10</span></div>
              <div class="bottom-subtext">WhatsApp para envio do comprovante</div>
              <div class="bottom-phone">(44) 99135-1318</div>
            </div>
          </div>

          <!-- OBSERVAÇÕES -->
          <div class="quote-observations-section">
            <div class="bottom-col-title">OBSERVAÇÕES</div>
            <p class="obs-text">${escaparHtml(meta.observacoes || 'Produtos novos com garantia oficial do Grupo SJ. Suporte técnico na Av. Portugal, 6759 - Umuarama/PR.')}</p>
          </div>

          <!-- ASSINATURAS -->
          <div class="quote-signatures-modern">
            <div class="modern-sig-col">
              <div class="modern-sig-line"></div>
              <div class="modern-sig-name">${escaparHtml(vendedorNome)}</div>
              <div class="modern-sig-role">Loja SJ 3D • Consultor técnico</div>
            </div>

            <div class="modern-sig-col">
              <div class="modern-sig-line"></div>
              <div class="modern-sig-name">${escaparHtml(cliente.nome || 'Ado Thiago RIBEIRO')}</div>
              <div class="modern-sig-role">De acordo / Aceite da proposta</div>
            </div>
          </div>

          <!-- RODAPÉ MODERNO -->
          <div class="quote-modern-footer">
            <span>Loja SJ 3D • Revendedor autorizado Bambu Lab e Masterprint</span>
            <span>Av. Portugal, 6759 • Umuarama/PR • (44) 99135-1318</span>
          </div>

        </div>
    `;
  }

  function renderizarFolhaTimbradaOrcamento(quoteView) {
    const meta = state.orcamentoMetadados || {};
    const vendedorNome = state.usuarioGoogle ? state.usuarioGoogle.nome : "Thiago Novais (Admin Oficial)";
    const folhaHtml = montarHtmlFolhaTimbradaOficial({
      meta,
      itens: state.itensOrcamento,
      vendedorNome
    });

    quoteView.innerHTML = `
      <!-- BARRA DE CONTROLE SUPERIOR DA FOLHA TIMBRADA -->
      <div class="quote-sheet-topbar no-print">
        <div class="topbar-left-actions">
          <button type="button" class="btn-topbar-action btn-back-catalog" id="btn-quote-back-editor">
            ← Voltar e Editar Orçamento
          </button>
          <div class="operator-badge-pill">
            <span class="operator-dot">●</span>
            <span>Operador: <strong>${escaparHtml(vendedorNome)}</strong></span>
          </div>
        </div>
        <div class="topbar-right-actions">
          <button type="button" class="btn-topbar-action" id="btn-quote-history">
            📂 Histórico
          </button>
          <button type="button" class="btn-topbar-action btn-save-quote" id="btn-quote-save">
            💾 Salvar Proposta
          </button>
          <button type="button" class="btn-topbar-action btn-send-wa" id="btn-quote-whatsapp">
            📱 Enviar no WhatsApp
          </button>
          <button type="button" class="btn-topbar-action btn-print-pdf" id="btn-quote-print">
            🖨️ Imprimir / Salvar PDF
          </button>
        </div>
      </div>

      <!-- FOLHA TIMBRADA A4 PADRÃO OFICIAL GRUPO SJ -->
      <div class="quote-paper-container">
        ${folhaHtml}
      </div>
    `;
  }

  function vincularEventosFolhaTimbradaOrcamento(quoteView) {
    document.getElementById("btn-quote-back-editor")?.addEventListener("click", () => {
      state.orcamentoModoVisao = "editor";
      renderizarTelaOrcamento();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    document.getElementById("btn-quote-history")?.addEventListener("click", () => {
      abrirModalHistoricoOrcamentos();
    });

    document.getElementById("btn-quote-save")?.addEventListener("click", () => {
      salvarOrcamentoNoHistorico();
      mostrarToast("💾 Proposta salva com sucesso no histórico!", "success");
    });

    document.getElementById("btn-quote-whatsapp")?.addEventListener("click", async () => {
      salvarOrcamentoNoHistorico();
      const meta = state.orcamentoMetadados;
      const subtotal = state.itensOrcamento.reduce(
        (acc, it) => acc + (Number(it.qtd) || 0) * (Number(it.precoUnitario) || 0),
        0
      );
      const totalGeral = Math.max(0, subtotal + (Number(meta.frete) || 0) - (Number(meta.desconto) || 0));

      const foneCliente = (meta.cliente && meta.cliente.cepTelefone) ? meta.cliente.cepTelefone.replace(/\D/g, "") : "";
      const foneDestino = foneCliente.length >= 10 ? ("55" + foneCliente) : "5544991351318";

      const itensTexto = state.itensOrcamento.map((it, idx) => {
        const rowTot = (Number(it.qtd) || 0) * (Number(it.precoUnitario) || 0);
        return `*${idx + 1}.* ${it.descricao} (${it.qtd}x) — ${formatarMoedaBR(rowTot)}`;
      }).join("\n");

      const mensagem = `*ORÇAMENTO COMERCIAL — GRUPO SJ 3D*\n` +
        `*Nº Proposta:* ${meta.numero || 'SJ-2026'}\n` +
        `*Data:* ${meta.data || obterDataHojeFormatada()}\n` +
        `*Cliente:* ${(meta.cliente && meta.cliente.nome) || 'Cliente'}\n\n` +
        `*ITENS DA PROPOSTA:*\n${itensTexto}\n\n` +
        `*Subtotal:* ${formatarMoedaBR(subtotal)}\n` +
        (meta.desconto > 0 ? `*Desconto:* - ${formatarMoedaBR(meta.desconto)}\n` : "") +
        (meta.frete > 0 ? `*Frete:* + ${formatarMoedaBR(meta.frete)}\n` : "") +
        `*VALOR TOTAL:* ${formatarMoedaBR(totalGeral)}\n\n` +
        `*Forma de Pagamento:* ${meta.formaPagamento}\n` +
        `*Prazo de Entrega:* ${meta.prazoEntrega}\n` +
        `*Validade:* ${meta.validade}\n\n` +
        `*Chave PIX (CNPJ):* 66.275.129/0001-10\n` +
        `*Loja SJ 3D* — Av. Portugal, 6759 - Umuarama/PR\n` +
        `Dúvidas ou fechamento: (44) 99135-1318\n\n` +
        `📄 _Segue anexo o documento oficial da proposta em PDF timbrado._`;

      const btnWa = document.getElementById("btn-quote-whatsapp");
      const textoOrigWa = btnWa ? btnWa.innerHTML : "";
      if (btnWa) {
        btnWa.disabled = true;
        btnWa.innerHTML = `⏳ Gerando PDF...`;
      }
      mostrarToast("⏳ Gerando PDF timbrado da proposta para o WhatsApp...", "info");

      const elementoFolha = quoteView.querySelector(".quote-official-letterhead") || document.querySelector(".quote-official-letterhead");
      let pdfGerado = null;

      if (window.html2pdf && elementoFolha) {
        pdfGerado = await gerarPdfOrcamentoBlob(elementoFolha);
      }

      if (btnWa) {
        btnWa.disabled = false;
        btnWa.innerHTML = textoOrigWa;
      }

      if (pdfGerado && pdfGerado.blob) {
        const pdfFile = new File([pdfGerado.blob], pdfGerado.nomeArquivo, { type: "application/pdf" });

        // Tentativa de Web Share API com envio direto de arquivo (Dispositivos Móveis e navegadores suportados)
        if (navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
          try {
            await navigator.share({
              title: `Orçamento ${meta.numero || 'SJ-2026'} — Grupo SJ 3D`,
              text: mensagem,
              files: [pdfFile]
            });
            mostrarToast("✅ Proposta e PDF compartilhados no WhatsApp!", "success");
            return;
          } catch (shareErr) {
            if (shareErr.name === "AbortError") {
              return;
            }
            console.warn("Web Share falhou, usando fluxo alternativo:", shareErr);
          }
        }

        // Fluxo Desktop / Navegadores sem suporte a compartilhamento direto de arquivo:
        // 1. Download automático do arquivo PDF
        const blobUrl = URL.createObjectURL(pdfGerado.blob);
        const linkDownload = document.createElement("a");
        linkDownload.href = blobUrl;
        linkDownload.download = pdfGerado.nomeArquivo;
        document.body.appendChild(linkDownload);
        linkDownload.click();
        document.body.removeChild(linkDownload);
        setTimeout(() => URL.revokeObjectURL(blobUrl), 20000);

        // 2. Abertura do WhatsApp Web com mensagem pré-formatada
        const waUrl = `https://wa.me/${foneDestino}?text=${encodeURIComponent(mensagem)}`;
        window.open(waUrl, "_blank");

        // 3. Exibir Modal Orientador elegante para o operador anexar no WhatsApp
        abrirModalOrientacaoPdfWhatsApp({
          numero: meta.numero || "SJ-2026",
          nomeArquivo: pdfGerado.nomeArquivo,
          foneDestino: foneDestino,
          waUrl: waUrl,
          blob: pdfGerado.blob
        });
      } else {
        // Fallback caso html2pdf não esteja disponível
        window.open(`https://wa.me/${foneDestino}?text=${encodeURIComponent(mensagem)}`, "_blank");
        window.print();
      }
    });

    document.getElementById("btn-quote-print")?.addEventListener("click", async () => {
      salvarOrcamentoNoHistorico();
      const elementoFolha = quoteView.querySelector(".quote-official-letterhead") || document.querySelector(".quote-official-letterhead");
      if (window.html2pdf && elementoFolha) {
        mostrarToast("⏳ Gerando e baixando PDF oficial...", "info");
        const meta = state.orcamentoMetadados;
        const nomeArquivo = `Orcamento-${meta.numero || 'SJ-2026'}.pdf`;
        const opt = obterConfiguracaoHtml2Pdf(nomeArquivo);
        try {
          await window.html2pdf().set(opt).from(elementoFolha).save();
          mostrarToast("📄 PDF baixado com sucesso!", "success");
        } catch (err) {
          console.warn("Falha no download via html2pdf, abrindo impressão padrão:", err);
          window.print();
        }
      } else {
        window.print();
      }
    });
  }

  function obterConfiguracaoHtml2Pdf(nomeArquivo) {
    return {
      margin: [6, 6, 6, 6],
      filename: nomeArquivo,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: {
        scale: 2,
        useCORS: true,
        logging: false,
        scrollY: 0,
        letterRendering: true
      },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      pagebreak: {
        mode: ['css', 'legacy'],
        avoid: [
          '.quote-header-modern',
          '.quote-cards-grid',
          '.quote-info-card',
          '.quote-section-label',
          '.quote-table-wrapper',
          '.quote-items-table tr',
          '.quote-item-row',
          '.quote-totals-container',
          '.totals-pill-box',
          '.totals-grand-highlight',
          '.quote-bottom-grid',
          '.bottom-col',
          '.quote-observations-section',
          '.quote-signatures-modern',
          '.modern-sig-col',
          '.quote-modern-footer'
        ]
      }
    };
  }

  async function gerarPdfOrcamentoBlob(elemento) {
    if (!window.html2pdf || !elemento) return null;
    const meta = state.orcamentoMetadados;
    const nomeArquivo = `Orcamento-${meta.numero || 'SJ-2026'}.pdf`;
    const opt = obterConfiguracaoHtml2Pdf(nomeArquivo);
    try {
      const pdfBlob = await window.html2pdf().set(opt).from(elemento).output('blob');
      return { blob: pdfBlob, nomeArquivo };
    } catch (err) {
      console.warn("Falha ao gerar blob do PDF:", err);
      return null;
    }
  }

  function abrirModalOrientacaoPdfWhatsApp(dados) {
    const modalExistente = document.getElementById("modal-pdf-wa-guide");
    if (modalExistente) modalExistente.remove();

    const { numero, nomeArquivo, waUrl, blob } = dados;

    const modal = document.createElement("div");
    modal.id = "modal-pdf-wa-guide";
    modal.className = "modal-pdf-wa-overlay";
    modal.innerHTML = `
      <div class="modal-pdf-wa-card">
        <button type="button" class="modal-pdf-wa-close" id="btn-close-pdf-wa-guide" title="Fechar">&times;</button>
        
        <div class="modal-pdf-wa-header">
          <div class="modal-pdf-wa-badge">
            <span class="icon-file">📄</span>
            <span class="icon-wa">🟢</span>
          </div>
          <h3 class="modal-pdf-wa-title">PDF do Orçamento Salvo!</h3>
          <p class="modal-pdf-wa-subtitle">
            O arquivo <strong>${escaparHtml(nomeArquivo)}</strong> foi baixado e a conversa do WhatsApp foi aberta.
          </p>
        </div>

        <div class="modal-pdf-wa-steps">
          <div class="pdf-step-item">
            <div class="pdf-step-num">1</div>
            <div class="pdf-step-body">
              <strong>Arquivo na pasta Downloads</strong>
              <p>O PDF timbrado oficial de alta resolução já está salvo no seu dispositivo.</p>
            </div>
          </div>
          <div class="pdf-step-item">
            <div class="pdf-step-num">2</div>
            <div class="pdf-step-body">
              <strong>Anexe no WhatsApp</strong>
              <p>Na aba do WhatsApp que se abriu, clique em <strong>📎 Anexar &gt; Documento</strong> ou apenas <strong>arraste e solte</strong> o PDF baixado dentro da conversa.</p>
            </div>
          </div>
          <div class="pdf-step-item">
            <div class="pdf-step-num">3</div>
            <div class="pdf-step-body">
              <strong>Envio concluído</strong>
              <p>O cliente receberá o texto da proposta e a folha timbrada oficial para aprovação imediata!</p>
            </div>
          </div>
        </div>

        <div class="modal-pdf-wa-actions">
          <a href="${escaparHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn-pdf-wa-openchat">
            💬 Abrir Conversa no WhatsApp
          </a>
          <button type="button" class="btn-pdf-wa-redownload" id="btn-guide-redownload">
            📥 Baixar Novamente PDF
          </button>
          <button type="button" class="btn-pdf-wa-ok" id="btn-guide-ok">
            Entendido, tudo pronto!
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    const fechar = () => {
      modal.classList.add("fade-out");
      setTimeout(() => modal.remove(), 250);
    };

    document.getElementById("btn-close-pdf-wa-guide")?.addEventListener("click", fechar);
    document.getElementById("btn-guide-ok")?.addEventListener("click", fechar);
    modal.addEventListener("click", (e) => {
      if (e.target === modal) fechar();
    });

    document.getElementById("btn-guide-redownload")?.addEventListener("click", () => {
      if (blob) {
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = blobUrl;
        a.download = nomeArquivo;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
        mostrarToast("📥 PDF baixado novamente!", "success");
      }
    });
  }


  function recalcularTotaisOrcamentoAoVivo() {
    const subtotal = state.itensOrcamento.reduce(
      (acc, it) => acc + (Number(it.qtd) || 0) * (Number(it.precoUnitario) || 0),
      0
    );
    const frete = Number(state.orcamentoMetadados.frete) || 0;
    const desconto = Number(state.orcamentoMetadados.desconto) || 0;
    const totalGeral = Math.max(0, subtotal + frete - desconto);

    const subtotalEl = document.getElementById("quote-val-subtotal");
    const grandTotalEl = document.getElementById("quote-val-grand-total");

    if (subtotalEl) subtotalEl.textContent = formatarMoedaBR(subtotal);
    if (grandTotalEl) grandTotalEl.textContent = formatarMoedaBR(totalGeral);
  }

  function salvarOrcamentoNoHistorico() {
    const meta = state.orcamentoMetadados;
    const clienteNome = (meta.cliente && meta.cliente.nome) ? meta.cliente.nome.trim() : "Cliente Balcão";
    const subtotal = state.itensOrcamento.reduce(
      (acc, it) => acc + (Number(it.qtd) || 0) * (Number(it.precoUnitario) || 0),
      0
    );
    const frete = Number(meta.frete) || 0;
    const desconto = Number(meta.desconto) || 0;
    const total = Math.max(0, subtotal + frete - desconto);

    const proposta = {
      id: meta.numero,
      dataHoraSalvo: new Date().toISOString(),
      vendedor: state.usuarioGoogle ? state.usuarioGoogle.nome : "Operador",
      clienteNome: clienteNome,
      status: meta.status || "pendente",
      total: total,
      itensQtd: state.itensOrcamento.length,
      metadados: JSON.parse(JSON.stringify(meta)),
      itens: JSON.parse(JSON.stringify(state.itensOrcamento))
    };

    try {
      if (window.SJ_DB && window.SJ_DB.orcamentos) {
        window.SJ_DB.orcamentos.salvar(proposta);
      } else {
        const raw = localStorage.getItem(STORAGE_KEY_ORCAMENTOS);
        let lista = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(lista)) lista = [];
        const idx = lista.findIndex((p) => p.id === proposta.id);
        if (idx >= 0) lista[idx] = proposta;
        else lista.unshift(proposta);
        localStorage.setItem(STORAGE_KEY_ORCAMENTOS, JSON.stringify(lista));
      }
      mostrarToast(`✅ Orçamento <strong>${meta.numero}</strong> salvo com sucesso!`, "success");
    } catch (_) {
      mostrarToast("Erro ao salvar proposta no banco de dados.", "error");
    }
  }

  function renderizarListaHistorico() {
    const listEl = document.getElementById("quote-history-list");
    if (!listEl) return;

    let lista = [];
    if (window.SJ_DB && window.SJ_DB.orcamentos) {
      lista = window.SJ_DB.orcamentos.listar({
        status: state.historicoFiltroStatus,
        busca: state.historicoBusca
      });
    } else {
      try {
        const raw = localStorage.getItem(STORAGE_KEY_ORCAMENTOS);
        lista = raw ? JSON.parse(raw) : [];
      } catch (_) { }
    }

    if (!Array.isArray(lista) || lista.length === 0) {
      listEl.innerHTML = `
        <div style="text-align: center; padding: 36px 16px; color: var(--text-muted);">
          <p style="font-size: 0.95rem; margin-bottom: 6px;">Nenhum orçamento encontrado com os filtros atuais.</p>
          <small>Ao preencher uma proposta, clique em "Salvar Proposta" para gravá-la no banco de dados.</small>
        </div>
      `;
      return;
    }

    const statusLabels = {
      pendente: "Pendente",
      aprovado: "Aprovado",
      faturado: "Faturado",
      cancelado: "Cancelado"
    };

    listEl.innerHTML = lista.map((p, idx) => {
      const statusAtivo = p.status || "pendente";
      const safeId = escaparHtml(p.id || "");
      const safeStatus = escaparHtml(statusAtivo);

      return `
        <div class="quote-history-item" data-history-idx="${idx}">
          <div style="display:flex; flex-direction:column; gap:4px;">
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
              <strong style="color:var(--text-black); font-size:0.95rem;">${safeId}</strong>
              <span class="quote-status-tag status-${safeStatus}">
                ${escaparHtml(statusLabels[statusAtivo] || statusAtivo)}
              </span>
              <span style="font-size:0.75rem; color:var(--text-muted);">${escaparHtml(p.metadados?.data || "")}</span>
              <span style="font-size:0.75rem; color:var(--text-muted);">• Vendedor: <strong>${escaparHtml(p.vendedor || "")}</strong></span>
            </div>
            <div style="font-size:0.83rem; color:#4b5563;">
              <strong>Cliente:</strong> ${escaparHtml(p.clienteNome || "Não informado")} • <strong>${Number(p.itensQtd || 0)} itens</strong>
            </div>
          </div>
          <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
            <strong style="font-size:1.05rem; color:#E84520;">${formatarMoedaBR(p.total)}</strong>
            
            <select class="history-item-status-sel" data-status-id="${safeId}" style="font-size:0.75rem; font-weight:700; border:1px solid #d4d4d8; border-radius:4px; padding:3px 6px; background:#fff;">
              <option value="pendente" ${statusAtivo === 'pendente' ? 'selected' : ''}>Pendente</option>
              <option value="aprovado" ${statusAtivo === 'aprovado' ? 'selected' : ''}>Aprovado</option>
              <option value="faturado" ${statusAtivo === 'faturado' ? 'selected' : ''}>Faturado</option>
              <option value="cancelado" ${statusAtivo === 'cancelado' ? 'selected' : ''}>Cancelado</option>
            </select>

            <button type="button" class="btn-history-load" data-load-id="${safeId}" style="background:#18181b; color:#fff; border:none; padding:6px 12px; border-radius:6px; font-size:0.78rem; font-weight:700; cursor:pointer;">
              Abrir
            </button>
            <button type="button" class="btn-history-del" data-del-id="${safeId}" style="background:none; border:none; color:#ef4444; font-size:1.1rem; cursor:pointer; padding:4px;" title="Excluir">
              &times;
            </button>
          </div>
        </div>
      `;
    }).join("");

    listEl.querySelectorAll("[data-status-id]").forEach((sel) => {
      sel.addEventListener("change", (e) => {
        const id = sel.dataset.statusId;
        const novoStatus = e.target.value;
        if (window.SJ_DB && window.SJ_DB.orcamentos) {
          window.SJ_DB.orcamentos.atualizarStatus(id, novoStatus);
        }
        renderizarListaHistorico();
      });
    });

    listEl.querySelectorAll("[data-load-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.loadId;
        const p = (window.SJ_DB && window.SJ_DB.orcamentos) ? window.SJ_DB.orcamentos.obter(id) : lista.find((x) => x.id === id);
        if (p) {
          fecharModalHistoricoOrcamentos();
          abrirEmissorOrcamento(p);
        }
      });
    });

    listEl.querySelectorAll("[data-del-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.delId;
        if (confirm(`Excluir o orçamento ${id} do banco de dados?`)) {
          if (window.SJ_DB && window.SJ_DB.orcamentos) {
            window.SJ_DB.orcamentos.excluir(id);
          }
          renderizarListaHistorico();
        }
      });
    });
  }

  function abrirModalHistoricoOrcamentos() {
    const modal = document.getElementById("modal-quote-history");
    if (!modal) return;

    renderizarListaHistorico();

    // Filtros de status (Todos, Pendentes, Aprovados, Faturados, Cancelados)
    document.querySelectorAll("[data-status-filter]").forEach((pill) => {
      pill.onclick = () => {
        state.historicoFiltroStatus = pill.dataset.statusFilter;
        document.querySelectorAll("[data-status-filter]").forEach((p) => {
          p.classList.toggle("active", p === pill);
        });
        renderizarListaHistorico();
      };
    });

    // Busca rápida no histórico
    const searchInp = document.getElementById("history-search-input");
    if (searchInp) {
      searchInp.value = state.historicoBusca;
      searchInp.oninput = (e) => {
        state.historicoBusca = e.target.value;
        renderizarListaHistorico();
      };
    }

    // Backup: Exportar arquivo .json
    const btnExp = document.getElementById("btn-backup-export");
    if (btnExp) {
      btnExp.onclick = () => {
        if (window.SJ_DB && window.SJ_DB.backup) {
          window.SJ_DB.backup.baixarBackupArquivo();
          mostrarToast("📦 Arquivo de backup (.json) baixado com sucesso!", "success");
        } else {
          mostrarToast("Backup indisponível no momento.", "warning");
        }
      };
    }

    // Backup: Importar arquivo .json
    const fileInp = document.getElementById("input-backup-import");
    if (fileInp) {
      fileInp.onchange = (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;

        // Validação de tipo e tamanho
        if (!file.name.toLowerCase().endsWith(".json") && file.type !== "application/json") {
          mostrarToast("Formato inválido. Selecione um arquivo de backup no formato .json.", "warning");
          fileInp.value = "";
          return;
        }

        if (file.size > 5 * 1024 * 1024) {
          mostrarToast("Arquivo muito grande. O tamanho máximo permitido para backup é de 5 MB.", "warning");
          fileInp.value = "";
          return;
        }

        const reader = new FileReader();
        reader.onload = (ev) => {
          if (window.SJ_DB && window.SJ_DB.backup) {
            const res = window.SJ_DB.backup.importarJson(ev.target.result);
            if (res.sucesso) {
              mostrarToast(
                `✅ Banco restaurado: ${res.totalOrcamentos} orçamentos e ${res.totalClientes} clientes!`,
                "success"
              );
              renderizarListaHistorico();
            } else {
              mostrarToast("Erro na importação: " + res.mensagem, "error");
            }
          }
          fileInp.value = "";
        };
        reader.readAsText(file);
      };
    }

    modal.style.display = "flex";
  }

  function fecharModalHistoricoOrcamentos() {
    const modal = document.getElementById("modal-quote-history");
    if (modal) modal.style.display = "none";
  }

  function enviarOrcamentoWhatsApp() {
    const meta = state.orcamentoMetadados;
    const cliente = meta.cliente || {};
    const { loja } = window.SITE_DATA;
    const vendedor = state.usuarioGoogle ? state.usuarioGoogle.nome : "Loja SJ 3D";

    const subtotal = state.itensOrcamento.reduce(
      (acc, it) => acc + (Number(it.qtd) || 0) * (Number(it.precoUnitario) || 0),
      0
    );
    const frete = Number(meta.frete) || 0;
    const desconto = Number(meta.desconto) || 0;
    const total = Math.max(0, subtotal + frete - desconto);

    const linhasItens = state.itensOrcamento.map((it, i) => {
      const totItem = (Number(it.qtd) || 0) * (Number(it.precoUnitario) || 0);
      return `${i + 1}. *${it.descricao}*\n   ${it.qtd} un x ${formatarMoedaBR(it.precoUnitario)} = *${formatarMoedaBR(totItem)}*`;
    }).join("\n");

    const freteStr = frete > 0 ? `\n*Frete:* ${formatarMoedaBR(frete)}` : "";
    const descontoStr = desconto > 0 ? `\n*Desconto:* -${formatarMoedaBR(desconto)}` : "";
    const clienteCpfStr = cliente.cnpjCpf ? `\n*CPF/CNPJ:* ${cliente.cnpjCpf}` : "";
    const clienteCidadeStr = cliente.bairroCidadeUf ? `\n*Cidade/UF:* ${cliente.bairroCidadeUf}` : "";
    const obsStr = meta.observacoes ? `\n\n*Observações:* ${meta.observacoes}` : "";

    const msg =
      `📄 *PROPOSTA COMERCIAL / ORÇAMENTO*
*Empresa:* ${loja.razaoSocial} — CNPJ: ${loja.cnpj}
*Endereço:* ${loja.logradouroNumero} — ${loja.cidadeUf}
*Telefone:* ${loja.whatsappFormatado}

*Orçamento:* ${meta.numero} | *Data:* ${meta.data}
*Vendedor Responsável:* ${vendedor}

━━━━━━━━━━━━━━━━━━━━━
*DADOS DO CLIENTE:*
*Nome:* ${cliente.nome || "A/C Cliente"}${clienteCpfStr}${clienteCidadeStr}

━━━━━━━━━━━━━━━━━━━━━
*ITENS DO ORÇAMENTO:*
${linhasItens}

━━━━━━━━━━━━━━━━━━━━━
*Subtotal:* ${formatarMoedaBR(subtotal)}${freteStr}${descontoStr}
*TOTAL DO ORÇAMENTO:* ${formatarMoedaBR(total)}

*Condições de Pagamento:* ${meta.formaPagamento}
*Prazo de Entrega:* ${meta.prazoEntrega}
*Validade da Proposta:* ${meta.validade}${obsStr}

Agradecemos a confiança! Ficamos à disposição para esclarecimentos e fechamento do pedido.`;

    let telDestino = loja.whatsapp;
    if (cliente.cepTelefone) {
      const limpo = cliente.cepTelefone.replace(/\D/g, "");
      if (limpo.length >= 10) {
        telDestino = limpo.startsWith("55") ? limpo : ("55" + limpo);
      }
    }

    const url = `https://wa.me/${telDestino}?text=${encodeURIComponent(msg)}`;
    window.open(url, "_blank");
  }

  // =========================================================================
  // 10. PAINEL ADMINISTRATIVO DE GESTÃO DO SITE (CMS: PRODUTOS, FOTOS, PREÇOS & BANNER)
  // =========================================================================

  const cmsState = {
    abaAtiva: "inicio",
    modoVisao: "skus", // Lista plana única (visão "Por produto" removida)
    categoriaFiltro: "filamentos", // Abre por padrão em Filamentos
    marcaFiltro: "todas", // "todas" | "Masterprint" | "Bambu Lab"
    formatoBambuFiltro: "todos", // "todos" | "carretel" | "refil"
    tipoFilamentoFiltro: "todos", // "todos" | "PLA" | "PLA Silk" | "PETG" | "TPU Flex" | "ABS" | "Glitter"
    estoqueFiltro: "todos",
    semClassificacaoFiltro: false,
    busca: "",
    filtrosAntesBusca: null,
    paginaSkus: 1,
    porPaginaSkus: 50,
    sortCol: "cor",
    sortDir: "ascending",
    expandedModels: new Set(),
    selectedKeys: new Set(),
    ultimoFiltradosKeys: [],
    pendingEdits: new Map(),
    ultimoUndoSnapshot: null,
    quotesCache: [],
    profilesCache: [],
    lgpdCache: [],
    produtoEditandoId: null,
    coresTempEditando: [],
    chavePaletaEditando: null
  };

  function mapearChavePaletaSiteData(usaCoresDinamicas) {
    const mapa = {
      bambu: "coresBambuLab",
      maxprint: "coresMaxPrint",
      plasilk: "coresPlaSilk",
      petg: "coresPetg",
      tpu: "coresTpu",
      absespeciais: "coresAbsEspeciais"
    };
    return mapa[usaCoresDinamicas] || null;
  }

  function extrairNumeroDePrecoBR(textoPreco) {
    if (!textoPreco) return 0;
    const str = String(textoPreco).trim();
    const limpo = str.replace(/[^\d.,]/g, "");
    if (!limpo) return 0;
    if (limpo.includes(",")) {
      return Number(limpo.replace(/\./g, "").replace(",", ".")) || 0;
    }
    return Number(limpo) || 0;
  }

  function formatarTextoPrecoPadrao(valorStrOuNum) {
    const str = String(valorStrOuNum || "").trim();
    if (!str) return "";
    if (str.toUpperCase().startsWith("R$")) return str;
    const num = extrairNumeroDePrecoBR(str);
    if (num > 0) {
      return "R$ " + num.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    return str;
  }

  // Valida e comprime imagem enviada pelo computador/celular via HTML5 Canvas
  function comprimirImagemUpload(file, maxWidth = 900, quality = 0.84) {
    return new Promise((resolve, reject) => {
      if (!file) {
        return reject(new Error("Nenhum arquivo selecionado"));
      }

      // Validação estrita de tipo MIME seguro (proíbe SVGs executáveis, scripts e binários)
      const TIPOS_PERMITIDOS = ["image/jpeg", "image/png", "image/webp", "image/jpg"];
      const fileType = (file.type || "").toLowerCase();
      if (!TIPOS_PERMITIDOS.includes(fileType)) {
        return reject(new Error("Formato inválido. Apenas imagens JPG, PNG ou WEBP são permitidas."));
      }

      // Limite de tamanho máximo: 8 MB
      const TAMANHO_MAX = 8 * 1024 * 1024;
      if (file.size > TAMANHO_MAX) {
        return reject(new Error("Imagem muito pesada. O tamanho máximo permitido é de 8 MB."));
      }

      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          let w = img.width;
          let h = img.height;
          if (w > maxWidth) {
            h = Math.round((h * maxWidth) / w);
            w = maxWidth;
          }
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = "#FFFFFF";
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL("image/jpeg", quality);
          resolve(dataUrl);
        };
        img.onerror = () => reject(new Error("Arquivo corrompido ou formato de imagem não renderizável."));
        img.src = ev.target.result;
      };
      reader.onerror = () => reject(new Error("Erro ao ler o arquivo selecionado."));
      reader.readAsDataURL(file);
    });
  }

  // =========================================================================
  // MÓDULO 1: GERADOR E IMPRESSÃO DE QR CODE (ETIQUETAS DO PRODUTO & CARTELA)
  // =========================================================================

  function gerarQrSvgOuCanvas(texto, tamanho = 120) {
    if (typeof qrcode === "function") {
      try {
        const qr = qrcode(0, "M");
        qr.addData(String(texto));
        qr.make();
        return qr.createSvgTag({ scalable: true, margin: 1 });
      } catch (err) {
        console.warn("[QR Code] Falha no qrcode-generator, gerando fallback SVG:", err);
      }
    }
    // Fallback visual limpo
    return `
      <svg viewBox="0 0 100 100" width="${tamanho}" height="${tamanho}" style="display:block; max-width:100%;">
        <rect width="100" height="100" fill="#fff" />
        <rect x="8" y="8" width="28" height="28" fill="#18181b" />
        <rect x="14" y="14" width="16" height="16" fill="#fff" />
        <rect x="18" y="18" width="8" height="8" fill="#F04E23" />
        <rect x="64" y="8" width="28" height="28" fill="#18181b" />
        <rect x="70" y="14" width="16" height="16" fill="#fff" />
        <rect x="74" y="18" width="8" height="8" fill="#F04E23" />
        <rect x="8" y="64" width="28" height="28" fill="#18181b" />
        <rect x="14" y="70" width="16" height="16" fill="#fff" />
        <rect x="18" y="74" width="8" height="8" fill="#F04E23" />
        <rect x="44" y="44" width="12" height="12" fill="#18181b" />
        <rect x="64" y="64" width="10" height="10" fill="#18181b" />
        <rect x="78" y="78" width="14" height="14" fill="#18181b" />
      </svg>
    `;
  }

  function renderizarQrCodeHtml(container, texto, tamanho = 120) {
    if (!container) return;
    const svgTag = gerarQrSvgOuCanvas(texto, tamanho);
    container.innerHTML = svgTag;
    const svgEl = container.querySelector("svg");
    if (svgEl) {
      svgEl.style.width = "100%";
      svgEl.style.height = "100%";
      svgEl.style.display = "block";
    }
  }

  function imprimirEtiquetaQrIndividual(item) {
    if (!item) return;
    const incluirPreco = document.getElementById("chk-cms-qr-print-price")?.checked !== false;
    const payload = item.qrPayload || (item.tipo === "cor" ? `SJ3D:FIL:${item.produtoId}:${item.codigo}` : `SJ3D:PROD:${item.id}`);
    const qrSvg = gerarQrSvgOuCanvas(payload, 150);

    const win = window.open("", "_blank", "width=600,height=650");
    if (!win) {
      alert("Por favor, permita pop-ups no navegador para imprimir a etiqueta.");
      return;
    }

    win.document.write(`
      <!DOCTYPE html>
      <html lang="pt-BR">
      <head>
        <meta charset="UTF-8">
        <title>Etiqueta QR Code - ${escaparHtml(item.nome || "Produto Loja SJ")}</title>
        <style>
          @page { size: auto; margin: 8mm; }
          body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            margin: 0; padding: 12px; display: flex; justify-content: center;
          }
          .etiqueta-box {
            width: 72mm; min-height: 48mm; border: 2px dashed #3f3f46; border-radius: 8px;
            padding: 10px; display: flex; flex-direction: column; align-items: center;
            text-align: center; box-sizing: border-box; background: #fff;
          }
          .header-loja { font-size: 11px; font-weight: 900; letter-spacing: 0.5px; color: #F04E23; text-transform: uppercase; }
          .nome-item { font-size: 13px; font-weight: 800; color: #111827; margin: 4px 0 2px; line-height: 1.25; }
          .codigo-item { font-size: 11px; font-weight: 800; color: #6b7280; font-family: monospace; }
          .qr-wrap { width: 34mm; height: 34mm; margin: 6px auto; display: flex; align-items: center; justify-content: center; }
          .qr-wrap svg { width: 100%; height: 100%; }
          .preco-box { font-size: 16px; font-weight: 900; color: #111827; }
          .pix-tag { font-size: 9px; font-weight: 700; color: #16a34a; }
          .footer-info { font-size: 8px; color: #71717a; margin-top: 4px; }
        </style>
      </head>
      <body>
        <div class="etiqueta-box">
          <div class="header-loja">LOJA SJ 3D • UMUARAMA PR</div>
          <div class="nome-item">${escaparHtml(item.nome || "Produto")}</div>
          <div class="codigo-item">${escaparHtml(item.codigo ? String(item.codigo).toUpperCase() : `CÓD. ${item.id}`)}</div>
          <div class="qr-wrap">${qrSvg}</div>
          ${incluirPreco && item.preco ? `
            <div class="preco-box">${escaparHtml(item.preco)}</div>
            <div class="pix-tag">5% OFF NO PIX • GARANTIA OFICIAL</div>
          ` : ""}
          <div class="footer-info">Bipe com o Leitor QR da Loja SJ 3D</div>
        </div>
        <script>
          window.onload = function() {
            window.print();
          };
        <\/script>
      </body>
      </html>
    `);
    win.document.close();
  }

  function imprimirCartelaQrCodes(listaItens) {
    if (!Array.isArray(listaItens) || listaItens.length === 0) {
      alert("Nenhum item selecionado para imprimir cartela.");
      return;
    }
    const incluirPreco = document.getElementById("chk-cms-qr-print-price")?.checked !== false;

    const win = window.open("", "_blank", "width=900,height=900");
    if (!win) {
      alert("Por favor, permita pop-ups no navegador para imprimir a cartela.");
      return;
    }

    const htmlCards = listaItens.map((item) => {
      const payload = item.qrPayload || (item.tipo === "cor" ? `SJ3D:FIL:${item.produtoId}:${item.codigo}` : `SJ3D:PROD:${item.id}`);
      const qrSvg = gerarQrSvgOuCanvas(payload, 100);
      return `
        <div class="cartela-card">
          <div class="card-loja">LOJA SJ 3D</div>
          <div class="card-nome">${escaparHtml(item.nome || "Produto")}</div>
          <div class="card-cod">${escaparHtml(item.codigo ? String(item.codigo).toUpperCase() : `CÓD. ${item.id}`)}</div>
          <div class="card-qr">${qrSvg}</div>
          ${incluirPreco && item.preco ? `
            <div class="card-preco">${escaparHtml(item.preco)}</div>
          ` : ""}
        </div>
      `;
    }).join("");

    win.document.write(`
      <!DOCTYPE html>
      <html lang="pt-BR">
      <head>
        <meta charset="UTF-8">
        <title>Cartela de Etiquetas QR Code - Loja SJ 3D</title>
        <style>
          @page { size: A4; margin: 10mm; }
          body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            margin: 0; padding: 0; background: #fff;
          }
          .cartela-grid {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 6mm;
          }
          .cartela-card {
            border: 1.5px dashed #71717a; border-radius: 6px; padding: 8px;
            display: flex; flex-direction: column; align-items: center; text-align: center;
            page-break-inside: avoid;
          }
          .card-loja { font-size: 9px; font-weight: 900; color: #F04E23; letter-spacing: 0.5px; }
          .card-nome { font-size: 11px; font-weight: 800; color: #111827; margin: 3px 0 1px; max-height: 28px; overflow: hidden; line-height: 1.2; }
          .card-cod { font-size: 10px; font-weight: 800; color: #6b7280; font-family: monospace; }
          .card-qr { width: 28mm; height: 28mm; margin: 4px auto; display: flex; align-items: center; justify-content: center; }
          .card-qr svg { width: 100%; height: 100%; }
          .card-preco { font-size: 13px; font-weight: 900; color: #111827; }
        </style>
      </head>
      <body>
        <div class="cartela-grid">
          ${htmlCards}
        </div>
        <script>
          window.onload = function() {
            window.print();
          };
        <\/script>
      </body>
      </html>
    `);
    win.document.close();
  }

  // =========================================================================
  // MÓDULO 2: CÂMERA AO VIVO LEITOR DE QR CODE (ANDROID & IOS SAFARI COMPATÍVEL)
  // =========================================================================

  let cameraQrStream = null;
  let cameraQrAnimationId = null;
  let cameraFacingMode = "environment";

  async function iniciarCameraLeitorQr() {
    const box = document.getElementById("cms-qr-camera-box");
    const video = document.getElementById("cms-qr-video");
    const statusText = document.getElementById("cms-qr-camera-status");
    if (!box || !video) return;

    box.style.display = "block";
    if (statusText) statusText.textContent = "Conectando à câmera do dispositivo...";

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if (statusText) statusText.textContent = "Câmera não suportada neste navegador. Utilize a busca por código logo abaixo.";
      return;
    }

    try {
      pararCameraLeitorQr(false);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: cameraFacingMode },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      });

      cameraQrStream = stream;
      video.srcObject = stream;
      await video.play();
      if (statusText) statusText.textContent = "Aponte para o QR Code do produto. A leitura é instantânea!";
      iniciarLoopLeituraQr();
    } catch (err) {
      console.warn("[Câmera QR] Erro ao abrir câmera:", err);
      if (statusText) {
        statusText.innerHTML = `⚠️ Não foi possível abrir a câmera (${err.name || "Acesso negado"}). Digite o código na barra de busca abaixo.`;
      }
    }
  }

  function pararCameraLeitorQr(esconderBox = true) {
    if (cameraQrAnimationId) {
      cancelAnimationFrame(cameraQrAnimationId);
      cameraQrAnimationId = null;
    }
    if (cameraQrStream) {
      cameraQrStream.getTracks().forEach((t) => t.stop());
      cameraQrStream = null;
    }
    const video = document.getElementById("cms-qr-video");
    if (video) video.srcObject = null;
    if (esconderBox) {
      const box = document.getElementById("cms-qr-camera-box");
      if (box) box.style.display = "none";
    }
  }

  function iniciarLoopLeituraQr() {
    const video = document.getElementById("cms-qr-video");
    const canvas = document.getElementById("cms-qr-canvas");
    if (!video || !canvas) return;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    let detectorNativo = null;
    if ("BarcodeDetector" in window) {
      try {
        detectorNativo = new window.BarcodeDetector({ formats: ["qr_code"] });
      } catch (_) { }
    }

    let ultimoProcessamento = 0;

    async function tick(tempoAtual) {
      if (!cameraQrStream) return;

      if (video.readyState === video.HAVE_ENOUGH_DATA && (tempoAtual - ultimoProcessamento > 140)) {
        ultimoProcessamento = tempoAtual;
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        let payloadLido = null;

        if (detectorNativo) {
          try {
            const barcodes = await detectorNativo.detect(canvas);
            if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
              payloadLido = barcodes[0].rawValue;
            }
          } catch (_) { }
        }

        if (!payloadLido && typeof jsQR === "function") {
          try {
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(imageData.data, imageData.width, imageData.height, {
              inversionAttempts: "dontInvert"
            });
            if (code && code.data) {
              payloadLido = code.data;
            }
          } catch (_) { }
        }

        if (payloadLido) {
          processarLeituraQrCode(payloadLido);
          pararCameraLeitorQr(true);
          return;
        }
      }

      cameraQrAnimationId = requestAnimationFrame(tick);
    }

    cameraQrAnimationId = requestAnimationFrame(tick);
  }

  function processarLeituraQrCode(rawPayload) {
    const limpo = String(rawPayload || "").trim();
    if (!limpo) return;

    // Beep sonoro amigável do leitor
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.18);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.18);
    } catch (_) { }

    // Vibração háptica no celular
    if (navigator.vibrate) {
      try { navigator.vibrate(80); } catch (_) { }
    }

    mostrarToast(`📷 QR Code lido com sucesso: <strong>${limpo}</strong>`, "success");

    // Identifica se é do tipo SJ3D:PROD:xxx ou SJ3D:FIL:xxx:cod ou busca livre
    let buscaTexto = limpo;
    if (limpo.startsWith("SJ3D:PROD:")) {
      buscaTexto = limpo.replace("SJ3D:PROD:", "");
    } else if (limpo.startsWith("SJ3D:FIL:")) {
      const partes = limpo.split(":");
      buscaTexto = partes[3] || partes[2] || limpo;
    }

    const inputs = document.querySelectorAll("#cms-qr-search-input, #cms-price-lookup-input");
    inputs.forEach((inp) => { inp.value = buscaTexto; });

    executarConsultaPreco(buscaTexto, true);
  }

  // =========================================================================
  // MÓDULO 3: CONSULTA DE PREÇO INSTANTÂNEA & GRADE DO VENDEDOR
  // =========================================================================

  let consultaQrState = {
    categoria: "todos",
    busca: "",
    corFiltro: "",
    itemSelecionado: null
  };

  function normalizarTextoBusca(txt) {
    return String(txt || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  }

  function obterListaTodosItensCatalogoParaConsulta() {
    const catalogo = (window.SITE_DATA && window.SITE_DATA.catalogo) || [];
    const listaCompleta = [];

    catalogo.forEach((p) => {
      listaCompleta.push({
        tipo: "produto",
        id: p.id,
        produtoId: p.id,
        nome: p.nome,
        subtitulo: p.subtitulo || "",
        categoria: p.categoria || "outros",
        marca: p.marca || "Loja SJ 3D",
        codigo: p.id,
        preco: p.precoVista,
        precoValor: p.precoVistaValor || extrairNumeroDePrecoBR(p.precoVista),
        precoParcelado: p.precoParcelado || "",
        estoqueStatus: p.estoqueStatus || "disponivel",
        imagem: p.imagem || "assets/produtos/impressora-a1_mini.jpg",
        qrPayload: `SJ3D:PROD:${p.id}`
      });

      // Se tiver paleta de filamento, adiciona cada cor individualmente com seu código exclusivo
      const chavePaleta = p.tipoFilamento ? mapearChavePaletaSiteData(p.usaCoresDinamicas) : null;
      if (chavePaleta && Array.isArray(window.SITE_DATA[chavePaleta])) {
        window.SITE_DATA[chavePaleta].forEach((c, cIdx) => {
          listaCompleta.push({
            tipo: "cor",
            id: `${p.id}-${c.cod || cIdx}`,
            produtoId: p.id,
            corIndex: cIdx,
            chavePaleta: chavePaleta,
            subLinha: p.usaCoresDinamicas || "",
            nome: `${p.nome} — ${c.nome}`,
            subtitulo: `Linha ${p.nome} • Cor ${c.nome}`,
            categoria: "cores",
            marca: p.marca || "Loja SJ 3D",
            codigo: c.cod ? `CÓD. ${c.cod}` : `COR ${cIdx + 1}`,
            codNumero: String(c.cod || ""),
            corNome: c.nome,
            corHex: c.hex || "#F04E23",
            preco: c.preco || p.precoVista,
            precoValor: c.valor || extrairNumeroDePrecoBR(c.preco || p.precoVista),
            precoParcelado: p.precoParcelado || "",
            estoqueStatus: c.estoqueStatus || p.estoqueStatus || "disponivel",
            imagem: c.imgCatalogo || p.imagem || "assets/produtos/pla-maxprint.jpg",
            qrPayload: `SJ3D:FIL:${p.id}:${c.cod || c.nome}`
          });
        });
      }
    });

    return listaCompleta;
  }

  function renderizarSpotlightPreco(item) {
    const card = document.getElementById("cms-price-lookup-spotlight");
    if (!card) return;
    if (!item) {
      card.style.display = "none";
      card.innerHTML = "";
      return;
    }

    const valorNum = item.precoValor || extrairNumeroDePrecoBR(item.preco);
    const precoPix = valorNum > 0 ? (valorNum * 0.95).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : item.preco;
    const economiaPix = valorNum > 0 ? (valorNum * 0.05).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "5% OFF";
    const st = item.estoqueStatus || "disponivel";
    const statusMap = {
      disponivel: { label: "🟢 Em Estoque (Pronta Entrega)", bg: "#f0fdf4", color: "#166534", border: "#bbf7d0" },
      poucas_unidades: { label: "🟠 Poucas Unidades (Últimas Peças)", bg: "#fffbeb", color: "#92400e", border: "#fde68a" },
      esgotado: { label: "🔴 Esgotado (Indisponível)", bg: "#fef2f2", color: "#991b1b", border: "#fecaca" }
    };
    const stBadge = statusMap[st] || statusMap.disponivel;
    const qrSvgGrande = gerarQrSvgOuCanvas(item.qrPayload, 110);
    const isCor = item.tipo === "cor";
    const brandClass = (item.marca || "").toLowerCase().includes("bambu")
      ? "brand-bambu"
      : (item.marca || "").toLowerCase().includes("max") || (item.marca || "").toLowerCase().includes("master")
        ? "brand-maxprint"
        : "brand-sj";

    card.className = "sj-qr-spotlight-card";
    card.style.display = "block";
    card.innerHTML = `
      <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:12px; margin-bottom:16px; border-bottom:1px solid #f1f5f9; padding-bottom:12px;">
        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
          <span class="cms-prod-brand-tag ${brandClass}">${escaparHtml(item.marca || 'Loja SJ 3D')}</span>
          <span style="font-family:ui-monospace, monospace; background:#0f172a; color:#ffffff; padding:3px 9px; border-radius:6px; font-size:0.78rem; font-weight:800; letter-spacing:0.5px;">
            ${item.codigo ? String(item.codigo).toUpperCase() : item.id}
          </span>
          ${isCor && item.corHex ? `
            <span style="display:inline-flex; align-items:center; gap:6px; background:#f8fafc; border:1px solid #e2e8f0; padding:3px 10px; border-radius:999px; font-size:0.78rem; font-weight:700; color:#334155;">
              <span style="width:14px; height:14px; border-radius:50%; background:${escaparHtml(item.corHex)}; border:2px solid #ffffff; box-shadow:0 1px 3px rgba(0,0,0,0.2);"></span>
              ${escaparHtml(item.corNome || '')}
            </span>
          ` : ''}
          <span style="font-size:0.74rem; font-weight:800; color:${stBadge.color}; background:${stBadge.bg}; border:1px solid ${stBadge.border}; padding:3px 10px; border-radius:999px;">
            ${stBadge.label}
          </span>
        </div>
        <button type="button" id="btn-cms-close-spotlight" style="background:#f1f5f9; border:none; color:#64748b; width:32px; height:32px; border-radius:50%; font-size:1.3rem; cursor:pointer; display:flex; align-items:center; justify-content:center; line-height:1; transition:all 0.15s ease;" title="Fechar detalhes">&times;</button>
      </div>

      <div class="spotlight-body-grid">
        <!-- FOTO DO PRODUTO / COR -->
        <div style="width:120px; height:120px; border-radius:14px; overflow:hidden; background:#f8fafc; border:1.5px solid #e2e8f0; display:flex; align-items:center; justify-content:center; flex-shrink:0; position:relative; box-shadow:0 2px 6px rgba(0,0,0,0.04);">
          <img src="${item.imagem}" alt="${escaparHtml(item.nome)}" style="width:100%; height:100%; object-fit:contain; padding:6px;" />
          ${isCor && item.corHex ? `
            <span style="position:absolute; bottom:6px; right:6px; width:26px; height:26px; border-radius:50%; background:${escaparHtml(item.corHex)}; border:2.5px solid #fff; box-shadow:0 2px 6px rgba(0,0,0,0.3);"></span>
          ` : ''}
        </div>

        <!-- DADOS, PREÇOS E GESTÃO DE ESTOQUE -->
        <div>
          <div style="font-size:0.75rem; color:#F04E23; font-weight:800; text-transform:uppercase; letter-spacing:0.5px;">${escaparHtml(item.marca || "Loja SJ 3D")}</div>
          <h3 style="margin:2px 0 4px; font-size:1.35rem; font-weight:900; color:#0f172a; line-height:1.2;">${escaparHtml(item.nome)}</h3>
          <p style="margin:0 0 12px; font-size:0.84rem; color:#64748b;">${escaparHtml(item.subtitulo)}</p>

          <!-- PREÇOS & DESCONTO PIX -->
          <div style="display:flex; align-items:baseline; gap:14px; flex-wrap:wrap; margin-bottom:14px; background:#f8fafc; border:1px solid #e2e8f0; padding:10px 14px; border-radius:10px;">
            <div>
              <div style="font-size:0.7rem; font-weight:700; color:#64748b; text-transform:uppercase;">Preço Normal</div>
              <div style="font-size:1.6rem; font-weight:900; color:#0f172a; line-height:1.1;">${escaparHtml(item.preco || "R$ 0,00")}</div>
            </div>
            <div style="border-left:1px solid #cbd5e1; padding-left:14px;">
              <div style="font-size:0.7rem; font-weight:800; color:#16a34a; text-transform:uppercase;">À Vista no PIX (5% OFF)</div>
              <div style="font-size:1.35rem; font-weight:900; color:#16a34a; line-height:1.1;">${precoPix} <span style="font-size:0.75rem; font-weight:700; color:#15803d;">(Economia de ${economiaPix})</span></div>
            </div>
            ${item.precoParcelado ? `<div style="font-size:0.78rem; color:#64748b; width:100%; margin-top:2px;">💳 ${escaparHtml(item.precoParcelado)}</div>` : ""}
          </div>

          <!-- ALTERAÇÃO DE ESTOQUE (INTERATIVO) -->
          <div>
            <div style="font-size:0.75rem; font-weight:800; color:#334155; margin-bottom:6px; display:flex; align-items:center; gap:6px;">
              <span>📦 Alterar Disponibilidade / Estoque:</span>
              <span style="font-size:0.7rem; font-weight:600; color:#64748b;">(Clique para atualizar no sistema e site)</span>
            </div>
            <div class="spotlight-stock-selector">
              <button type="button" class="btn-spotlight-stock-opt ${st === 'disponivel' ? 'active-disponivel' : ''}" data-change-stock="disponivel">
                🟢 Em Estoque
              </button>
              <button type="button" class="btn-spotlight-stock-opt ${st === 'poucas_unidades' ? 'active-poucas_unidades' : ''}" data-change-stock="poucas_unidades">
                🟠 Poucas Unidades
              </button>
              <button type="button" class="btn-spotlight-stock-opt ${st === 'esgotado' ? 'active-esgotado' : ''}" data-change-stock="esgotado">
                🔴 Esgotado
              </button>
            </div>
          </div>
        </div>

        <!-- QR CODE & AÇÕES -->
        <div style="display:flex; flex-direction:column; gap:10px; align-items:center; border-left:1px solid #f1f5f9; padding-left:20px;">
          <div style="background:#ffffff; border:1.5px solid #e2e8f0; border-radius:12px; padding:8px; cursor:pointer; box-shadow:0 2px 6px rgba(0,0,0,0.05); transition:transform 0.15s ease;" id="spotlight-qr-click" title="Clique para imprimir etiqueta QR">
            ${qrSvgGrande}
          </div>
          <div style="font-size:0.7rem; color:#64748b; font-weight:600; text-align:center;">
            QR Code Oficial de Venda
          </div>
          <div style="display:flex; flex-direction:column; gap:6px; width:100%;">
            <button type="button" class="btn-cms-primary" id="btn-spotlight-print-qr" style="width:100%; justify-content:center; font-size:0.8rem; padding:8px 14px;">
              🖨️ Imprimir Etiqueta
            </button>
            <button type="button" class="btn-cms-secondary" id="btn-spotlight-add-cart" style="width:100%; background:#f0fdf4; color:#16a34a; border-color:#bbf7d0; justify-content:center; font-size:0.8rem; padding:8px 14px;">
              🛒 + Adicionar ao Pedido
            </button>
          </div>
        </div>
      </div>
    `;

    card.querySelector("#btn-cms-close-spotlight")?.addEventListener("click", () => {
      renderizarSpotlightPreco(null);
    });

    card.querySelector("#btn-spotlight-print-qr")?.addEventListener("click", () => {
      imprimirEtiquetaQrIndividual(item);
    });

    card.querySelector("#spotlight-qr-click")?.addEventListener("click", () => {
      imprimirEtiquetaQrIndividual(item);
    });

    card.querySelector("#btn-spotlight-add-cart")?.addEventListener("click", () => {
      adicionarAoCarrinho({
        id: item.id,
        nome: item.nome,
        precoVista: item.preco,
        imagem: item.imagem
      }, 1, item.corNome || "Padrão", "À Vista");
      mostrarToast(`🛒 <strong>${item.nome}</strong> adicionado ao carrinho de vendas!`, "success");
    });

    // Eventos dos botões de troca rápida de estoque dentro do spotlight
    card.querySelectorAll("[data-change-stock]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const novoStatus = btn.dataset.changeStock;
        if (novoStatus === item.estoqueStatus) return;

        item.estoqueStatus = novoStatus;

        if (item.tipo === "cor") {
          const chavePaleta = item.chavePaleta;
          const cIdx = item.corIndex !== undefined ? item.corIndex : (window.SITE_DATA[chavePaleta] || []).findIndex(c => String(c.cod) === String(item.codNumero) || c.nome === item.corNome);
          if (chavePaleta && Array.isArray(window.SITE_DATA[chavePaleta]) && cIdx >= 0 && window.SITE_DATA[chavePaleta][cIdx]) {
            window.SITE_DATA[chavePaleta][cIdx].estoqueStatus = novoStatus;
            if (window.SJ_DB && window.SJ_DB.catalogo) {
              await window.SJ_DB.catalogo.salvarPaletaCores(chavePaleta, window.SITE_DATA[chavePaleta]);
            }
          }
        } else {
          const prod = (window.SITE_DATA.catalogo || []).find((i) => i.id === item.produtoId || i.id === item.id);
          if (prod) {
            prod.estoqueStatus = novoStatus;
            if (window.SJ_DB && window.SJ_DB.catalogo) {
              await window.SJ_DB.catalogo.salvarProduto(prod);
            }
          }
        }

        atualizarContadoresEstoqueKpiCms();
        atualizarSiteAposEdicaoCms();
        renderizarGradeConsultaQr();
        renderizarSpotlightPreco(item);

        const labelMap = {
          disponivel: "🟢 Em Estoque",
          poucas_unidades: "🟠 Poucas Unidades",
          esgotado: "🔴 Esgotado"
        };
        mostrarToast(`📦 Estoque de <strong>"${item.nome}"</strong> alterado para <strong>${labelMap[novoStatus] || novoStatus}</strong>!`, "success");
      });
    });

    // Rola suavemente até o spotlight
    try {
      card.scrollIntoView({ behavior: "smooth", block: "nearest" });
    } catch (_) { }
  }

  function executarConsultaPreco(termoBusca, abrirSpotlightAutomatico = false) {
    const q = normalizarTextoBusca(termoBusca);
    const todosItens = obterListaTodosItensCatalogoParaConsulta();

    if (!q) {
      renderizarGradeConsultaQr();
      return;
    }

    // Procura exato por código (ex: 137, 34, 149 ou CÓD. 149 ou SJ3D:PROD:...)
    const itemExato = todosItens.find((it) => {
      const codLimpo = normalizarTextoBusca(it.codNumero || "");
      const codCompleto = normalizarTextoBusca(it.codigo || "").replace(/[^a-z0-9]/g, "");
      const qLimpo = q.replace(/[^a-z0-9]/g, "");
      return (
        codLimpo === q ||
        codCompleto === qLimpo ||
        (it.qrPayload && normalizarTextoBusca(it.qrPayload) === q) ||
        (it.id && normalizarTextoBusca(it.id) === q)
      );
    });

    if (itemExato && abrirSpotlightAutomatico) {
      renderizarSpotlightPreco(itemExato);
    }

    renderizarGradeConsultaQr(termoBusca);
  }

  function renderizarGradeConsultaQr(filtroTermo = "") {
    const grids = document.querySelectorAll("#cms-qr-lookup-grid, #cms-price-lookup-grid");
    if (grids.length === 0) return;

    const itens = obterListaTodosItensCatalogoParaConsulta();
    const cat = consultaQrState.categoria || "todos";
    const termoRaw = (filtroTermo !== undefined ? filtroTermo : consultaQrState.busca) || "";
    const termoNorm = normalizarTextoBusca(termoRaw);
    const termos = termoNorm.split(/\s+/).filter(Boolean);

    // Contadores para os botões de categoria
    const countTodos = itens.length;
    const countCores = itens.filter(i => i.tipo === "cor").length;
    const countBambu = itens.filter(i => (i.subLinha === "bambu" || (i.marca || "").toLowerCase().includes("bambu"))).length;
    const countMax = itens.filter(i => i.subLinha === "maxprint").length;
    const countSilk = itens.filter(i => i.subLinha === "plasilk").length;
    const countPetg = itens.filter(i => i.subLinha === "petg").length;
    const countTpu = itens.filter(i => i.subLinha === "tpu").length;
    const countAbs = itens.filter(i => i.subLinha === "absespeciais").length;
    const countImp = itens.filter(i => i.categoria === "impressoras").length;
    const countPecas = itens.filter(i => i.categoria === "pecas").length;
    const countManut = itens.filter(i => i.categoria === "manutencao").length;

    document.querySelectorAll("#qr-count-todos").forEach(el => { el.textContent = String(countTodos); });
    document.querySelectorAll("#qr-count-cores").forEach(el => { el.textContent = String(countCores); });
    document.querySelectorAll("#qr-count-bambu").forEach(el => { el.textContent = String(countBambu); });
    document.querySelectorAll("#qr-count-maxprint").forEach(el => { el.textContent = String(countMax); });
    document.querySelectorAll("#qr-count-plasilk").forEach(el => { el.textContent = String(countSilk); });
    document.querySelectorAll("#qr-count-petg").forEach(el => { el.textContent = String(countPetg); });
    document.querySelectorAll("#qr-count-tpu").forEach(el => { el.textContent = String(countTpu); });
    document.querySelectorAll("#qr-count-absespeciais").forEach(el => { el.textContent = String(countAbs); });
    document.querySelectorAll("#qr-count-impressoras").forEach(el => { el.textContent = String(countImp); });
    document.querySelectorAll("#qr-count-pecas").forEach(el => { el.textContent = String(countPecas); });
    document.querySelectorAll("#qr-count-manutencao").forEach(el => { el.textContent = String(countManut); });

    const filtrados = itens.filter((it) => {
      // 1. Filtro por Categoria / Linha
      if (cat !== "todos") {
        if (cat === "cores" && it.tipo !== "cor") return false;
        if (cat === "bambu") {
          const m = (it.marca || "").toLowerCase();
          const n = (it.nome || "").toLowerCase();
          const sl = (it.subLinha || "").toLowerCase();
          if (!m.includes("bambu") && !n.includes("bambu") && sl !== "bambu") return false;
        } else if (cat === "maxprint") {
          const sl = (it.subLinha || "").toLowerCase();
          const pid = (it.produtoId || it.id || "").toLowerCase();
          if (sl !== "maxprint" && !pid.includes("maxprint")) return false;
        } else if (cat === "plasilk") {
          const sl = (it.subLinha || "").toLowerCase();
          const pid = (it.produtoId || it.id || "").toLowerCase();
          if (sl !== "plasilk" && !pid.includes("silk")) return false;
        } else if (cat === "petg") {
          const sl = (it.subLinha || "").toLowerCase();
          const pid = (it.produtoId || it.id || "").toLowerCase();
          if (sl !== "petg" && !pid.includes("petg")) return false;
        } else if (cat === "tpu") {
          const sl = (it.subLinha || "").toLowerCase();
          const pid = (it.produtoId || it.id || "").toLowerCase();
          if (sl !== "tpu" && !pid.includes("tpu")) return false;
        } else if (cat === "absespeciais") {
          const sl = (it.subLinha || "").toLowerCase();
          const pid = (it.produtoId || it.id || "").toLowerCase();
          if (sl !== "absespeciais" && !pid.includes("abs")) return false;
        } else if (cat === "impressoras" && it.categoria !== "impressoras") {
          return false;
        } else if (cat === "pecas" && it.categoria !== "pecas") {
          return false;
        } else if (cat === "manutencao" && it.categoria !== "manutencao") {
          return false;
        } else if (cat === "filamentos" && it.categoria !== "filamentos" && it.tipo !== "cor") {
          return false;
        }
      }

      // 2. Filtro por Cor Específica (do Popover / Filtro Limpo)
      if (consultaQrState.corFiltro) {
        if (it.tipo !== "cor") return false;
        const textoCor = normalizarTextoBusca(`${it.corNome || ""} ${it.nome || ""}`);
        const filtroCor = normalizarTextoBusca(consultaQrState.corFiltro);
        if (!textoCor.includes(filtroCor)) return false;
      }

      // 3. Busca ultrarrápida multitermo digitada no campo
      if (termos.length > 0) {
        const textoBusca = normalizarTextoBusca(
          `${it.nome} ${it.subtitulo || ""} ${it.corNome || ""} ${it.codigo || ""} ${it.codNumero || ""} ${it.marca || ""} ${it.categoria || ""} ${it.id}`
        );
        const match = termos.every((t) => textoBusca.includes(t));
        if (!match) return false;
      }

      return true;
    });

    // Atualiza estado visual do Botão de Filtro por Cor
    const filterBtn = document.getElementById("btn-cms-qr-color-filter-toggle");
    const filterLabel = document.getElementById("cms-qr-color-filter-label");
    if (filterBtn && filterLabel) {
      if (consultaQrState.corFiltro) {
        filterBtn.classList.add("active");
        const corCapital = consultaQrState.corFiltro.charAt(0).toUpperCase() + consultaQrState.corFiltro.slice(1);
        filterLabel.innerHTML = `
          <span>🎨</span>
          <span>Cor: <strong>${escaparHtml(corCapital)}</strong></span>
          <span id="btn-cms-qr-remove-color-x" style="margin-left:4px; font-size:1.15rem; line-height:1; font-weight:900; cursor:pointer;" title="Remover filtro de cor">&times;</span>
        `;
      } else {
        filterBtn.classList.remove("active");
        filterLabel.innerHTML = `<span>🎨</span><span>Filtrar por Cor</span>`;
      }
    }

    // Atualiza barra de resultados e botão de limpar
    const counterEls = document.querySelectorAll("#cms-qr-results-counter");
    let msgFiltros = [];
    if (termoRaw) msgFiltros.push(`"<strong>${escaparHtml(termoRaw)}</strong>"`);
    if (consultaQrState.corFiltro) msgFiltros.push(`cor <strong>${escaparHtml(consultaQrState.corFiltro)}</strong>`);
    const msg = msgFiltros.length > 0
      ? `Exibindo <strong>${filtrados.length}</strong> itens encontrados para ${msgFiltros.join(" + ")}`
      : `Exibindo <strong>${filtrados.length}</strong> itens disponíveis para consulta imediata`;
    counterEls.forEach(el => { el.innerHTML = msg; });

    const clearBtns = document.querySelectorAll("#btn-cms-qr-search-clear");
    clearBtns.forEach(btn => {
      btn.style.display = termoRaw ? "block" : "none";
    });

    if (filtrados.length === 0) {
      grids.forEach(grid => {
        grid.innerHTML = `
          <div style="grid-column:1/-1; padding:44px 20px; text-align:center; background:#ffffff; border-radius:14px; border:1.5px dashed #cbd5e1;">
            <div style="font-size:2.2rem; margin-bottom:8px;">🔍</div>
            <strong style="font-size:1rem; color:#0f172a; display:block;">Nenhum item ou filamento encontrado para "${escaparHtml(termoRaw)}".</strong>
            <p style="font-size:0.82rem; color:#64748b; margin:6px 0 16px;">Tente pesquisar por código numérico (ex: 137, 34), nome da cor (ex: Preto, Azul) ou clique nos atalhos coloridos acima.</p>
            <button type="button" class="btn-cms-secondary" id="btn-cms-qr-reset-search" style="font-size:0.82rem; padding:8px 16px; border-radius:8px; margin:0 auto; cursor:pointer;">
              🔄 Limpar Busca e Ver Todos os Itens
            </button>
          </div>
        `;
      });

      document.querySelectorAll("#btn-cms-qr-reset-search").forEach(btn => {
        btn.addEventListener("click", () => {
          consultaQrState.busca = "";
          consultaQrState.corFiltro = "";
          consultaQrState.categoria = "todos";
          document.querySelectorAll("#cms-qr-search-input, #cms-price-lookup-input").forEach(i => { i.value = ""; });
          document.querySelectorAll("[data-cms-qr-cat], [data-qr-cat]").forEach(b => {
            b.classList.toggle("active", (b.dataset.cmsQrCat || b.dataset.qrCat) === "todos");
          });
          document.querySelectorAll(".cms-color-popover-item").forEach(item => {
            item.classList.toggle("active", (item.dataset.qrColor || "") === "");
          });
          const filSel = document.getElementById("cms-qr-filament-line-select");
          if (filSel) filSel.value = "todos";
          renderizarGradeConsultaQr();
        });
      });
      return;
    }

    const htmlCards = filtrados.slice(0, 100).map((it) => {
      const st = it.estoqueStatus || "disponivel";
      const statusMap = {
        disponivel: { label: "Em Estoque", cor: "#16a34a", bg: "#f0fdf4", border: "#bbf7d0" },
        poucas_unidades: { label: "Poucas Unid.", cor: "#d97706", bg: "#fffbeb", border: "#fde68a" },
        esgotado: { label: "Esgotado", cor: "#dc2626", bg: "#fef2f2", border: "#fecaca" }
      };
      const stInfo = statusMap[st] || statusMap.disponivel;

      const isCor = it.tipo === "cor";
      const brandClass = (it.marca || "").toLowerCase().includes("bambu")
        ? "brand-bambu"
        : (it.marca || "").toLowerCase().includes("max") || (it.marca || "").toLowerCase().includes("master")
          ? "brand-maxprint"
          : "brand-sj";

      return `
        <div class="sj-qr-item-card" data-qr-select-id="${escaparHtml(it.id)}" title="Clique para ver QR Code, preços e alterar estoque">
          <!-- TOP ROW: MARCA + STATUS ESTOQUE -->
          <div style="display:flex; align-items:center; justify-content:space-between; gap:6px;">
            <span class="cms-prod-brand-tag ${brandClass}">${escaparHtml(it.marca || 'Loja SJ 3D')}</span>
            <span style="font-size:0.72rem; font-weight:800; color:${stInfo.cor}; background:${stInfo.bg}; border:1px solid ${stInfo.border}; padding:2px 8px; border-radius:999px; display:inline-flex; align-items:center; gap:5px;">
              <span style="width:6px; height:6px; border-radius:50%; background:${stInfo.cor};"></span>
              ${stInfo.label}
            </span>
          </div>

          <!-- MIDDLE ROW: IMAGEM/SWATCH + CÓDIGO + TÍTULO -->
          <div style="display:flex; gap:12px; align-items:center;">
            <div style="position:relative; width:58px; height:58px; border-radius:10px; overflow:hidden; background:#f8fafc; border:1px solid #e2e8f0; display:flex; align-items:center; justify-content:center; flex-shrink:0;">
              <img src="${escaparHtml(it.imagem)}" alt="${escaparHtml(it.nome)}" style="width:100%; height:100%; object-fit:contain; padding:2px;" loading="lazy" onerror="this.onerror=null; this.src='assets/produtos/pla-maxprint.jpg';" />
              ${isCor && it.corHex ? `
                <span style="position:absolute; bottom:2px; right:2px; width:16px; height:16px; border-radius:50%; background:${escaparHtml(it.corHex)}; border:2px solid #ffffff; box-shadow:0 1px 3px rgba(0,0,0,0.25);" title="Cor: ${escaparHtml(it.corNome || '')}"></span>
              ` : ''}
            </div>

            <div style="flex:1; min-width:0;">
              <div style="display:flex; align-items:center; gap:6px; margin-bottom:3px;">
                <span style="font-family:ui-monospace, monospace; font-size:0.72rem; font-weight:800; background:#0f172a; color:#ffffff; padding:2px 7px; border-radius:5px; letter-spacing:0.3px;">
                  ${escaparHtml(it.codigo ? String(it.codigo).toUpperCase() : it.id)}
                </span>
                ${isCor && it.corNome ? `<span style="font-size:0.74rem; font-weight:700; color:#475569; background:#f1f5f9; padding:2px 6px; border-radius:4px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:130px;">${escaparHtml(it.corNome)}</span>` : ''}
              </div>
              <strong style="font-size:0.92rem; font-weight:800; color:#0f172a; display:block; line-height:1.25; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${escaparHtml(it.nome)}">
                ${escaparHtml(it.nome)}
              </strong>
              <div style="font-size:0.74rem; color:#64748b; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; margin-top:2px;">
                ${escaparHtml(it.subtitulo || it.categoria || '')}
              </div>
            </div>
          </div>

          <!-- FOOTER HINT: CLIQUE PARA DETALHES -->
          <div style="display:flex; align-items:center; justify-content:space-between; margin-top:2px; padding-top:6px; border-top:1px dashed #f1f5f9; font-size:0.72rem; color:#94a3b8; font-weight:600;">
            <span>Toque para ver QR, Preço & Estoque</span>
            <span style="color:#F04E23; font-weight:800;">Ver Detalhes →</span>
          </div>
        </div>
      `;
    }).join("");

    grids.forEach(grid => {
      grid.innerHTML = htmlCards;

      grid.querySelectorAll(".sj-qr-item-card").forEach((cardEl) => {
        cardEl.addEventListener("click", () => {
          const id = cardEl.dataset.qrSelectId;
          const item = itens.find((it) => it.id === id);
          if (item) renderizarSpotlightPreco(item);
        });
      });
    });
  }

  // =========================================================================
  // MÓDULO 4: BANCO DE DADOS DE CLIENTES CADASTRADOS & LEADS (CRM)
  // =========================================================================

  let clientesState = {
    busca: "",
    filtro: "todos"
  };

  function renderizarListaClientesCms() {
    const listEl = document.getElementById("cms-clients-list");
    if (!listEl || !window.SJ_DB || !window.SJ_DB.clientes) return;

    const lista = window.SJ_DB.clientes.listar() || [];
    const termo = (clientesState.busca || "").toLowerCase().trim();
    const filtro = clientesState.filtro || "todos";

    // KPIs
    const total = lista.length;
    const whats = lista.filter((c) => Boolean(c.whatsapp || c.cepTelefone)).length;
    const cpfs = lista.filter((c) => Boolean(c.cnpjCpf || c.cpf)).length;
    const site = lista.filter((c) => String(c.origem || "").toLowerCase().includes("site") || c.cadastroAprovado).length;

    const kTotal = document.getElementById("cms-leads-kpi-total");
    const kWhats = document.getElementById("cms-leads-kpi-whats");
    const kCpf = document.getElementById("cms-leads-kpi-cpf");
    const kSite = document.getElementById("cms-leads-kpi-site");
    const badgeSidebar = document.getElementById("cms-clients-count-badge");

    if (kTotal) kTotal.textContent = String(total);
    if (kWhats) kWhats.textContent = String(whats);
    if (kCpf) kCpf.textContent = String(cpfs);
    if (kSite) kSite.textContent = String(site);
    if (badgeSidebar) badgeSidebar.textContent = String(total);

    const filtrados = lista.filter((c) => {
      if (filtro === "whatsapp" && !c.whatsapp && !c.cepTelefone) return false;
      if (filtro === "cpf" && !c.cnpjCpf && !c.cpf) return false;
      if (filtro === "site" && !String(c.origem || "").toLowerCase().includes("site") && !c.cadastroAprovado) return false;

      if (termo) {
        const texto = `${c.nome || ""} ${c.whatsapp || ""} ${c.cepTelefone || ""} ${c.cnpjCpf || ""} ${c.cpf || ""} ${c.email || ""} ${c.bairroCidadeUf || ""} ${c.cidade || ""}`.toLowerCase();
        return texto.includes(termo);
      }
      return true;
    });

    if (filtrados.length === 0) {
      listEl.innerHTML = `<div style="padding:32px; text-align:center; color:#71717a; background:#fff; border-radius:12px; border:1px solid #e4e4e7;">Nenhum cliente ou lead encontrado com este filtro.</div>`;
      return;
    }

    const isStandaloneAdmin = Boolean(document.getElementById("admin-standalone-app"));

    if (isStandaloneAdmin) {
      listEl.innerHTML = filtrados.map((c) => {
        const telBruto = c.whatsapp || c.cepTelefone || "";
        const telLimpo = String(telBruto).replace(/\D/g, "");
        const telWa = telLimpo ? (telLimpo.startsWith("55") ? telLimpo : `55${telLimpo}`) : "";
        const linkWhats = telWa ? `https://wa.me/${telWa}?text=Ol%C3%A1%20${encodeURIComponent(c.nome || "")}%2C%20tudo%20bem%3F%20Aqui%20%C3%A9%20da%20Loja%20SJ%203D!` : null;
        const dataCadastro = c.criadoEm ? new Date(c.criadoEm).toLocaleDateString("pt-BR") : "Recente";
        const docRaw = String(c.cnpjCpf || c.cpf || "");
        const docDigitos = docRaw.replace(/\D/g, "");
        const tipoPessoaLabel = docDigitos.length === 14 ? "PJ" : (docDigitos.length === 11 ? "PF" : "");
        const origemLabel = c.origem || "Cadastro no site";

        return `
          <div class="cms-client-row" data-lead-id="${escaparHtml(c.id)}">
            <div class="cms-client-row-main">
              <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                <strong style="font-size:0.94rem; color:#0f172a;">${escaparHtml(c.nome || "Cliente sem nome")}</strong>
                ${tipoPessoaLabel ? `<span class="cms-status-pill is-neutral">${tipoPessoaLabel}</span>` : ""}
                <span style="font-size:0.74rem; color:#64748b; background:#f8fafc; border:1px solid #e2e8f0; padding:2px 8px; border-radius:999px;">${escaparHtml(origemLabel)}</span>
                <span style="font-size:0.74rem; color:#94a3b8;">Cadastro: ${escaparHtml(dataCadastro)}</span>
              </div>
              <div style="display:flex; gap:14px; flex-wrap:wrap; font-size:0.8rem; color:#475569; margin-top:4px;">
                ${telBruto ? `<span>Tel: <strong>${escaparHtml(telBruto)}</strong></span>` : "<span>Sem telefone</span>"}
                ${docRaw ? `
                  <span style="display:inline-flex; align-items:center; gap:4px;">
                    Doc: <strong class="crm-doc-display" data-doc-raw="${escaparHtml(docRaw)}" data-client-id="${escaparHtml(c.id)}">${escaparHtml(mascararCpfCnpj(docRaw))}</strong>
                    <button type="button" class="btn-reveal-doc" data-reveal-client="${escaparHtml(c.id)}" title="Revelar documento completo (registrado em log LGPD)" style="background:none; border:none; cursor:pointer; font-size:0.76rem; color:#F04E23; padding:0 3px;">Ver</button>
                  </span>
                ` : ""}
                ${c.email ? `<span>${escaparHtml(c.email)}</span>` : ""}
                ${c.bairroCidadeUf || c.cidade ? `<span>${escaparHtml(c.bairroCidadeUf || c.cidade)}</span>` : ""}
              </div>
            </div>

            <div class="cms-client-row-actions">
              ${linkWhats ? `<a href="${escaparHtml(linkWhats)}" target="_blank" rel="noopener" class="btn-cms-secondary" style="text-decoration:none; color:#15803d; border-color:#bbf7d0; background:#f0fdf4;">WhatsApp</a>` : ""}
              <button type="button" class="btn-cms-secondary" data-lead-quote="${escaparHtml(c.id)}">Orçamento</button>
              <button type="button" class="btn-cms-secondary" data-lead-edit="${escaparHtml(c.id)}">Editar</button>
              <button type="button" class="btn-cms-danger" data-lead-del="${escaparHtml(c.id)}">Excluir</button>
            </div>
          </div>
        `;
      }).join("");
    } else {
      listEl.innerHTML = filtrados.map((c) => {
        const telLimpo = String(c.whatsapp || c.cepTelefone || "").replace(/\D/g, "");
        const linkWhats = telLimpo ? `https://wa.me/55${telLimpo}?text=Ol%C3%A1%20${encodeURIComponent(c.nome || "")}%2C%20tudo%20bem%3F%20Aqui%20%C3%A9%20da%20Loja%20SJ%203D!` : null;
        const dataCadastro = c.criadoEm ? new Date(c.criadoEm).toLocaleDateString("pt-BR") : "Recente";
        const safeId = escaparHtml(c.id || "");

        return `
          <div class="sj-lead-card" data-lead-id="${safeId}">
            <div style="flex:1; min-width:240px;">
              <div style="display:flex; align-items:center; gap:8px; margin-bottom:4px; flex-wrap:wrap;">
                <strong style="font-size:1rem; color:#111827;">${escaparHtml(c.nome || "Cliente Sem Nome")}</strong>
                <span style="font-size:0.7rem; font-weight:800; background:#f4f4f5; color:#52525b; padding:2px 8px; border-radius:999px;">
                  ${escaparHtml(c.origem || "Cadastro Site")}
                </span>
                <span style="font-size:0.7rem; color:#a1a1aa;">Cadastrado em: ${escaparHtml(dataCadastro)}</span>
              </div>

              <div style="display:flex; gap:14px; flex-wrap:wrap; font-size:0.8rem; color:#4b5563; margin-top:4px;">
                ${c.whatsapp || c.cepTelefone ? `<div>📱 <strong>${escaparHtml(c.whatsapp || c.cepTelefone)}</strong></div>` : ""}
                ${c.cnpjCpf || c.cpf ? `
                  <div style="display:inline-flex; align-items:center; gap:5px;">
                    🪪 CPF/CNPJ: <strong class="crm-doc-display" data-doc-raw="${escaparHtml(c.cnpjCpf || c.cpf)}" data-client-id="${safeId}">${escaparHtml(mascararCpfCnpj(c.cnpjCpf || c.cpf))}</strong>
                    <button type="button" class="btn-reveal-doc" data-reveal-client="${safeId}" title="Revelar documento completo (registrado em log de auditoria LGPD)" style="background:none; border:none; cursor:pointer; font-size:0.8rem; color:#F04E23; padding:0 3px;">👁️</button>
                  </div>
                ` : ""}
                ${c.email ? `<div>✉️ ${escaparHtml(c.email)}</div>` : ""}
                ${c.bairroCidadeUf || c.cidade ? `<div>📍 ${escaparHtml(c.bairroCidadeUf || c.cidade)}</div>` : ""}
              </div>

              ${c.endereco ? `<div style="font-size:0.76rem; color:#6b7280; margin-top:4px;">🏠 ${escaparHtml(c.endereco)}</div>` : ""}
              ${c.observacoes ? `<div style="font-size:0.76rem; color:#c2410c; margin-top:3px; font-weight:600;">💡 ${escaparHtml(c.observacoes)}</div>` : ""}
            </div>

            <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
              ${linkWhats ? `
                <a href="${escaparHtml(linkWhats)}" target="_blank" rel="noopener noreferrer" class="btn-cms-save" style="text-decoration:none; display:inline-flex; align-items:center; gap:6px; background:#16a34a; font-size:0.78rem; padding:8px 12px;">
                  💬 Chamar no WhatsApp
                </a>
              ` : ""}
              <button type="button" class="btn-cms-secondary" data-lead-quote="${safeId}" style="font-size:0.78rem; padding:8px 12px;" title="Iniciar orçamento timbrado com este cliente">
                📄 Orçamento
              </button>
              <button type="button" class="btn-cms-secondary" data-lead-edit="${safeId}" style="font-size:0.78rem; padding:8px 10px;" title="Editar dados">
                ✏️
              </button>
              <button type="button" class="btn-cms-danger" data-lead-del="${safeId}" style="font-size:0.78rem; padding:8px 10px;" title="Excluir cliente">
                🗑️
              </button>
            </div>
          </div>
        `;
      }).join("");
    }

    listEl.querySelectorAll("[data-lead-edit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.leadEdit;
        const c = lista.find((item) => String(item.id) === String(id));
        if (c) abrirFormularioClienteLead(c);
      });
    });

    listEl.querySelectorAll("[data-lead-quote]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.leadQuote;
        const c = lista.find((item) => String(item.id) === String(id));
        if (c) {
          fecharPainelAdminCms();
          abrirEmissorOrcamento({
            metadados: {
              cliente: {
                nome: c.nome,
                cnpjCpf: c.cnpjCpf || c.cpf || "",
                endereco: c.endereco || "",
                bairroCidadeUf: c.bairroCidadeUf || c.cidade || "Umuarama / PR",
                cepTelefone: c.whatsapp || c.cepTelefone || "",
                email: c.email || ""
              }
            }
          });
        }
      });
    });

    listEl.querySelectorAll("[data-lead-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.leadDel;
        const c = lista.find((item) => String(item.id) === String(id));
        if (c && confirm(`Deseja realmente remover o cliente "${c.nome}" do banco de dados?`)) {
          window.SJ_DB.clientes.excluir(id);
          renderizarListaClientesCms();
          mostrarToast(`Cliente <strong>${c.nome}</strong> removido com sucesso.`, "info");
        }
      });
    });

    // Revelar Documento Mascarado sob Demanda (com Log de Auditoria LGPD)
    listEl.querySelectorAll(".btn-reveal-doc").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const clientId = btn.dataset.revealClient;
        const wrap = btn.closest("div");
        const docEl = wrap?.querySelector(".crm-doc-display");
        if (!docEl) return;

        const raw = docEl.dataset.docRaw;
        const jaRevelado = docEl.classList.contains("revelado");

        if (jaRevelado) {
          docEl.textContent = mascararCpfCnpj(raw);
          docEl.classList.remove("revelado");
          btn.textContent = "👁️";
          btn.title = "Revelar documento completo (registrado em log de auditoria LGPD)";
        } else {
          const confirma = confirm("Deseja visualizar o CPF/CNPJ completo deste titular?\n\nEsta visualização de dado pessoal sensível será registrada na trilha de auditoria da LGPD.");
          if (!confirma) return;

          docEl.textContent = raw;
          docEl.classList.add("revelado");
          btn.textContent = "🔒";
          btn.title = "Ocultar documento";

          if (window.SJ_SUPABASE?.getClient) {
            try {
              const client = window.SJ_SUPABASE.getClient();
              if (client) {
                const sessao = (await client.auth.getSession())?.data?.session;
                await client.from("auditoria_logs").insert({
                  tabela: "clientes",
                  operacao: "VISUALIZACAO_DADO_SENSIVEL",
                  registro_id: clientId,
                  usuario_id: sessao?.user?.id || null,
                  usuario_email: sessao?.user?.email || "operador@local",
                  dados_novos: { campo: "cnpj_cpf", motivo: "Consulta visual autorizada no CRM" }
                });
              }
            } catch (_) { }
          }
        }
      });
    });
  }

  function abrirFormularioClienteLead(cliente = null) {
    const box = document.getElementById("cms-client-form-box");
    const title = document.getElementById("cms-client-form-title");
    if (!box) return;

    box.style.display = "block";
    if (title) title.textContent = cliente ? `✏️ Editar Dados de: ${cliente.nome}` : "➕ Cadastrar Novo Cliente / Lead";

    document.getElementById("cms-cli-id").value = cliente ? cliente.id : "";
    document.getElementById("cms-cli-nome").value = cliente ? cliente.nome : "";
    document.getElementById("cms-cli-whatsapp").value = cliente ? (cliente.whatsapp || cliente.cepTelefone || "") : "";
    document.getElementById("cms-cli-cpf").value = cliente ? (cliente.cnpjCpf || cliente.cpf || "") : "";
    document.getElementById("cms-cli-email").value = cliente ? (cliente.email || "") : "";
    document.getElementById("cms-cli-cidade").value = cliente ? (cliente.bairroCidadeUf || cliente.cidade || "Umuarama / PR") : "Umuarama / PR";
    document.getElementById("cms-cli-origem").value = cliente ? (cliente.origem || "Lead WhatsApp / Balcão") : "Lead WhatsApp / Balcão";
    document.getElementById("cms-cli-endereco").value = cliente ? (cliente.endereco || "") : "";
    document.getElementById("cms-cli-obs").value = cliente ? (cliente.observacoes || "") : "";

    box.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function fecharFormularioClienteLead() {
    const box = document.getElementById("cms-client-form-box");
    if (box) box.style.display = "none";
  }

  function exportarClientesCsv() {
    if (!window.SJ_DB || !window.SJ_DB.clientes) return;
    const lista = window.SJ_DB.clientes.listar() || [];
    if (lista.length === 0) {
      alert("Nenhum cliente cadastrado para exportar.");
      return;
    }

    const confirma = confirm(
      "🔒 EXPORTAÇÃO DE BASE DE DADOS (LGPD Art. 46):\n\n" +
      "A extração de dados cadastrais de clientes é uma operação monitorada que será registrada na trilha de auditoria.\n\n" +
      `Deseja exportar os registros de ${lista.length} cliente(s) em formato CSV?`
    );
    if (!confirma) return;

    // Registra log de auditoria
    if (window.SJ_SUPABASE?.getClient) {
      try {
        const client = window.SJ_SUPABASE.getClient();
        if (client) {
          client.auth.getSession().then(({ data }) => {
            const user = data?.session?.user;
            client.from("auditoria_logs").insert({
              tabela: "clientes",
              operacao: "EXPORTACAO_BASE_CSV",
              usuario_id: user?.id || null,
              usuario_email: user?.email || "operador@local",
              dados_novos: { total_registros: lista.length, motivo: "Exportação manual autorizada via CRM" }
            }).then(() => { });
          });
        }
      } catch (_) { }
    }

    const cabecalho = ["ID", "Nome", "WhatsApp/Telefone", "CPF/CNPJ", "Email", "Cidade/UF", "Endereco", "Origem", "CriadoEm"];
    const linhas = lista.map((c) => [
      `"${c.id || ""}"`,
      `"${(c.nome || "").replace(/"/g, '""')}"`,
      `"${(c.whatsapp || c.cepTelefone || "").replace(/"/g, '""')}"`,
      `"${(c.cnpjCpf || c.cpf || "").replace(/"/g, '""')}"`,
      `"${(c.email || "").replace(/"/g, '""')}"`,
      `"${(c.bairroCidadeUf || c.cidade || "").replace(/"/g, '""')}"`,
      `"${(c.endereco || "").replace(/"/g, '""')}"`,
      `"${(c.origem || "Site").replace(/"/g, '""')}"`,
      `"${c.criadoEm || ""}"`
    ]);

    const csvContent = "\uFEFF" + [cabecalho.join(";"), ...linhas.map((r) => r.join(";"))].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `leads_clientes_lojasj3d_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    mostrarToast("📥 Planilha CSV de Clientes e Leads exportada com sucesso!", "success");
  }

  function configurarEventosNovosModulosCms() {
    // Consulta QR Code
    document.getElementById("btn-cms-start-qr-camera")?.addEventListener("click", () => {
      iniciarCameraLeitorQr();
    });

    document.getElementById("btn-cms-stop-qr-camera")?.addEventListener("click", () => {
      pararCameraLeitorQr(true);
    });

    document.getElementById("btn-cms-switch-camera")?.addEventListener("click", () => {
      cameraFacingMode = cameraFacingMode === "environment" ? "user" : "environment";
      iniciarCameraLeitorQr();
    });

    document.querySelectorAll("#btn-cms-print-batch-qr, #btn-cms-print-all-qr").forEach((btn) => {
      btn.addEventListener("click", () => {
        const itens = obterListaTodosItensCatalogoParaConsulta();
        imprimirCartelaQrCodes(itens);
      });
    });

    // Inputs de busca ultrarrápida (suporte tanto no admin.html quanto no index.html)
    document.querySelectorAll("#cms-qr-search-input, #cms-price-lookup-input").forEach((inp) => {
      inp.addEventListener("input", (e) => {
        const val = e.target.value || "";
        consultaQrState.busca = val;
        // Sincroniza ambos os inputs se existirem
        document.querySelectorAll("#cms-qr-search-input, #cms-price-lookup-input").forEach((other) => {
          if (other !== inp) other.value = val;
        });
        // Sincroniza estado ativo dos chips de cor
        document.querySelectorAll("[data-qr-color]").forEach((c) => {
          c.classList.toggle("active", c.dataset.qrColor.toLowerCase() === val.trim().toLowerCase());
        });
        executarConsultaPreco(val, false);
      });
    });

    // Botão de Limpar Busca Instantânea
    document.querySelectorAll("#btn-cms-qr-search-clear").forEach((btn) => {
      btn.addEventListener("click", () => {
        consultaQrState.busca = "";
        document.querySelectorAll("#cms-qr-search-input, #cms-price-lookup-input").forEach((inp) => {
          inp.value = "";
          inp.focus();
        });
        document.querySelectorAll("[data-qr-color]").forEach((c) => c.classList.remove("active"));
        renderizarGradeConsultaQr("");
      });
    });

    // Pills de Categoria (suporte a data-cms-qr-cat e data-qr-cat)
    document.querySelectorAll("[data-cms-qr-cat], [data-qr-cat]").forEach((pill) => {
      pill.addEventListener("click", () => {
        const cat = pill.dataset.cmsQrCat || pill.dataset.qrCat || "todos";
        consultaQrState.categoria = cat;
        document.querySelectorAll("[data-cms-qr-cat], [data-qr-cat]").forEach((b) => {
          const bCat = b.dataset.cmsQrCat || b.dataset.qrCat;
          b.classList.toggle("active", bCat === cat);
        });
        renderizarGradeConsultaQr();
      });
    });

    // =========================================================================
    // FILTRO LIMPO DE COR EM POPOVER (UI/UX PRO MAX - CAMPO LIMPO E MINIMALISTA)
    // =========================================================================
    const btnToggleColor = document.getElementById("btn-cms-qr-color-filter-toggle");
    const popoverColor = document.getElementById("cms-qr-color-popover");
    const popoverSearch = document.getElementById("cms-qr-color-popover-search");
    const arrowColor = document.getElementById("cms-qr-color-filter-arrow");

    btnToggleColor?.addEventListener("click", (e) => {
      // Se clicou no botão "x" de remover o filtro de cor
      if (e.target.closest("#btn-cms-qr-remove-color-x")) {
        e.stopPropagation();
        consultaQrState.corFiltro = "";
        document.querySelectorAll(".cms-color-popover-item").forEach((item) => {
          item.classList.toggle("active", (item.dataset.qrColor || "") === "");
        });
        renderizarGradeConsultaQr();
        return;
      }

      if (!popoverColor) return;
      const aberto = popoverColor.style.display === "block";
      popoverColor.style.display = aberto ? "none" : "block";
      if (arrowColor) arrowColor.textContent = aberto ? "▼" : "▲";
      if (!aberto && popoverSearch) {
        popoverSearch.value = "";
        filtrarItensPopoverCor("");
        setTimeout(() => popoverSearch.focus(), 60);
      }
    });

    document.getElementById("btn-cms-qr-close-color-popover")?.addEventListener("click", () => {
      if (popoverColor) popoverColor.style.display = "none";
      if (arrowColor) arrowColor.textContent = "▼";
    });

    function filtrarItensPopoverCor(termo) {
      const q = normalizarTextoBusca(termo);
      document.querySelectorAll(".cms-color-popover-item").forEach((btn) => {
        if (!q || !btn.dataset.qrColor) {
          btn.style.display = "flex";
        } else {
          const txt = normalizarTextoBusca(btn.textContent || "");
          btn.style.display = txt.includes(q) ? "flex" : "none";
        }
      });
    }

    popoverSearch?.addEventListener("input", (e) => {
      filtrarItensPopoverCor(e.target.value);
    });

    // Clique em uma cor no popover
    document.querySelectorAll(".cms-color-popover-item").forEach((itemBtn) => {
      itemBtn.addEventListener("click", () => {
        const cor = itemBtn.dataset.qrColor || "";
        consultaQrState.corFiltro = cor;

        document.querySelectorAll(".cms-color-popover-item").forEach((b) => {
          b.classList.toggle("active", (b.dataset.qrColor || "") === cor);
        });

        if (popoverColor) popoverColor.style.display = "none";
        if (arrowColor) arrowColor.textContent = "▼";

        renderizarGradeConsultaQr();
      });
    });

    // Fechar popover ao clicar fora
    document.addEventListener("click", (e) => {
      if (popoverColor && popoverColor.style.display === "block") {
        if (!popoverColor.contains(e.target) && !btnToggleColor?.contains(e.target)) {
          popoverColor.style.display = "none";
          if (arrowColor) arrowColor.textContent = "▼";
        }
      }
    });

    // Seletor Dropdown de Linhas de Filamento (Bambu Lab, Masterprint, etc.)
    document.getElementById("cms-qr-filament-line-select")?.addEventListener("change", (e) => {
      const val = e.target.value || "todos";
      consultaQrState.categoria = val;
      document.querySelectorAll("[data-cms-qr-cat], [data-qr-cat]").forEach((b) => {
        const bCat = b.dataset.cmsQrCat || b.dataset.qrCat;
        b.classList.toggle("active", bCat === (val === "todos" ? "todos" : "cores"));
      });
      renderizarGradeConsultaQr();
    });

    // Clientes & Leads
    document.getElementById("cms-clients-search-input")?.addEventListener("input", (e) => {
      clientesState.busca = e.target.value || "";
      renderizarListaClientesCms();
    });

    document.getElementById("cms-clients-filter-select")?.addEventListener("change", (e) => {
      clientesState.filtro = e.target.value || "todos";
      renderizarListaClientesCms();
    });

    document.getElementById("btn-cms-sync-clients")?.addEventListener("click", async () => {
      const btn = document.getElementById("btn-cms-sync-clients");
      if (btn) btn.textContent = "⏳ Sincronizando...";
      if (window.SJ_DB?.clientes?.sincronizarNuvem) {
        await window.SJ_DB.clientes.sincronizarNuvem();
      }
      if (btn) btn.textContent = "🔄 Sincronizar";
      renderizarListaClientesCms();
      mostrarToast("Banco de dados de clientes sincronizado com sucesso!", "success");
    });

    document.getElementById("btn-cms-export-clients-csv")?.addEventListener("click", () => {
      exportarClientesCsv();
    });
    document.getElementById("btn-cms-export-clients")?.addEventListener("click", () => {
      exportarClientesCsv();
    });

    document.getElementById("btn-cms-new-quote")?.addEventListener("click", () => {
      if (document.getElementById("cms-pane-emitir-orcamento")) {
        selecionarAbaCms("emitir-orcamento", { subtab: "novo" });
      } else {
        abrirEmissorOrcamento();
      }
    });

    document.getElementById("btn-cms-new-client")?.addEventListener("click", () => {
      abrirFormularioClienteLead(null);
    });

    document.getElementById("btn-cms-close-client-form")?.addEventListener("click", () => {
      fecharFormularioClienteLead();
    });

    document.getElementById("btn-cms-cancel-client-lead")?.addEventListener("click", () => {
      fecharFormularioClienteLead();
    });

    document.getElementById("form-cms-client-lead")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const id = document.getElementById("cms-cli-id")?.value.trim();
      const nome = document.getElementById("cms-cli-nome")?.value.trim();
      const whatsapp = document.getElementById("cms-cli-whatsapp")?.value.trim();
      const cpf = document.getElementById("cms-cli-cpf")?.value.trim();
      const email = document.getElementById("cms-cli-email")?.value.trim().toLowerCase();
      const cidade = document.getElementById("cms-cli-cidade")?.value.trim();
      const origem = document.getElementById("cms-cli-origem")?.value || "Lead WhatsApp / Balcão";
      const endereco = document.getElementById("cms-cli-endereco")?.value.trim();
      const observacoes = document.getElementById("cms-cli-obs")?.value.trim();

      if (!nome || !whatsapp) {
        alert("Preencha o Nome e o WhatsApp do cliente.");
        return;
      }

      window.SJ_DB.clientes.salvar({
        id: id || ("cli-" + Date.now()),
        nome,
        whatsapp,
        cepTelefone: whatsapp,
        cpf,
        cnpjCpf: cpf,
        email,
        bairroCidadeUf: cidade,
        origem,
        endereco,
        observacoes,
        cadastroAprovado: true
      });

      fecharFormularioClienteLead();
      renderizarListaClientesCms();
      mostrarToast(`✅ Cliente <strong>${nome}</strong> salvo com sucesso no banco de dados!`, "success");
    });
  }

  function atualizarSiteAposEdicaoCms() {
    renderizarCapaHome();
    renderizarCatalogoCompleto();
    atualizarCaixaLateral();
    if (state.produtoDetalheAtivo) {
      abrirPaginaProduto(state.produtoDetalheAtivo, null, false);
    }
  }

  const ADMIN_ROUTE_BY_TAB = {
    inicio: "/admin/inicio",
    produtos: "/admin/catalogo",
    "orcamentos-clientes": "/admin/orcamentos",
    "emitir-orcamento": "/admin/orcamentos/novo",
    clientes: "/admin/clientes",
    equipe: "/admin/acessos",
    "consulta-qr": "/admin/consulta-qr",
    banner: "/admin/banner",
    supabase: "/admin/supabase",
    exportar: "/admin/backup",
    lgpd: "/admin/lgpd"
  };

  function resolverAbaAdminPorUrl() {
    const pathname = (window.location.pathname || "").replace(/\/+$/, "").toLowerCase();
    const params = new URLSearchParams(window.location.search);
    const abaParam = params.get("aba");
    if (abaParam) {
      return { aba: abaParam, subtab: params.get("sub") || "novo", fromUrl: true };
    }
    if (pathname === "/admin/orcamentos/novo" || pathname === "/admin/emitir-orcamento") {
      return { aba: "emitir-orcamento", subtab: "novo", fromUrl: true };
    }
    if (pathname === "/admin/orcamentos/historico" || pathname === "/admin/historico-orcamentos") {
      return { aba: "emitir-orcamento", subtab: "historico", fromUrl: true };
    }
    if (pathname === "/admin/orcamentos") {
      return { aba: "orcamentos-clientes", subtab: "novo", fromUrl: true };
    }
    const entries = Object.entries(ADMIN_ROUTE_BY_TAB);
    for (const [tabKey, routePath] of entries) {
      if (pathname === routePath) {
        return { aba: tabKey, subtab: "novo", fromUrl: true };
      }
    }
    return { aba: document.getElementById("cms-pane-inicio") ? "inicio" : "produtos", subtab: "novo", fromUrl: false };
  }

  function selecionarAbaCms(aba, options = {}) {
    const opts = options && typeof options === "object" ? options : {};

    // Protege alterações não salvas ao sair da página Emitir Orçamento
    if (
      cmsState.abaAtiva === "emitir-orcamento" &&
      aba !== "emitir-orcamento" &&
      !opts.force &&
      window.SJ_ISSUED_QUOTES &&
      typeof window.SJ_ISSUED_QUOTES.confirmarSaida === "function"
    ) {
      if (!window.SJ_ISSUED_QUOTES.confirmarSaida()) {
        return;
      }
    }

    // Trava de interface: apenas ADMIN pode abrir a aba de Acessos / Configurações críticas
    const abasSomenteAdmin = ["equipe", "supabase", "exportar"];
    const papelAtual = String(state.usuarioGoogle?.role || "").toLowerCase();
    if (abasSomenteAdmin.includes(aba) && papelAtual && papelAtual !== "admin") {
      mostrarToast("Apenas o Administrador pode acessar esta área.", "warning");
      aba = document.getElementById("cms-pane-inicio") ? "inicio" : "produtos";
    }

    cmsState.abaAtiva = aba;
    document.querySelectorAll("[data-cms-tab]").forEach((btn) => {
      const ativo = btn.dataset.cmsTab === aba;
      btn.classList.toggle("active", ativo);
      if (ativo) {
        btn.setAttribute("aria-current", "page");
      } else {
        btn.removeAttribute("aria-current");
      }
    });

    // Garante que o estúdio antigo (#quote-studio-view) fique oculto ao navegar pelo painel
    const legacyStudio = document.getElementById("quote-studio-view");
    if (legacyStudio && document.getElementById("cms-pane-emitir-orcamento")) {
      legacyStudio.style.display = "none";
    }

    // Se a aba selecionada está dentro do submenu "Mais", expande-o e destaca o botão "Mais"
    const abasNoMais = ["consulta-qr", "banner", "supabase", "exportar", "lgpd"];
    const maisToggleBtn = document.getElementById("btn-crm-nav-mais");
    const maisPanel = document.getElementById("crm-nav-mais-panel");
    if (maisToggleBtn) {
      const emMais = abasNoMais.includes(aba);
      maisToggleBtn.classList.toggle("active", emMais);
      if (emMais && maisPanel) {
        maisPanel.hidden = false;
        maisToggleBtn.setAttribute("aria-expanded", "true");
      }
    }

    const mapPanes = {
      inicio: "cms-pane-inicio",
      produtos: "cms-pane-produtos",
      "orcamentos-clientes": "cms-pane-orcamentos-clientes",
      "emitir-orcamento": "cms-pane-emitir-orcamento",
      "consulta-qr": "cms-pane-consulta-qr",
      clientes: "cms-pane-clientes",
      banner: "cms-pane-banner",
      exportar: "cms-pane-exportar",
      supabase: "cms-pane-supabase",
      equipe: "cms-pane-equipe",
      lgpd: "cms-pane-lgpd"
    };
    const mapTitles = {
      inicio: "Início",
      produtos: "Catálogo",
      "orcamentos-clientes": "Orçamentos",
      "emitir-orcamento": "Emitir Orçamento",
      "consulta-qr": "Consulta de Preço & QR Code",
      clientes: "Clientes & Leads",
      equipe: "Acessos",
      banner: "Banner & Sorteio",
      supabase: "Supabase & Nuvem",
      exportar: "Backup & Dados",
      lgpd: "Solicitações LGPD"
    };
    const titleEl = document.getElementById("admin-cms-title");
    if (titleEl && mapTitles[aba]) {
      titleEl.textContent = mapTitles[aba];
    }
    Object.entries(mapPanes).forEach(([key, id]) => {
      const el = document.getElementById(id);
      if (el) {
        const ativo = key === aba;
        el.classList.toggle("active", ativo);
        el.style.display = ativo ? "block" : "none";
      }
    });

    // Atualiza URL amigável via History API (permite recarregar, voltar e abrir em outra aba)
    if (!opts.skipHistory && window.location.pathname.includes("admin")) {
      let targetUrl = ADMIN_ROUTE_BY_TAB[aba] || "/admin/inicio";
      if (aba === "emitir-orcamento" && opts.subtab === "historico") {
        targetUrl = "/admin/orcamentos/historico";
      }
      if (window.location.pathname !== targetUrl) {
        try {
          const method = opts.replace ? "replaceState" : "pushState";
          window.history[method]({ aba, subtab: opts.subtab || "novo" }, "", targetUrl);
        } catch (_) { }
      }
    }

    if (aba === "inicio") {
      renderizarPainelInicioCms();
    }
    if (aba === "produtos") {
      renderizarListaProdutosCms();
    }
    if (aba === "orcamentos-clientes") {
      renderizarOrcamentosPortalCms();
    }
    if (aba === "emitir-orcamento") {
      window.SJ_ISSUED_QUOTES?.abrir?.(opts);
    }
    if (aba === "consulta-qr") {
      renderizarGradeConsultaQr();
    }
    if (aba === "clientes") {
      renderizarListaClientesCms();
      window.SJ_CUSTOMERS?.abrir?.(opts);
    }
    if (aba === "supabase") {
      atualizarStatusSupabaseNoCms();
    }
    if (aba === "equipe") {
      renderizarPainelEquipeCms();
    }
    if (aba === "lgpd") {
      renderizarPainelLgpdCms();
    }
  }

  async function renderizarPainelInicioCms() {
    const kpiQuotesEl = document.getElementById("inicio-kpi-quotes");
    const kpiOutEl = document.getElementById("inicio-kpi-out");
    const kpiLowEl = document.getElementById("inicio-kpi-low");
    const kpiClientsEl = document.getElementById("inicio-kpi-clients");
    const listEl = document.getElementById("cms-inicio-attention-list");
    if (!kpiOutEl || !listEl) return;

    const skus = gerarListaSkusCms();
    const outItems = skus.filter((s) => (s.estoqueStatus || "disponivel") === "esgotado");
    const lowItems = skus.filter((s) => (s.estoqueStatus || "disponivel") === "poucas_unidades");
    kpiOutEl.textContent = String(outItems.length);
    if (kpiLowEl) kpiLowEl.textContent = String(lowItems.length);

    // Clientes novos últimos 7 dias
    const seteDiasAtras = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const clientesLocais = window.SJ_DB?.clientes?.listar ? (window.SJ_DB.clientes.listar() || []) : [];
    const emailsContados = new Set();
    let clientesNovos7d = 0;
    clientesLocais.forEach((c) => {
      const ts = c.criadoEm ? new Date(c.criadoEm).getTime() : 0;
      if (ts >= seteDiasAtras) {
        clientesNovos7d++;
        if (c.email) emailsContados.add(String(c.email).toLowerCase());
      }
    });
    (cmsState.profilesCache || []).forEach((p) => {
      if ((p.role === "customer" || p.role === "user") && p.created_at) {
        const ts = new Date(p.created_at).getTime();
        const em = String(p.email || "").toLowerCase();
        if (ts >= seteDiasAtras && (!em || !emailsContados.has(em))) {
          clientesNovos7d++;
        }
      }
    });
    if (kpiClientsEl) kpiClientsEl.textContent = String(clientesNovos7d);

    let quotes = cmsState.quotesCache || [];
    if (window.SJ_SUPABASE?.quotes?.listarTodos && quotes.length === 0) {
      const resQ = await window.SJ_SUPABASE.quotes.listarTodos();
      if (resQ?.sucesso) {
        quotes = resQ.dados || [];
        cmsState.quotesCache = quotes;
      }
    }

    const novosOrcamentos = quotes.filter((q) => q.status === "solicitado" || q.changed_by_customer);
    if (kpiQuotesEl) kpiQuotesEl.textContent = String(novosOrcamentos.length);
    const badgeSidebar = document.getElementById("cms-portal-quotes-badge");
    if (badgeSidebar) badgeSidebar.textContent = String(novosOrcamentos.length || quotes.length);

    // Solicitações LGPD pendentes
    let lgpdList = cmsState.lgpdCache || [];
    if (window.SJ_SUPABASE?.direitosTitular?.listarSolicitacoes && lgpdList.length === 0) {
      try {
        const resLgpd = await window.SJ_SUPABASE.direitosTitular.listarSolicitacoes();
        if (Array.isArray(resLgpd)) {
          lgpdList = resLgpd;
          cmsState.lgpdCache = lgpdList;
        }
      } catch (_) { }
    }
    atualizarBadgesLgpdAdmin(lgpdList);

    const blocks = [];

    // 1. Acessos pendentes (só admin)
    const ehAdmin = String(state.usuarioGoogle?.role || "").toLowerCase() === "admin";
    const staffPendentes = ehAdmin ? (cmsState.profilesCache || []).filter((p) => p.status === "pending") : [];
    staffPendentes.slice(0, 3).forEach((p) => {
      blocks.push(`
        <div class="cms-attention-row">
          <div class="cms-attention-row-info">
            <div class="cms-attention-row-title">
              <span class="cms-status-pill is-yellow">Acesso pendente</span>
              <span>${escaparHtml(p.nome || p.email)}</span>
            </div>
            <div class="cms-attention-row-meta">Solicitação de funcionário aguardando aprovação (${escaparHtml(p.email)})</div>
          </div>
          <button type="button" class="btn-cms-secondary" data-inicio-action="acessos">Revisar acesso</button>
        </div>
      `);
    });

    // 1b. Solicitações LGPD pendentes ou com SLA próximo
    const lgpdPendentes = lgpdList
      .filter((s) => s.status === "recebida" || s.status === "em_analise")
      .sort((a, b) => new Date(a.prazo_limite || a.prazo_resposta || 0) - new Date(b.prazo_limite || b.prazo_resposta || 0));
    lgpdPendentes.slice(0, 4).forEach((s) => {
      const prazoDate = new Date(s.prazo_limite || s.prazo_resposta || Date.now());
      const diasRest = Math.ceil((prazoDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
      const pillClass = diasRest < 0 ? "is-red" : diasRest <= 5 ? "is-yellow" : "is-orange";
      const pillTxt = diasRest < 0 ? `LGPD atrasada (${Math.abs(diasRest)}d)` : diasRest <= 5 ? `LGPD urgente (${diasRest}d)` : `LGPD pendente (${diasRest}d)`;
      const nomeTitular = s.titular_nome || s.nome || "Titular";
      blocks.push(`
        <div class="cms-attention-row">
          <div class="cms-attention-row-info">
            <div class="cms-attention-row-title">
              <span class="cms-status-pill ${pillClass}">${escaparHtml(pillTxt)}</span>
              <span>${escaparHtml(s.protocolo)} — ${escaparHtml(nomeTitular)}</span>
            </div>
            <div class="cms-attention-row-meta">${escaparHtml(obterRotuloTipoLgpdCms(s.tipo_solicitacao || s.tipo))} · Prazo ${escaparHtml(prazoDate.toLocaleDateString("pt-BR"))}</div>
          </div>
          <button type="button" class="btn-cms-secondary" data-inicio-open-lgpd="${escaparHtml(s.id)}">Revisar LGPD</button>
        </div>
      `);
    });

    // 2. Orçamentos aguardando resposta
    novosOrcamentos.slice(0, 5).forEach((q) => {
      const snap = q.customer_snapshot && typeof q.customer_snapshot === "object" ? q.customer_snapshot : {};
      const nomeCli = snap.display_name || q.cliente_nome || "Cliente";
      const qtdItens = Array.isArray(q.quote_items) ? q.quote_items.length : 0;
      const dataStr = q.created_at ? new Date(q.created_at).toLocaleDateString("pt-BR") : "Recente";
      blocks.push(`
        <div class="cms-attention-row">
          <div class="cms-attention-row-info">
            <div class="cms-attention-row-title">
              <span class="cms-status-pill is-orange">${q.changed_by_customer ? "Alterado pelo cliente" : "Orçamento novo"}</span>
              <span>#${escaparHtml(q.quote_number)} — ${escaparHtml(nomeCli)}</span>
            </div>
            <div class="cms-attention-row-meta">${qtdItens} ${qtdItens === 1 ? "item" : "itens"} · Recebido em ${escaparHtml(dataStr)}${q.precisa_nota_fiscal ? " · Com Nota Fiscal" : ""}</div>
          </div>
          <button type="button" class="btn-cms-secondary" data-inicio-open-quote="${escaparHtml(q.id)}">Responder</button>
        </div>
      `);
    });

    // 3. Produtos esgotados
    outItems.slice(0, 6).forEach((item) => {
      blocks.push(`
        <div class="cms-attention-row">
          <div class="cms-attention-row-info">
            <div class="cms-attention-row-title">
              <span class="cms-status-pill is-red">Esgotado</span>
              <span>${escaparHtml(item.nome)}</span>
            </div>
            <div class="cms-attention-row-meta">${escaparHtml(item.codigo || "Catálogo")} · ${escaparHtml(item.preco || "Sob consulta")}</div>
          </div>
          <button type="button" class="btn-cms-secondary" data-inicio-open-prod="${escaparHtml(item.produtoId)}" data-inicio-cor-idx="${item.corIndex !== null && item.corIndex !== undefined ? item.corIndex : ""}">Atualizar estoque</button>
        </div>
      `);
    });

    if (blocks.length === 0) {
      listEl.innerHTML = `<div style="padding:28px; text-align:center; color:#64748b; font-size:0.88rem; border:1px dashed #cbd5e1; border-radius:12px;">Tudo em dia por aqui. Nenhum orçamento pendente ou produto esgotado no momento.</div>`;
      return;
    }

    listEl.innerHTML = blocks.join("");

    listEl.querySelectorAll("[data-inicio-action='acessos']").forEach((btn) => {
      btn.addEventListener("click", () => selecionarAbaCms("equipe"));
    });

    listEl.querySelectorAll("[data-inicio-open-quote]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const qId = btn.dataset.inicioOpenQuote;
        selecionarAbaCms("orcamentos-clientes");
        const q = (cmsState.quotesCache || []).find((item) => String(item.id) === String(qId));
        if (q) abrirGavetaOrcamentoPortalCms(q);
      });
    });

    listEl.querySelectorAll("[data-inicio-open-lgpd]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sId = btn.dataset.inicioOpenLgpd;
        selecionarAbaCms("lgpd");
        const s = (cmsState.lgpdCache || []).find((item) => String(item.id) === String(sId));
        if (s) abrirGavetaLgpdCms(s);
      });
    });

    listEl.querySelectorAll("[data-inicio-open-prod]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const prodId = btn.dataset.inicioOpenProd;
        const corIdxRaw = btn.dataset.inicioCorIdx;
        const corIdx = corIdxRaw !== "" ? parseInt(corIdxRaw, 10) : null;
        selecionarAbaCms("produtos");
        abrirEditorProdutoCms(prodId, isNaN(corIdx) ? null : corIdx);
      });
    });
  }

  function montarDadosFiscaisOrcamentoCms(q) {
    const statusLabels = {
      solicitado: "Solicitado",
      em_analise: "Em análise",
      respondido: "Respondido",
      aprovado: "Aprovado",
      recusado: "Recusado",
      cancelado: "Cancelado"
    };
    const statusClasses = {
      solicitado: "is-orange",
      em_analise: "is-yellow",
      respondido: "is-green",
      aprovado: "is-green",
      recusado: "is-red",
      cancelado: "is-neutral"
    };
    const fmtBRL = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
    const fmtCpf = (v) => {
      const d = String(v || "").replace(/\D/g, "");
      return d.length === 11 ? `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}` : v;
    };
    const fmtCnpj = (v) => {
      const d = String(v || "").replace(/\D/g, "");
      return d.length === 14 ? `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}` : v;
    };
    const fmtCep = (v) => {
      const d = String(v || "").replace(/\D/g, "");
      return d.length === 8 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
    };

    const snap = q.customer_snapshot && typeof q.customer_snapshot === "object" ? q.customer_snapshot : {};
    const comNota = Boolean(q.precisa_nota_fiscal);
    const tipo = snap.person_type === "pj" ? "pj" : "pf";
    const nomeExib = snap.display_name || q.cliente_nome || "Cliente";
    const docLimpo = snap.documento || (tipo === "pj" ? snap.cnpj : snap.cpf) || "";
    const docFmt = tipo === "pj" ? (docLimpo ? fmtCnpj(docLimpo) : "—") : (docLimpo ? fmtCpf(docLimpo) : "—");
    const docTitulo = tipo === "pj" ? "CNPJ" : "CPF";
    const telStr = snap.telefone || q.cliente_telefone || "";
    const emailStr = snap.email || q.cliente_email || "";

    const endLinha = [
      [snap.logradouro, snap.numero].filter(Boolean).join(", "),
      snap.complemento || "",
      snap.bairro || "",
      [snap.cidade, snap.uf].filter(Boolean).join(" / "),
      snap.cep ? `CEP ${fmtCep(snap.cep)}` : ""
    ].filter(Boolean).join(" • ");

    const textoFiscal = [
      `ORÇAMENTO #${q.quote_number} (${comNota ? "COM NOTA FISCAL" : "SEM NOTA FISCAL"})`,
      `Tipo: ${tipo === "pj" ? "Pessoa Jurídica" : "Pessoa Física"}`,
      tipo === "pj" ? `Razão Social: ${snap.razao_social || nomeExib}` : `Nome: ${snap.nome || nomeExib}`,
      tipo === "pj" && snap.nome_fantasia ? `Nome Fantasia: ${snap.nome_fantasia}` : "",
      `${docTitulo}: ${docFmt}`,
      tipo === "pj" && snap.inscricao_estadual ? `Inscrição Estadual: ${snap.inscricao_estadual}` : "",
      tipo === "pj" && snap.contato_nome ? `Contato: ${snap.contato_nome}` : "",
      `Telefone: ${telStr || "—"}`,
      `E-mail: ${emailStr || "—"}`,
      endLinha ? `Endereço: ${endLinha}` : ""
    ].filter(Boolean).join("\n");

    const telDigitos = String(telStr).replace(/\D/g, "");
    const telWa = telDigitos ? (telDigitos.startsWith("55") ? telDigitos : `55${telDigitos}`) : "";
    const waMsgCliente = telWa
      ? encodeURIComponent(`Olá ${nomeExib}! Aqui é da Loja SJ 3D sobre o seu Orçamento nº ${q.quote_number}.`)
      : "";

    const itens = Array.isArray(q.quote_items) ? q.quote_items : [];
    const totalRef = itens.reduce((acc, it) => acc + Number(it.unit_price || 0) * Number(it.quantity || 1), 0);

    return {
      statusLabels,
      statusClasses,
      fmtBRL,
      snap,
      comNota,
      tipo,
      nomeExib,
      docFmt,
      docTitulo,
      telStr,
      emailStr,
      endLinha,
      textoFiscal,
      telWa,
      waMsgCliente,
      itens,
      totalRef
    };
  }

  function abrirGavetaOrcamentoPortalCms(q) {
    const drawer = document.getElementById("cms-quote-drawer");
    const titleEl = document.getElementById("cms-quote-drawer-title");
    const subEl = document.getElementById("cms-quote-drawer-sub");
    const bodyEl = document.getElementById("cms-quote-drawer-body");
    if (!drawer || !bodyEl || !q) return;

    const d = montarDadosFiscaisOrcamentoCms(q);
    const dataFmt = q.created_at ? new Date(q.created_at).toLocaleString("pt-BR") : "—";
    const valorFmt = q.admin_total != null ? String(q.admin_total) : "";

    if (titleEl) titleEl.textContent = `Orçamento #${q.quote_number}`;
    if (subEl) subEl.textContent = `${d.nomeExib} · Recebido em ${dataFmt}`;

    const itensHtml = d.itens
      .map(
        (it) => `<li style="display:flex; justify-content:space-between; gap:8px; padding:7px 0; border-bottom:1px dashed #e2e8f0; font-size:0.84rem;">
          <span><strong>${escaparHtml(it.quantity)}x</strong> ${escaparHtml(it.product_name)}</span>
          <strong>${escaparHtml(d.fmtBRL(Number(it.unit_price || 0) * Number(it.quantity || 1)))}</strong>
        </li>`
      )
      .join("");

    bodyEl.innerHTML = `
      <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px;">
        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
          <span class="cms-status-pill ${d.statusClasses[q.status] || "is-neutral"}">${escaparHtml(d.statusLabels[q.status] || q.status)}</span>
          <span class="cms-status-pill ${d.comNota ? "is-green" : "is-neutral"}">${d.comNota ? "Com Nota Fiscal" : "Sem Nota Fiscal"}</span>
          <span class="cms-status-pill is-neutral">${d.tipo === "pj" ? "Pessoa Jurídica" : "Pessoa Física"}</span>
          ${q.changed_by_customer ? `<span class="cms-status-pill is-yellow">Alterado pelo cliente</span>` : ""}
        </div>
        <button type="button" class="btn-cms-secondary" id="btn-drawer-copy-fiscal">Copiar dados para nota</button>
      </div>

      <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:14px; font-size:0.83rem; color:#1e293b; display:grid; gap:6px;">
        <div><strong>${d.tipo === "pj" ? "Razão Social:" : "Nome:"}</strong> ${escaparHtml(d.nomeExib)}</div>
        ${d.tipo === "pj" && d.snap.nome_fantasia && d.snap.nome_fantasia !== d.nomeExib ? `<div><strong>Nome Fantasia:</strong> ${escaparHtml(d.snap.nome_fantasia)}</div>` : ""}
        <div><strong>${d.docTitulo}:</strong> ${escaparHtml(d.docFmt)}</div>
        ${d.tipo === "pj" && d.snap.inscricao_estadual ? `<div><strong>IE:</strong> ${escaparHtml(d.snap.inscricao_estadual)}</div>` : ""}
        ${d.tipo === "pj" && d.snap.contato_nome ? `<div><strong>Contato:</strong> ${escaparHtml(d.snap.contato_nome)}</div>` : ""}
        <div><strong>Telefone:</strong> ${escaparHtml(d.telStr || "—")} ${d.telWa ? `<a href="https://wa.me/${escaparHtml(d.telWa)}?text=${d.waMsgCliente}" target="_blank" rel="noopener" style="margin-left:8px; color:#15803d; font-weight:700; text-decoration:none;">Abrir WhatsApp ↗</a>` : ""}</div>
        ${d.emailStr ? `<div><strong>E-mail:</strong> ${escaparHtml(d.emailStr)}</div>` : ""}
        ${d.endLinha ? `<div><strong>Endereço:</strong> ${escaparHtml(d.endLinha)}</div>` : ""}
      </div>

      <div style="background:#ffffff; border:1px solid #e2e8f0; border-radius:12px; padding:12px 14px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px; font-size:0.8rem; color:#64748b;">
          <strong>Itens solicitados</strong>
          <span>Referência: <strong>${escaparHtml(d.fmtBRL(d.totalRef))}</strong></span>
        </div>
        ${itensHtml ? `<ul style="list-style:none; margin:0; padding:0;">${itensHtml}</ul>` : `<div style="font-size:0.82rem; color:#64748b;">Sem itens listados.</div>`}
        ${q.notes ? `<div style="margin-top:10px; padding-top:8px; border-top:1px solid #e2e8f0; font-size:0.82rem; color:#334155;"><strong>Observação do cliente:</strong> ${escaparHtml(q.notes)}</div>` : ""}
      </div>

      <div class="cms-drawer-section" style="padding-top:4px;">
        <div class="cms-field-row-2">
          <div class="cms-field">
            <label for="drawer-quote-status">Status do orçamento</label>
            <select id="drawer-quote-status">
              <option value="solicitado" ${q.status === "solicitado" ? "selected" : ""}>Solicitado</option>
              <option value="em_analise" ${q.status === "em_analise" ? "selected" : ""}>Em análise</option>
              <option value="respondido" ${q.status === "respondido" ? "selected" : ""}>Respondido</option>
              <option value="aprovado" ${q.status === "aprovado" ? "selected" : ""}>Aprovado</option>
              <option value="recusado" ${q.status === "recusado" ? "selected" : ""}>Recusado</option>
              <option value="cancelado" ${q.status === "cancelado" ? "selected" : ""}>Cancelado</option>
            </select>
          </div>
          <div class="cms-field">
            <label for="drawer-quote-valor">Valor final da resposta (R$)</label>
            <input type="number" step="0.01" min="0" id="drawer-quote-valor" value="${escaparHtml(valorFmt)}" placeholder="Ex: 149.90" />
          </div>
        </div>
        <div class="cms-field">
          <label for="drawer-quote-resp">Retorno / Observação para o cliente</label>
          <textarea id="drawer-quote-resp" rows="3" placeholder="Ex: Valor confirmado para retirada hoje ou prazo de envio..." style="width:100%; padding:10px 12px; border:1.5px solid #cbd5e1; border-radius:9px; font-family:inherit; font-size:0.85rem;">${escaparHtml(q.admin_response || "")}</textarea>
        </div>
        <div style="display:flex; justify-content:flex-end; gap:10px; padding-top:6px;">
          <button type="button" class="btn-cms-cancel" id="btn-drawer-quote-cancel">Fechar</button>
          <button type="button" class="btn-cms-save" id="btn-drawer-quote-save">Salvar resposta</button>
        </div>
      </div>
    `;

    document.getElementById("btn-drawer-copy-fiscal")?.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(d.textoFiscal);
        mostrarToast("Dados fiscais copiados!", "success");
      } catch (_) {
        mostrarToast("Não foi possível copiar automaticamente.", "warning");
      }
    });

    document.getElementById("btn-drawer-quote-cancel")?.addEventListener("click", () => {
      if (typeof drawer.close === "function") drawer.close();
    });

    document.getElementById("btn-drawer-quote-save")?.addEventListener("click", async () => {
      const btn = document.getElementById("btn-drawer-quote-save");
      const statusEl = document.getElementById("drawer-quote-status");
      const valorEl = document.getElementById("drawer-quote-valor");
      const respEl = document.getElementById("drawer-quote-resp");
      if (btn) {
        btn.disabled = true;
        btn.textContent = "Salvando...";
      }
      let statusEscolhido = statusEl ? statusEl.value : "em_analise";
      const valorVal = valorEl ? valorEl.value.trim() : "";
      const respVal = respEl ? respEl.value.trim() : "";
      if ((valorVal || respVal) && statusEscolhido === "solicitado") {
        statusEscolhido = "respondido";
      }

      const r = await window.SJ_SUPABASE.quotes.responderEquipe(q.id, {
        status: statusEscolhido,
        admin_total: valorVal,
        admin_response: respVal,
        limparAlterado: true
      });
      if (btn) {
        btn.disabled = false;
        btn.textContent = "Salvar resposta";
      }
      if (r && r.sucesso) {
        if (typeof drawer.close === "function") drawer.close();
        mostrarToast("Orçamento atualizado!", "success");
        await renderizarOrcamentosPortalCms();
        if (cmsState.abaAtiva === "inicio") renderizarPainelInicioCms();
      } else {
        mostrarToast(`Erro ao salvar orçamento: ${escaparHtml(r?.mensagem || "verifique suas permissões")}`, "warning");
      }
    });

    if (typeof drawer.showModal === "function") {
      drawer.showModal();
    } else {
      drawer.setAttribute("open", "");
    }
  }

  // =====================================================================
  // GESTÃO DE ORÇAMENTOS DOS CLIENTES (/conta -> public.quotes + quote_items) — STAFF & ADMIN
  // =====================================================================
  async function renderizarOrcamentosPortalCms() {
    const listEl = document.getElementById("cms-portal-quotes-list");
    const badgeEl = document.getElementById("cms-portal-quotes-badge");
    const filterEl = document.getElementById("cms-filter-quotes-status");
    const filterNfEl = document.getElementById("cms-filter-quotes-nf");
    const searchEl = document.getElementById("cms-search-quotes-input");
    if (!window.SJ_SUPABASE?.quotes) return;

    if (listEl) {
      listEl.innerHTML = `<div style="padding:18px;"><div class="cms-skeleton-row"></div></div>`;
    }

    const res = await window.SJ_SUPABASE.quotes.listarTodos();
    if (!res.sucesso) {
      if (listEl) {
        listEl.innerHTML = `<div style="padding:18px; background:#fffbeb; border:1px solid #fde68a; border-radius:12px; color:#92400e; font-size:0.84rem;">${escaparHtml(res.tabelaAusente ? "Execute as Migrations 006 e 007 no SQL Editor do Supabase para ativar Orçamentos dos Clientes." : (res.mensagem || "Erro ao carregar orçamentos."))}</div>`;
      }
      return;
    }

    const todos = res.dados || [];
    cmsState.quotesCache = todos;
    const novosCount = todos.filter((q) => q.status === "solicitado" || q.changed_by_customer).length;
    if (badgeEl) badgeEl.textContent = String(novosCount || todos.length);
    const kpiInicioEl = document.getElementById("inicio-kpi-quotes");
    if (kpiInicioEl) kpiInicioEl.textContent = String(novosCount);

    const filtro = filterEl ? filterEl.value : "todos";
    const filtroNf = filterNfEl ? filterNfEl.value : "todos";
    const busca = (searchEl ? searchEl.value : "").trim().toLowerCase();
    const buscaDigitos = busca.replace(/\D/g, "");

    const filtrados = todos.filter((q) => {
      if (filtro !== "todos" && q.status !== filtro) return false;
      const comNota = Boolean(q.precisa_nota_fiscal);
      if (filtroNf === "com_nf" && !comNota) return false;
      if (filtroNf === "sem_nf" && comNota) return false;
      if (busca) {
        const snap = q.customer_snapshot && typeof q.customer_snapshot === "object" ? q.customer_snapshot : {};
        const docRaw = String(snap.documento || snap.cpf || snap.cnpj || "");
        const alvoTexto = `${q.quote_number || ""} ${q.cliente_nome || ""} ${snap.razao_social || ""} ${snap.nome_fantasia || ""} ${q.cliente_email || ""} ${q.cliente_telefone || ""} ${docRaw}`.toLowerCase();
        const matchTexto = alvoTexto.includes(busca);
        const matchDoc = buscaDigitos.length >= 3 && docRaw.replace(/\D/g, "").includes(buscaDigitos);
        if (!matchTexto && !matchDoc) return false;
      }
      return true;
    });

    if (!listEl) return;
    if (filtrados.length === 0) {
      listEl.innerHTML = `<div style="padding:32px; text-align:center; color:#64748b; font-size:0.86rem;">Nenhum orçamento encontrado neste filtro.</div>`;
      return;
    }

    const hasDrawer = Boolean(document.getElementById("cms-quote-drawer"));
    if (hasDrawer) {
      listEl.innerHTML = filtrados.map((q) => {
        const d = montarDadosFiscaisOrcamentoCms(q);
        const dataCurta = q.created_at ? new Date(q.created_at).toLocaleDateString("pt-BR") : "—";
        const valorMostrado = q.admin_total != null ? d.fmtBRL(q.admin_total) : d.fmtBRL(d.totalRef);
        const qtdItens = d.itens.length;

        return `
          <button type="button" class="cms-quote-row-btn" data-open-quote-drawer="${escaparHtml(q.id)}">
            <div>
              <strong style="font-size:0.9rem; color:#0f172a;">#${escaparHtml(q.quote_number)}</strong>
              ${q.changed_by_customer ? `<div style="font-size:0.68rem; font-weight:700; color:#b45309;">Alterado</div>` : ""}
            </div>
            <div style="min-width:0;">
              <div style="font-weight:700; font-size:0.88rem; color:#0f172a; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escaparHtml(d.nomeExib)}</div>
              <div style="font-size:0.76rem; color:#64748b;">${d.tipo === "pj" ? "PJ" : "PF"} · ${qtdItens} ${qtdItens === 1 ? "item" : "itens"}</div>
            </div>
            <div style="font-size:0.8rem; color:#475569;">${escaparHtml(dataCurta)}</div>
            <div>
              <span class="cms-status-pill ${d.comNota ? "is-green" : "is-neutral"}">${d.comNota ? "Com NF" : "Sem NF"}</span>
            </div>
            <div>
              <span class="cms-status-pill ${d.statusClasses[q.status] || "is-neutral"}">${escaparHtml(d.statusLabels[q.status] || q.status)}</span>
            </div>
            <div style="text-align:right; font-weight:700; font-size:0.88rem; color:#0f172a; font-variant-numeric:tabular-nums;">
              ${escaparHtml(valorMostrado)}
            </div>
          </button>
        `;
      }).join("");

      listEl.querySelectorAll("[data-open-quote-drawer]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const id = btn.dataset.openQuoteDrawer;
          const q = filtrados.find((item) => String(item.id) === String(id));
          if (q) abrirGavetaOrcamentoPortalCms(q);
        });
      });
      return;
    }

    const statusLabels = {
      solicitado: "Solicitado",
      em_analise: "Em análise",
      respondido: "Respondido",
      aprovado: "Aprovado",
      recusado: "Recusado",
      cancelado: "Cancelado"
    };
    const fmtBRL = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
    const fmtCpf = (v) => {
      const d = String(v || "").replace(/\D/g, "");
      return d.length === 11 ? `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}` : v;
    };
    const fmtCnpj = (v) => {
      const d = String(v || "").replace(/\D/g, "");
      return d.length === 14 ? `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}` : v;
    };
    const fmtCep = (v) => {
      const d = String(v || "").replace(/\D/g, "");
      return d.length === 8 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
    };

    const fiscalCopyMap = {};

    listEl.innerHTML = filtrados
      .map((q) => {
        const valorFmt = q.admin_total != null ? String(q.admin_total) : "";
        const dataFmt = q.created_at ? new Date(q.created_at).toLocaleString("pt-BR") : "—";
        const itens = Array.isArray(q.quote_items) ? q.quote_items : [];
        const totalRef = itens.reduce((acc, it) => acc + Number(it.unit_price || 0) * Number(it.quantity || 1), 0);

        const snap = q.customer_snapshot && typeof q.customer_snapshot === "object" ? q.customer_snapshot : {};
        const comNota = Boolean(q.precisa_nota_fiscal);
        const tipo = snap.person_type === "pj" ? "pj" : "pf";
        const nomeExib = snap.display_name || q.cliente_nome || "Cliente";
        const docLimpo = snap.documento || (tipo === "pj" ? snap.cnpj : snap.cpf) || "";
        const docFmt = tipo === "pj" ? (docLimpo ? fmtCnpj(docLimpo) : "—") : (docLimpo ? fmtCpf(docLimpo) : "—");
        const docTitulo = tipo === "pj" ? "CNPJ" : "CPF";
        const telStr = snap.telefone || q.cliente_telefone || "";
        const emailStr = snap.email || q.cliente_email || "";

        const endLinha = [
          [snap.logradouro, snap.numero].filter(Boolean).join(", "),
          snap.complemento || "",
          snap.bairro || "",
          [snap.cidade, snap.uf].filter(Boolean).join(" / "),
          snap.cep ? `CEP ${fmtCep(snap.cep)}` : ""
        ].filter(Boolean).join(" • ");

        fiscalCopyMap[q.id] = [
          `ORÇAMENTO #${q.quote_number} (${comNota ? "COM NOTA FISCAL" : "SEM NOTA FISCAL"})`,
          `Tipo: ${tipo === "pj" ? "Pessoa Jurídica" : "Pessoa Física"}`,
          tipo === "pj" ? `Razão Social: ${snap.razao_social || nomeExib}` : `Nome: ${snap.nome || nomeExib}`,
          tipo === "pj" && snap.nome_fantasia ? `Nome Fantasia: ${snap.nome_fantasia}` : "",
          `${docTitulo}: ${docFmt}`,
          tipo === "pj" && snap.inscricao_estadual ? `Inscrição Estadual: ${snap.inscricao_estadual}` : "",
          tipo === "pj" && snap.contato_nome ? `Contato: ${snap.contato_nome}` : "",
          `Telefone: ${telStr || "—"}`,
          `E-mail: ${emailStr || "—"}`,
          endLinha ? `Endereço: ${endLinha}` : ""
        ].filter(Boolean).join("\n");

        const telDigitos = String(telStr).replace(/\D/g, "");
        const telWa = telDigitos ? (telDigitos.startsWith("55") ? telDigitos : `55${telDigitos}`) : "";
        const waMsgCliente = telWa
          ? encodeURIComponent(`Olá ${nomeExib}! Aqui é da Loja SJ 3D sobre o seu Orçamento nº ${q.quote_number}.`)
          : "";

        const itensHtml = itens
          .map(
            (it) => `<li style="display:flex; justify-content:space-between; gap:8px; padding:5px 0; border-bottom:1px dashed #e2e8f0; font-size:0.83rem;">
              <span><strong>${escaparHtml(it.quantity)}x</strong> ${escaparHtml(it.product_name)}</span>
              <strong>${escaparHtml(fmtBRL(Number(it.unit_price || 0) * Number(it.quantity || 1)))}</strong>
            </li>`
          )
          .join("");

        return `
          <div style="border:1.5px solid ${q.changed_by_customer ? "#f59e0b" : "#e2e8f0"}; border-radius:14px; padding:18px; margin-bottom:14px; background:#fff;">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:10px; margin-bottom:10px;">
              <div>
                <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                  <strong style="font-size:1.05rem; color:#0f172a;">Orçamento nº ${escaparHtml(q.quote_number)}</strong>
                  <span style="padding:3px 10px; border-radius:999px; font-size:0.74rem; font-weight:800; background:#f1f5f9; color:#0f172a;">
                    ${escaparHtml(statusLabels[q.status] || q.status)}
                  </span>
                  <span style="padding:3px 10px; border-radius:999px; font-size:0.72rem; font-weight:800; background:${comNota ? "#dcfce7" : "#f1f5f9"}; color:${comNota ? "#15803d" : "#475569"}; border:1px solid ${comNota ? "#bbf7d0" : "#e2e8f0"};">
                    ${comNota ? "COM NOTA FISCAL" : "SEM NOTA"}
                  </span>
                  <span style="padding:3px 9px; border-radius:999px; font-size:0.72rem; font-weight:800; background:#eff6ff; color:#1d4ed8;">
                    ${tipo === "pj" ? "PJ" : "PF"}
                  </span>
                  ${q.changed_by_customer ? `<span style="background:#fef3c7; color:#b45309; border:1px solid #fde68a; font-size:0.72rem; font-weight:800; padding:3px 9px; border-radius:999px;">Alterado pelo cliente</span>` : ""}
                </div>
                <div style="font-size:0.76rem; color:#64748b; margin-top:4px;">
                  Recebido em ${escaparHtml(dataFmt)} • Referência catálogo: <strong>${escaparHtml(fmtBRL(totalRef))}</strong>
                </div>
              </div>

              <button type="button" class="btn-cms-secondary" data-quote-copy-fiscal="${escaparHtml(q.id)}" style="padding:7px 12px; border-radius:9px; font-size:0.78rem; font-weight:800; cursor:pointer;">
                Copiar dados para emissão da nota
              </button>
            </div>

            <div style="background:${comNota ? "#f0fdf4" : "#f8fafc"}; border:1px solid ${comNota ? "#bbf7d0" : "#e2e8f0"}; border-radius:11px; padding:12px 14px; margin-bottom:12px; font-size:0.82rem; color:#1e293b;">
              <div style="display:flex; flex-wrap:wrap; gap:12px; align-items:center;">
                <span><strong>${tipo === "pj" ? "Razão Social:" : "Nome:"}</strong> ${escaparHtml(nomeExib)}</span>
                ${tipo === "pj" && snap.nome_fantasia && snap.nome_fantasia !== nomeExib ? `<span><strong>Fantasia:</strong> ${escaparHtml(snap.nome_fantasia)}</span>` : ""}
                <span><strong>${docTitulo}:</strong> ${escaparHtml(docFmt)}</span>
                ${telStr ? `<span><strong>${escaparHtml(telStr)}</strong></span>` : ""}
                ${telWa ? `<a href="https://wa.me/${escaparHtml(telWa)}?text=${waMsgCliente}" target="_blank" rel="noopener" style="display:inline-flex; align-items:center; gap:5px; padding:4px 10px; border-radius:8px; background:#16a34a; color:#fff; font-size:0.74rem; font-weight:800; text-decoration:none;">WhatsApp</a>` : ""}
              </div>
              ${comNota ? `
                <div style="margin-top:8px; padding-top:8px; border-top:1px dashed #bbf7d0; display:flex; flex-wrap:wrap; gap:12px; font-size:0.8rem; color:#14532d;">
                  ${emailStr ? `<span><strong>E-mail:</strong> ${escaparHtml(emailStr)}</span>` : ""}
                  ${tipo === "pj" && snap.inscricao_estadual ? `<span><strong>IE:</strong> ${escaparHtml(snap.inscricao_estadual)}</span>` : ""}
                  ${tipo === "pj" && snap.contato_nome ? `<span><strong>Contato:</strong> ${escaparHtml(snap.contato_nome)}</span>` : ""}
                  ${endLinha ? `<span style="flex-basis:100%;"><strong>Endereço fiscal:</strong> ${escaparHtml(endLinha)}</span>` : ""}
                </div>
              ` : ""}
            </div>

            <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:10px 14px; margin-bottom:12px;">
              ${itensHtml ? `<ul style="list-style:none; margin:0; padding:0;">${itensHtml}</ul>` : `<div style="font-size:0.82rem; color:#64748b;">Sem itens listados.</div>`}
              ${q.notes ? `<div style="margin-top:8px; padding-top:8px; border-top:1px solid #e2e8f0; font-size:0.8rem; color:#475569;"><strong>Obs. do cliente:</strong> ${escaparHtml(q.notes)}</div>` : ""}
            </div>

            <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap:10px; align-items:end;">
              <div>
                <label style="display:block; font-size:0.74rem; font-weight:700; color:#334155; margin-bottom:4px;">Status do Orçamento</label>
                <select data-quote-status-input="${escaparHtml(q.id)}" style="width:100%; padding:9px 10px; border-radius:9px; border:1.5px solid #cbd5e1; font-size:0.82rem; font-weight:700;">
                  <option value="solicitado" ${q.status === "solicitado" ? "selected" : ""}>Solicitado</option>
                  <option value="em_analise" ${q.status === "em_analise" ? "selected" : ""}>Em análise</option>
                  <option value="respondido" ${q.status === "respondido" ? "selected" : ""}>Respondido</option>
                  <option value="aprovado" ${q.status === "aprovado" ? "selected" : ""}>Aprovado</option>
                  <option value="recusado" ${q.status === "recusado" ? "selected" : ""}>Recusado</option>
                  <option value="cancelado" ${q.status === "cancelado" ? "selected" : ""}>Cancelado</option>
                </select>
              </div>
              <div>
                <label style="display:block; font-size:0.74rem; font-weight:700; color:#334155; margin-bottom:4px;">Valor Total da Resposta (R$)</label>
                <input type="number" step="0.01" min="0" data-quote-valor-input="${escaparHtml(q.id)}" value="${escaparHtml(valorFmt)}" placeholder="Ex: 149.90" style="width:100%; padding:9px 10px; border-radius:9px; border:1.5px solid #cbd5e1; font-size:0.84rem;" />
              </div>
              <div style="grid-column: 1 / -1;">
                <label style="display:block; font-size:0.74rem; font-weight:700; color:#334155; margin-bottom:4px;">Observação / Retorno para o Cliente</label>
                <textarea data-quote-resp-input="${escaparHtml(q.id)}" rows="2" placeholder="Ex: Valor confirmado para retirada hoje ou prazo de envio..." style="width:100%; padding:9px 10px; border-radius:9px; border:1.5px solid #cbd5e1; font-size:0.83rem; font-family:inherit;">${escaparHtml(q.admin_response || "")}</textarea>
              </div>
            </div>
            <div style="margin-top:10px; display:flex; justify-content:flex-end;">
              <button type="button" class="btn-cms-save" data-quote-save-btn="${escaparHtml(q.id)}" style="padding:9px 16px; border-radius:9px; font-size:0.82rem; cursor:pointer;">
                Salvar Status &amp; Resposta
              </button>
            </div>
          </div>
        `;
      })
      .join("");

    listEl.querySelectorAll("[data-quote-copy-fiscal]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const texto = fiscalCopyMap[btn.dataset.quoteCopyFiscal] || "";
        if (!texto) return;
        try {
          await navigator.clipboard.writeText(texto);
          mostrarToast("Dados fiscais copiados!", "success");
        } catch (_) {
          mostrarToast("Não foi possível copiar automaticamente.", "warning");
        }
      });
    });

    listEl.querySelectorAll("[data-quote-save-btn]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.dataset.quoteSaveBtn;
        const statusEl = listEl.querySelector(`[data-quote-status-input="${id}"]`);
        const valorEl = listEl.querySelector(`[data-quote-valor-input="${id}"]`);
        const respEl = listEl.querySelector(`[data-quote-resp-input="${id}"]`);
        const origTxt = btn.textContent;
        btn.disabled = true;
        btn.textContent = "Salvando...";

        let statusEscolhido = statusEl ? statusEl.value : "em_analise";
        const valorVal = valorEl ? valorEl.value.trim() : "";
        const respVal = respEl ? respEl.value.trim() : "";
        if ((valorVal || respVal) && statusEscolhido === "solicitado") {
          statusEscolhido = "respondido";
        }

        const r = await window.SJ_SUPABASE.quotes.responderEquipe(id, {
          status: statusEscolhido,
          admin_total: valorVal,
          admin_response: respVal,
          limparAlterado: true
        });

        btn.disabled = false;
        btn.textContent = origTxt;
        if (r && r.sucesso) {
          mostrarToast("Orçamento atualizado!", "success");
          await renderizarOrcamentosPortalCms();
        } else {
          mostrarToast(`Erro ao salvar orçamento: ${escaparHtml(r?.mensagem || "verifique suas permissões")}`, "warning");
        }
      });
    });
  }

  // =====================================================================
  // PAINEL LGPD: ATENDIMENTO A DIREITOS DO TITULAR & SLA DE 15 DIAS
  // =====================================================================
  function obterRotuloTipoLgpdCms(tipo) {
    const mapa = {
      acesso_dados: "Ver meus dados",
      correcao_dados: "Corrigir meus dados",
      eliminacao_dados: "Excluir meus dados",
      portabilidade_dados: "Levar meus dados (Portabilidade)",
      revogacao_consentimento: "Parar comunicações (Revogar)",
      informacao_compartilhamento: "Compartilhamento com terceiros",
      outro: "Outro assunto"
    };
    return mapa[tipo] || String(tipo || "Solicitação LGPD");
  }

  function mascararDocumentoLgpd(doc) {
    const digits = String(doc || "").replace(/\D/g, "");
    if (!digits) return "";
    if (digits.length === 11) {
      return `***.${digits.slice(3, 6)}.${digits.slice(6, 9)}-**`;
    }
    if (digits.length === 14) {
      return `**.${digits.slice(2, 5)}.${digits.slice(5, 8)}/****-**`;
    }
    return digits.length > 4 ? `***${digits.slice(-4)}` : "***";
  }

  function formatarDocumentoLgpdLimpo(doc) {
    const d = String(doc || "").replace(/\D/g, "");
    if (d.length === 11) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
    if (d.length === 14) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
    return String(doc || "");
  }

  function obterTelefoneTitularParaLgpd(email) {
    const em = String(email || "").trim().toLowerCase();
    if (!em) return "";
    const prof = (cmsState.profilesCache || []).find((p) => String(p.email || "").toLowerCase() === em);
    const cliLocal = window.SJ_DB?.clientes?.listar ? (window.SJ_DB.clientes.listar() || []).find((c) => String(c.email || "").toLowerCase() === em) : null;
    const raw = prof?.telefone || prof?.whatsapp || cliLocal?.cep_telefone || cliLocal?.telefone || "";
    const digits = String(raw).replace(/\D/g, "");
    return digits.length >= 10 ? digits : "";
  }

  function atualizarBadgesLgpdAdmin(lista) {
    const itens = Array.isArray(lista) ? lista : (cmsState.lgpdCache || []);
    const pendentes = itens.filter((s) => s.status === "recebida" || s.status === "em_analise").length;
    const kpiEl = document.getElementById("inicio-kpi-lgpd");
    if (kpiEl) kpiEl.textContent = String(pendentes);
    ["cms-lgpd-pending-badge", "cms-mais-lgpd-badge"].forEach((id) => {
      const badge = document.getElementById(id);
      if (!badge) return;
      badge.textContent = String(pendentes);
      badge.style.display = pendentes > 0 ? "inline-flex" : "none";
    });
  }

  function abrirGavetaLgpdCms(s) {
    const drawer = document.getElementById("cms-lgpd-drawer");
    const titleEl = document.getElementById("cms-lgpd-drawer-title");
    const subEl = document.getElementById("cms-lgpd-drawer-sub");
    const bodyEl = document.getElementById("cms-lgpd-drawer-body");
    if (!drawer || !bodyEl || !s) return;

    const nomeTitular = s.titular_nome || s.nome || "Titular";
    const emailTitular = s.titular_email || s.email || "";
    const tipoSolic = s.tipo_solicitacao || s.tipo || "outro";
    const detalhesTexto = s.detalhes_solicitacao ?? s.detalhes ?? "";
    const docBruto = s.cpf_cnpj || s.titular_cpf || "";
    const prazoRef = s.prazo_limite || s.prazo_resposta || s.criado_em;
    const criadoEm = s.created_at || s.criado_em;
    const dataAbertura = criadoEm ? new Date(criadoEm).toLocaleDateString("pt-BR") : "—";
    const dataPrazo = prazoRef ? new Date(prazoRef).toLocaleDateString("pt-BR") : "—";
    const diasRestantes = prazoRef ? Math.ceil((new Date(prazoRef).getTime() - Date.now()) / (1000 * 60 * 60 * 24)) : 15;
    const respostaAtual = s.resposta_texto ?? s.resposta ?? "";
    const motivoAtual = s.motivo_negativa || "";
    const statusAtual = s.status || "recebida";
    const finalizado = statusAtual === "concluida" || statusAtual === "negada_parcialmente";
    const foneDigits = obterTelefoneTitularParaLgpd(emailTitular);

    if (titleEl) titleEl.textContent = `Protocolo ${s.protocolo || ""}`;
    if (subEl) subEl.textContent = `${obterRotuloTipoLgpdCms(tipoSolic)} · Aberta em ${dataAbertura}`;

    let slaClass = "is-green";
    let slaLabel = `${diasRestantes} dias restantes`;
    if (statusAtual === "concluida") {
      slaClass = "is-green";
      slaLabel = "Concluída";
    } else if (statusAtual === "negada_parcialmente") {
      slaClass = "is-orange";
      slaLabel = "Negada parcialmente";
    } else if (diasRestantes < 0) {
      slaClass = "is-red";
      slaLabel = `Atrasada (${Math.abs(diasRestantes)}d)`;
    } else if (diasRestantes <= 5) {
      slaClass = "is-yellow";
      slaLabel = `${diasRestantes}d restantes`;
    }

    bodyEl.innerHTML = `
      <div class="cms-drawer-section">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:12px;">
          <span class="cms-status-pill ${slaClass}">${escaparHtml(slaLabel)}</span>
          <span style="font-size:0.78rem; color:#64748b;">Prazo legal (15 dias): <strong>${escaparHtml(dataPrazo)}</strong></span>
        </div>

        <div class="cms-drawer-meta-grid">
          <div><small>Titular</small><strong>${escaparHtml(nomeTitular)}</strong></div>
          <div><small>Origem da conta</small><strong>${s.user_id ? "Cliente logado" : "Sem login / Visitante"}</strong></div>
          <div>
            <small>E-mail</small>
            <a href="mailto:${escaparHtml(emailTitular)}" style="font-weight:700; color:#ea580c; word-break:break-all;">${escaparHtml(emailTitular)}</a>
          </div>
          ${foneDigits ? `
            <div>
              <small>WhatsApp cadastrado</small>
              <a href="https://wa.me/${foneDigits.startsWith("55") ? foneDigits : "55" + foneDigits}" target="_blank" rel="noopener noreferrer" style="font-weight:700; color:#15803d;">Abrir conversa no WhatsApp ↗</a>
            </div>
          ` : ""}
        </div>

        ${docBruto ? `
          <div style="margin-top:12px; padding:10px 12px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap;">
            <div>
              <small style="display:block; font-size:0.72rem; color:#64748b;">CPF / CNPJ informado</small>
              <strong id="drawer-lgpd-doc-value" style="font-family:monospace; font-size:0.9rem; color:#0f172a;">${escaparHtml(mascararDocumentoLgpd(docBruto))}</strong>
            </div>
            <button type="button" id="btn-drawer-lgpd-revelar-doc" class="btn-cms-secondary" style="padding:6px 12px; font-size:0.78rem;">Revelar</button>
          </div>
        ` : ""}
      </div>

      ${detalhesTexto ? `
        <div class="cms-drawer-section">
          <h4>Detalhes enviados pelo titular</h4>
          <div style="font-size:0.86rem; color:#334155; background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:10px 12px; white-space:pre-wrap; line-height:1.5;">${escaparHtml(detalhesTexto)}</div>
        </div>
      ` : ""}

      ${tipoSolic === "eliminacao_dados" ? `
        <div style="background:#fffbeb; border:1px solid #fde68a; border-radius:12px; padding:12px 14px; font-size:0.82rem; color:#92400e; line-height:1.5; margin-bottom:14px;">
          <strong>Revisão manual obrigatória:</strong> Pedidos de exclusão nunca apagam cadastros automaticamente. Verifique se existem pedidos/notas fiscais vinculados (retenção legal de até 5 anos) antes de responder ou anonimizar manualmente.
        </div>
      ` : ""}

      <div class="cms-drawer-section">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
          <h4 style="margin:0;">Atendimento e Resposta</h4>
          <button type="button" id="btn-drawer-lgpd-export" class="btn-cms-secondary" style="padding:6px 12px; font-size:0.78rem;">Baixar Portabilidade (.json)</button>
        </div>

        <div class="cms-field" style="margin-bottom:10px;">
          <label for="drawer-lgpd-status">Status da solicitação</label>
          <select id="drawer-lgpd-status" class="cms-select-clean" style="width:100%;">
            <option value="recebida" ${statusAtual === "recebida" ? "selected" : ""}>Recebida</option>
            <option value="em_analise" ${statusAtual === "em_analise" ? "selected" : ""}>Em análise</option>
            <option value="concluida" ${statusAtual === "concluida" ? "selected" : ""}>Concluída</option>
            <option value="negada_parcialmente" ${statusAtual === "negada_parcialmente" ? "selected" : ""}>Negada parcialmente</option>
          </select>
        </div>

        <div class="cms-field" id="drawer-lgpd-motivo-wrap" style="margin-bottom:10px; display:${statusAtual === "negada_parcialmente" ? "block" : "none"};">
          <label for="drawer-lgpd-motivo">Justificativa legal (obrigatório quando negada parcialmente)</label>
          <textarea id="drawer-lgpd-motivo" rows="2" placeholder="Ex: Retenção de dados fiscais por 5 anos conforme obrigação legal tributária." style="width:100%; border:1px solid #cbd5e1; border-radius:10px; padding:9px 12px; font-size:0.86rem;">${escaparHtml(motivoAtual)}</textarea>
        </div>

        <div class="cms-field" style="margin-bottom:12px;">
          <label for="drawer-lgpd-resposta">Resposta oficial ao titular *</label>
          <textarea id="drawer-lgpd-resposta" rows="4" placeholder="Escreva de forma clara o que foi atendido ou orientado..." style="width:100%; border:1px solid #cbd5e1; border-radius:10px; padding:9px 12px; font-size:0.86rem;">${escaparHtml(respostaAtual)}</textarea>
        </div>

        ${s.respondido_por || s.responsavel_email ? `
          <div style="font-size:0.76rem; color:#64748b; margin-bottom:12px;">
            Última atualização por: <strong>${escaparHtml(s.respondido_por || s.responsavel_email)}</strong>
          </div>
        ` : ""}

        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button type="button" id="btn-drawer-lgpd-salvar" class="btn-cms-secondary">Salvar status</button>
          <button type="button" id="btn-drawer-lgpd-concluir" class="btn-cms-save">${finalizado ? "Atualizar conclusão" : "Marcar como concluída"}</button>
        </div>
      </div>
    `;

    const statusSel = document.getElementById("drawer-lgpd-status");
    const motivoWrap = document.getElementById("drawer-lgpd-motivo-wrap");
    statusSel?.addEventListener("change", () => {
      if (motivoWrap) motivoWrap.style.display = statusSel.value === "negada_parcialmente" ? "block" : "none";
    });

    const btnRev = document.getElementById("btn-drawer-lgpd-revelar-doc");
    const docValEl = document.getElementById("drawer-lgpd-doc-value");
    let revelado = false;
    btnRev?.addEventListener("click", async () => {
      if (!docValEl) return;
      revelado = !revelado;
      if (revelado) {
        docValEl.textContent = formatarDocumentoLgpdLimpo(docBruto);
        btnRev.textContent = "Ocultar";
        try {
          const client = window.SJ_SUPABASE?.getClient?.();
          if (client) {
            await client.rpc("registrar_visualizacao_lgpd", {
              p_solicitacao_id: String(s.id)
            });
          }
        } catch (_) { }
      } else {
        docValEl.textContent = mascararDocumentoLgpd(docBruto);
        btnRev.textContent = "Revelar";
      }
    });

    document.getElementById("btn-drawer-lgpd-export")?.addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      btn.textContent = "Gerando JSON...";
      try {
        const dados = await window.SJ_SUPABASE.direitosTitular.exportarDadosTitular(emailTitular);
        const blob = new Blob([JSON.stringify(dados, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `portabilidade_lgpd_${s.protocolo || s.id}.json`;
        a.click();
        URL.revokeObjectURL(url);
        mostrarToast(`Portabilidade do protocolo ${s.protocolo} baixada.`, "success");
      } catch (err) {
        mostrarToast("Erro ao gerar portabilidade: " + (err?.message || "falha inesperada"), "error");
      } finally {
        btn.disabled = false;
        btn.textContent = "Baixar Portabilidade (.json)";
      }
    });

    const salvarGaveta = async (forcarConcluida = false) => {
      const novoStatus = forcarConcluida ? "concluida" : (statusSel?.value || "em_analise");
      const textoResp = String(document.getElementById("drawer-lgpd-resposta")?.value || "").trim();
      const textoMotivo = String(document.getElementById("drawer-lgpd-motivo")?.value || "").trim();

      if ((forcarConcluida || novoStatus === "concluida" || novoStatus === "negada_parcialmente") && !textoResp) {
        mostrarToast("Escreva a resposta oficial antes de concluir ou negar.", "warning");
        document.getElementById("drawer-lgpd-resposta")?.focus();
        return;
      }
      if (novoStatus === "negada_parcialmente" && !textoMotivo) {
        mostrarToast("Informe a justificativa legal para negativa parcial.", "warning");
        document.getElementById("drawer-lgpd-motivo")?.focus();
        return;
      }

      const btnSalvar = document.getElementById("btn-drawer-lgpd-salvar");
      const btnConcluir = document.getElementById("btn-drawer-lgpd-concluir");
      if (btnSalvar) btnSalvar.disabled = true;
      if (btnConcluir) btnConcluir.disabled = true;

      try {
        const res = await window.SJ_SUPABASE.direitosTitular.atualizarSolicitacao(s.id, {
          status: novoStatus,
          resposta_texto: textoResp || null,
          motivo_negativa: novoStatus === "negada_parcialmente" ? textoMotivo : null
        });
        if (!res?.sucesso) {
          mostrarToast(res?.mensagem || "Não foi possível salvar a alteração.", "error");
          return;
        }
        mostrarToast("Solicitação LGPD atualizada.", "success");
        drawer.close();
        await renderizarPainelLgpdCms(false);
        if (cmsState.abaAtiva === "inicio") renderizarPainelInicioCms();
      } finally {
        if (btnSalvar) btnSalvar.disabled = false;
        if (btnConcluir) btnConcluir.disabled = false;
      }
    };

    document.getElementById("btn-drawer-lgpd-salvar")?.addEventListener("click", () => salvarGaveta(false));
    document.getElementById("btn-drawer-lgpd-concluir")?.addEventListener("click", () => salvarGaveta(true));

    if (typeof drawer.showModal === "function") drawer.showModal();
  }

  async function renderizarPainelLgpdCms(apenasFiltro = false) {
    const listEl = document.getElementById("cms-lgpd-requests-list");

    let solicitacoes = cmsState.lgpdCache || [];
    if ((!apenasFiltro || solicitacoes.length === 0) && window.SJ_SUPABASE?.direitosTitular?.listarSolicitacoes) {
      if (listEl && !apenasFiltro) {
        listEl.innerHTML = '<div style="text-align:center; padding:22px; color:#64748B;">Carregando solicitações LGPD...</div>';
      }
      try {
        solicitacoes = await window.SJ_SUPABASE.direitosTitular.listarSolicitacoes();
        cmsState.lgpdCache = Array.isArray(solicitacoes) ? solicitacoes : [];
      } catch (e) {
        console.warn("[LGPD] Erro ao carregar solicitações:", e);
      }
    }

    atualizarBadgesLgpdAdmin(cmsState.lgpdCache);
    if (!listEl) return;

    const termo = String(document.getElementById("cms-lgpd-search-input")?.value || "").trim().toLowerCase();
    const filtroStatus = document.getElementById("cms-lgpd-status-filter")?.value || "todos";

    const filtradas = (cmsState.lgpdCache || []).filter((s) => {
      if (filtroStatus === "pendentes" && s.status !== "recebida" && s.status !== "em_analise") return false;
      if (filtroStatus !== "todos" && filtroStatus !== "pendentes" && s.status !== filtroStatus) return false;
      if (!termo) return true;
      const hay = `${s.protocolo || ""} ${s.titular_nome || s.nome || ""} ${s.titular_email || s.email || ""}`.toLowerCase();
      return hay.includes(termo);
    });

    if (filtradas.length === 0) {
      listEl.innerHTML = `
        <div style="text-align:center; padding:32px 16px; color:#64748B;">
          <strong style="color:#0F172A; display:block; margin-bottom:4px;">Nenhuma solicitação encontrada</strong>
          <span style="font-size:0.84rem;">Novos pedidos de direitos dos titulares aparecem aqui em tempo real com contagem do prazo de 15 dias.</span>
        </div>
      `;
      return;
    }

    const agora = Date.now();
    const statusMap = {
      recebida: { label: "Recebida", cls: "is-orange" },
      em_analise: { label: "Em análise", cls: "is-yellow" },
      concluida: { label: "Concluída", cls: "is-green" },
      negada_parcialmente: { label: "Negada parcialmente", cls: "is-neutral" }
    };

    listEl.innerHTML = filtradas.map((s) => {
      const criado = s.created_at || s.criado_em;
      const dataAbertura = criado ? new Date(criado).toLocaleDateString("pt-BR") : "—";
      const prazoLimite = new Date(s.prazo_limite || s.prazo_resposta || criado || agora);
      const diasRestantes = Math.ceil((prazoLimite.getTime() - agora) / (1000 * 60 * 60 * 24));
      const nomeTitular = s.titular_nome || s.nome || "Titular";
      const emailTitular = s.titular_email || s.email || "";
      const tipoTxt = obterRotuloTipoLgpdCms(s.tipo_solicitacao || s.tipo);
      const stInfo = statusMap[s.status] || { label: s.status || "Recebida", cls: "is-neutral" };

      let slaBadge = "";
      if (s.status === "concluida" || s.status === "negada_parcialmente") {
        slaBadge = '<span class="cms-status-pill is-neutral">Finalizada</span>';
      } else if (diasRestantes < 0) {
        slaBadge = `<span class="cms-status-pill is-red">Atrasada ${Math.abs(diasRestantes)}d</span>`;
      } else if (diasRestantes <= 5) {
        slaBadge = `<span class="cms-status-pill is-yellow">${diasRestantes}d restantes</span>`;
      } else {
        slaBadge = `<span class="cms-status-pill is-green">${diasRestantes}d restantes</span>`;
      }

      return `
        <button type="button" class="cms-lgpd-row-btn" data-lgpd-row-id="${escaparHtml(s.id)}">
          <div style="font-weight:800; color:#0f172a; font-family:monospace; font-size:0.84rem;">${escaparHtml(s.protocolo)}</div>
          <div style="min-width:0;">
            <div style="font-weight:700; color:#0f172a; font-size:0.88rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escaparHtml(nomeTitular)}</div>
            <div style="font-size:0.76rem; color:#64748b; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escaparHtml(emailTitular)}</div>
          </div>
          <div style="font-size:0.83rem; font-weight:600; color:#334155;">${escaparHtml(tipoTxt)}</div>
          <div style="font-size:0.8rem; color:#64748b;">${escaparHtml(dataAbertura)}</div>
          <div>${slaBadge}</div>
          <div><span class="cms-status-pill ${stInfo.cls}">${escaparHtml(stInfo.label)}</span></div>
        </button>
      `;
    }).join("");

    listEl.querySelectorAll("[data-lgpd-row-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sId = btn.dataset.lgpdRowId;
        const solic = (cmsState.lgpdCache || []).find((item) => String(item.id) === String(sId));
        if (solic) abrirGavetaLgpdCms(solic);
      });
    });
  }

  document.getElementById("btn-cms-refresh-lgpd")?.addEventListener("click", () => renderizarPainelLgpdCms(false));

  // =====================================================================
  // PAINEL: ADMINISTRADORES & SENHA (aprovação / bloqueio / troca de senha)
  // =====================================================================
  function escaparHtmlEquipe(txt) {
    return String(txt == null ? "" : txt)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function atualizarBadgesSolicitacoesPendentes(listaOpcional = null) {
    let lista = listaOpcional;
    if (!lista && window.SJ_DB && window.SJ_DB.auth) {
      lista = window.SJ_DB.auth.listarUsuarios() || [];
    }
    const qtd = (lista || []).filter((u) => u.status === "pendente").length;
    ["cms-pending-badge", "topbar-pending-badge", "crm-top-pending-pill"].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = String(qtd);
      el.style.display = qtd > 0 ? "inline-block" : "none";
    });
    const sidebarEmail = document.getElementById("crm-sidebar-admin-email");
    if (sidebarEmail) {
      const u = state.usuarioGoogle || (window.SJ_DB && window.SJ_DB.auth ? window.SJ_DB.auth.getUsuarioAtual() : null);
      if (u && u.email) sidebarEmail.textContent = u.email;
    }
    return qtd;
  }

  function usuarioLogadoEhMaster() {
    const u = state.usuarioGoogle || (window.SJ_DB && window.SJ_DB.auth ? window.SJ_DB.auth.getUsuarioAtual() : null);
    if (!u) return false;
    const email = String(u.email || "").toLowerCase();
    return Boolean(
      u.isMaster ||
      email === "jt.designer21@gmail.com" ||
      email === "jt.design21@gmail.com" ||
      email === "jt.design21@gmail.com.br"
    );
  }

  async function renderizarPainelEquipeCms(pularSyncNuvem = false) {
    const pendentesEl = document.getElementById("cms-pending-requests-list");
    const todosEl = document.getElementById("cms-all-admins-list");
    const clientesEl = document.getElementById("cms-customers-list");
    const bloqueadosEl = document.getElementById("cms-blocked-admins-list");

    // Se o usuário logado for funcionário (staff), não consulta a aba exclusiva de admin
    if (state.usuarioGoogle?.role && state.usuarioGoogle.role !== "admin") {
      return;
    }

    const btnStyle = (bg, fg = "#fff") =>
      `style="background:${bg}; color:${fg}; border:none; border-radius:8px; padding:7px 12px; font-size:0.78rem; font-weight:700; cursor:pointer; display:inline-flex; align-items:center; gap:5px; transition:opacity 0.15s;"`;

    // Carrega da tabela oficial public.profiles (Supabase Auth + RLS — somente Admin vê todos)
    if (window.SJ_SUPABASE && window.SJ_SUPABASE.profiles) {
      if (!pularSyncNuvem && pendentesEl) {
        pendentesEl.innerHTML = `<div style="padding:14px; color:#64748b; font-size:0.84rem;">⏳ Carregando contas e pedidos do Supabase...</div>`;
      }

      const sessao = await window.SJ_SUPABASE.auth.obterSessao();
      const currentUid = sessao?.user?.id || null;
      const currentEmail = sessao?.user?.email || (state.usuarioGoogle && state.usuarioGoogle.email) || "";

      const headerEmailEl = document.getElementById("cms-equipe-logged-email");
      if (headerEmailEl && currentEmail) headerEmailEl.textContent = currentEmail;
      const pwdEmailEl = document.getElementById("cms-admin-pwd-email");
      if (pwdEmailEl && currentEmail) pwdEmailEl.textContent = currentEmail;

      const resPerfis = await window.SJ_SUPABASE.profiles.listarTodos();

      if (resPerfis && resPerfis.sucesso) {
        const perfis = resPerfis.dados || [];
        cmsState.profilesCache = perfis;
        const pendentes = perfis.filter((p) => p.status === "pending");
        const equipeAprovada = perfis.filter((p) => p.status === "approved" && (p.role === "admin" || p.role === "staff"));
        const clientesAprovados = perfis.filter((p) => p.status === "approved" && (p.role === "customer" || p.role === "user"));
        const bloqueados = perfis.filter((p) => p.status === "blocked");

        // Atualiza contadores de pendentes no menu e topbar
        ["cms-pending-badge", "topbar-pending-badge", "crm-top-pending-pill"].forEach((id) => {
          const el = document.getElementById(id);
          if (!el) return;
          el.textContent = String(pendentes.length);
          el.style.display = pendentes.length > 0 ? "inline-block" : "none";
        });

        const roleBadge = (role) => {
          if (role === "admin") {
            return `<span style="background:#FFF7ED; color:#C2410C; border:1px solid #FED7AA; font-size:0.72rem; font-weight:800; padding:2px 9px; border-radius:999px;">👑 Administrador</span>`;
          }
          if (role === "staff") {
            return `<span style="background:#EFF6FF; color:#1D4ED8; border:1px solid #BFDBFE; font-size:0.72rem; font-weight:800; padding:2px 9px; border-radius:999px;">🛠️ Funcionário (Staff)</span>`;
          }
          return `<span style="background:#F1F5F9; color:#334155; border:1px solid #CBD5E1; font-size:0.72rem; font-weight:700; padding:2px 9px; border-radius:999px;">👤 Cliente</span>`;
        };

        // 1) SOLICITAÇÕES PENDENTES DE FUNCIONÁRIOS
        if (pendentesEl) {
          if (pendentes.length === 0) {
            pendentesEl.innerHTML = `
              <div style="padding:14px 16px; background:#F8FAFC; border:1px dashed #CBD5E1; border-radius:10px; color:#475569; font-size:0.84rem;">
                ✅ Nenhuma solicitação pendente. Quando um funcionário pedir acesso em <code>/admin</code>, ele aparecerá aqui para sua aprovação.
              </div>`;
          } else {
            pendentesEl.innerHTML = pendentes
              .map((p) => `
                <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px; padding:14px 16px; border:1.5px solid #F59E0B; background:#FFFBEB; border-radius:12px; margin-bottom:10px;">
                  <div style="min-width:240px; flex:1;">
                    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:4px;">
                      <span style="background:#F59E0B; color:#fff; font-size:0.68rem; font-weight:800; padding:2px 8px; border-radius:999px;">PENDENTE</span>
                      ${roleBadge(p.role)}
                      <strong style="font-size:0.95rem; color:#0F172A;">${escaparHtmlEquipe(p.nome || "Novo Solicitante")}</strong>
                    </div>
                    <div style="font-size:0.88rem; color:#1E293B; margin-bottom:3px;">
                      📧 <strong style="color:#EA580C;">${escaparHtmlEquipe(p.email)}</strong>
                      ${p.cargo ? ` • <span style="color:#475569; font-size:0.8rem;">${escaparHtmlEquipe(p.cargo)}</span>` : ""}
                    </div>
                    <div style="font-size:0.76rem; color:#64748B;">
                      Solicitado em: ${p.created_at ? new Date(p.created_at).toLocaleString("pt-BR") : "Recente"}
                    </div>
                  </div>
                  <div style="display:flex; gap:8px; flex-wrap:wrap;">
                    <button type="button" data-profile-action="approve-staff" data-profile-id="${escaparHtmlEquipe(p.id)}" data-profile-email="${escaparHtmlEquipe(p.email)}" ${btnStyle("#16A34A")}>
                      🛠️ Aprovar Funcionário
                    </button>
                    <button type="button" data-profile-action="approve-admin" data-profile-id="${escaparHtmlEquipe(p.id)}" data-profile-email="${escaparHtmlEquipe(p.email)}" ${btnStyle("#EA580C")}>
                      👑 Aprovar como Admin
                    </button>
                    <button type="button" data-profile-action="block" data-profile-id="${escaparHtmlEquipe(p.id)}" data-profile-email="${escaparHtmlEquipe(p.email)}" ${btnStyle("#DC2626")}>
                      🚫 Bloquear
                    </button>
                    <button type="button" data-profile-action="delete" data-profile-id="${escaparHtmlEquipe(p.id)}" data-profile-email="${escaparHtmlEquipe(p.email)}" ${btnStyle("#64748B")}>
                      🗑️ Excluir
                    </button>
                  </div>
                </div>`)
              .join("");
          }
        }

        // 2) EQUIPE ATIVA (ADMIN & FUNCIONÁRIOS APROVADOS)
        if (todosEl) {
          if (equipeAprovada.length === 0) {
            todosEl.innerHTML = `<div style="padding:14px; color:#64748B; font-size:0.84rem;">Nenhum membro da equipe encontrado.</div>`;
          } else {
            todosEl.innerHTML = equipeAprovada
              .map((p) => {
                const ehProprio = currentUid && p.id === currentUid;
                const acoes = ehProprio
                  ? `<span style="font-size:0.76rem; background:#ECFDF5; color:#166534; border:1px solid #BBF7D0; padding:6px 12px; border-radius:8px; font-weight:700;">🛡️ Sua Conta (Protegida)</span>`
                  : `
                    ${p.role === "admin"
                    ? `<button type="button" data-profile-action="role-staff" data-profile-id="${escaparHtmlEquipe(p.id)}" data-profile-email="${escaparHtmlEquipe(p.email)}" ${btnStyle("#0284C7")}>🛠️ Tornar Funcionário</button>`
                    : `<button type="button" data-profile-action="role-admin" data-profile-id="${escaparHtmlEquipe(p.id)}" data-profile-email="${escaparHtmlEquipe(p.email)}" ${btnStyle("#EA580C")}>👑 Promover a Admin</button>`
                  }
                    <button type="button" data-profile-action="role-customer" data-profile-id="${escaparHtmlEquipe(p.id)}" data-profile-email="${escaparHtmlEquipe(p.email)}" ${btnStyle("#475569")}>👤 Mudar para Cliente</button>
                    <button type="button" data-profile-action="block" data-profile-id="${escaparHtmlEquipe(p.id)}" data-profile-email="${escaparHtmlEquipe(p.email)}" ${btnStyle("#DC2626")}>🚫 Bloquear</button>
                    <button type="button" data-profile-action="delete" data-profile-id="${escaparHtmlEquipe(p.id)}" data-profile-email="${escaparHtmlEquipe(p.email)}" ${btnStyle("#64748B")}>🗑️ Excluir</button>
                  `;
                return `
                  <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px; padding:13px 16px; border:1px solid #E2E8F0; background:${ehProprio ? "#F8FAFC" : "#FFFFFF"}; border-radius:12px; margin-bottom:10px;">
                    <div style="min-width:240px; flex:1;">
                      <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                        <strong style="font-size:0.93rem; color:#0F172A;">${escaparHtmlEquipe(p.nome || p.email)}</strong>
                        ${roleBadge(p.role)}
                        <span style="background:#DCFCE7; color:#166534; font-size:0.7rem; font-weight:800; padding:2px 8px; border-radius:999px;">✅ Aprovado</span>
                      </div>
                      <div style="font-size:0.84rem; color:#334155; margin-top:4px;">
                        📧 <strong>${escaparHtmlEquipe(p.email)}</strong>
                        ${p.cargo ? ` • <span style="color:#475569;">${escaparHtmlEquipe(p.cargo)}</span>` : ""}
                        ${p.approved_at ? ` • <span style="color:#64748B; font-size:0.76rem;">Aprovado em ${new Date(p.approved_at).toLocaleDateString("pt-BR")}</span>` : ""}
                      </div>
                    </div>
                    <div style="display:flex; gap:7px; flex-wrap:wrap;">${acoes}</div>
                  </div>`;
              })
              .join("");
          }
        }

        // 3) CLIENTES CADASTRADOS (/conta)
        if (clientesEl) {
          if (clientesAprovados.length === 0) {
            clientesEl.innerHTML = `<div style="padding:12px 14px; background:#F8FAFC; border:1px dashed #CBD5E1; border-radius:10px; color:#64748B; font-size:0.82rem;">Nenhum cliente cadastrado ainda em <code>/conta</code>.</div>`;
          } else {
            clientesEl.innerHTML = clientesAprovados
              .map((p) => `
                <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px; padding:12px 16px; border:1px solid #E2E8F0; background:#FFFFFF; border-radius:12px; margin-bottom:10px;">
                  <div style="min-width:240px; flex:1;">
                    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                      <strong style="font-size:0.92rem; color:#0F172A;">${escaparHtmlEquipe(p.nome || p.email)}</strong>
                      ${roleBadge("customer")}
                    </div>
                    <div style="font-size:0.83rem; color:#334155; margin-top:4px;">
                      📧 <strong>${escaparHtmlEquipe(p.email)}</strong>
                      ${p.telefone ? ` • 📱 ${escaparHtmlEquipe(p.telefone)}` : ""}
                      ${p.created_at ? ` • <span style="color:#64748B; font-size:0.76rem;">Desde ${new Date(p.created_at).toLocaleDateString("pt-BR")}</span>` : ""}
                    </div>
                  </div>
                  <div style="display:flex; gap:7px; flex-wrap:wrap;">
                    <button type="button" data-profile-action="approve-staff" data-profile-id="${escaparHtmlEquipe(p.id)}" data-profile-email="${escaparHtmlEquipe(p.email)}" ${btnStyle("#0284C7")}>🛠️ Tornar Funcionário</button>
                    <button type="button" data-profile-action="block" data-profile-id="${escaparHtmlEquipe(p.id)}" data-profile-email="${escaparHtmlEquipe(p.email)}" ${btnStyle("#DC2626")}>🚫 Bloquear</button>
                    <button type="button" data-profile-action="delete" data-profile-id="${escaparHtmlEquipe(p.id)}" data-profile-email="${escaparHtmlEquipe(p.email)}" ${btnStyle("#64748B")}>🗑️ Excluir</button>
                  </div>
                </div>`)
              .join("");
          }
        }

        // 4) CONTAS BLOQUEADAS
        if (bloqueadosEl) {
          if (bloqueados.length === 0) {
            bloqueadosEl.innerHTML = `<div style="padding:12px 14px; background:#F8FAFC; border:1px dashed #CBD5E1; border-radius:10px; color:#64748B; font-size:0.82rem;">Nenhuma conta bloqueada.</div>`;
          } else {
            bloqueadosEl.innerHTML = bloqueados
              .map((p) => `
                <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px; padding:12px 16px; border:1px solid #FECACA; background:#FEF2F2; border-radius:12px; margin-bottom:10px;">
                  <div style="min-width:240px; flex:1;">
                    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                      <strong style="font-size:0.92rem; color:#991B1B;">${escaparHtmlEquipe(p.nome || p.email)}</strong>
                      ${roleBadge(p.role)}
                      <span style="background:#FEE2E2; color:#991B1B; font-size:0.7rem; font-weight:800; padding:2px 8px; border-radius:999px;">🚫 Bloqueado</span>
                    </div>
                    <div style="font-size:0.84rem; color:#7F1D1D; margin-top:3px;">📧 <strong>${escaparHtmlEquipe(p.email)}</strong></div>
                  </div>
                  <div style="display:flex; gap:7px; flex-wrap:wrap;">
                    <button type="button" data-profile-action="approve-customer" data-profile-id="${escaparHtmlEquipe(p.id)}" data-profile-email="${escaparHtmlEquipe(p.email)}" ${btnStyle("#475569")}>👤 Reativar (Cliente)</button>
                    <button type="button" data-profile-action="approve-staff" data-profile-id="${escaparHtmlEquipe(p.id)}" data-profile-email="${escaparHtmlEquipe(p.email)}" ${btnStyle("#16A34A")}>🛠️ Reativar (Funcionário)</button>
                    <button type="button" data-profile-action="approve-admin" data-profile-id="${escaparHtmlEquipe(p.id)}" data-profile-email="${escaparHtmlEquipe(p.email)}" ${btnStyle("#EA580C")}>👑 Reativar (Admin)</button>
                    <button type="button" data-profile-action="delete" data-profile-id="${escaparHtmlEquipe(p.id)}" data-profile-email="${escaparHtmlEquipe(p.email)}" ${btnStyle("#64748B")}>🗑️ Excluir</button>
                  </div>
                </div>`)
              .join("");
          }
        }

        // Eventos dos botões de ação com estado de carregamento + toast claro
        document.querySelectorAll("#cms-pane-equipe [data-profile-action]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            const action = btn.dataset.profileAction;
            const id = btn.dataset.profileId;
            const email = btn.dataset.profileEmail;
            const textoOriginal = btn.innerHTML;

            if (action === "delete" && !confirm(`Tem certeza que deseja excluir permanentemente o acesso de ${email}?`)) {
              return;
            }
            if (action === "block" && !confirm(`Deseja bloquear/revogar o acesso de ${email}?`)) {
              return;
            }

            btn.disabled = true;
            btn.textContent = "⏳ Salvando...";

            let r;
            try {
              if (action === "approve-admin") {
                r = await window.SJ_SUPABASE.profiles.aprovarComRole(id, "admin");
              } else if (action === "approve-staff") {
                r = await window.SJ_SUPABASE.profiles.aprovarComRole(id, "staff");
              } else if (action === "approve-customer") {
                r = await window.SJ_SUPABASE.profiles.aprovarComRole(id, "customer");
              } else if (action === "role-admin") {
                r = await window.SJ_SUPABASE.profiles.atualizarRole(id, "admin");
              } else if (action === "role-staff") {
                r = await window.SJ_SUPABASE.profiles.atualizarRole(id, "staff");
              } else if (action === "role-customer") {
                r = await window.SJ_SUPABASE.profiles.atualizarRole(id, "customer");
              } else if (action === "block") {
                r = await window.SJ_SUPABASE.profiles.atualizarStatus(id, "blocked");
              } else if (action === "delete") {
                r = await window.SJ_SUPABASE.profiles.excluir(id);
              }

              if (r && r.sucesso) {
                mostrarToast(`✅ Acesso de <strong>${escaparHtml(email)}</strong> atualizado no Supabase!`, "success");
              } else {
                mostrarToast(`❌ Erro: ${escaparHtml((r && r.mensagem) || "Não foi possível atualizar o perfil.")}`, "warning");
                btn.disabled = false;
                btn.innerHTML = textoOriginal;
                return;
              }
            } catch (err) {
              mostrarToast(`❌ Erro ao atualizar: ${escaparHtml(err.message || err)}`, "warning");
            }
            await renderizarPainelEquipeCms(true);
          });
        });

        return;
      }

      if (resPerfis && resPerfis.tabelaAusente && pendentesEl) {
        pendentesEl.innerHTML = `
          <div style="padding:16px; background:#FFFBEB; border:1.5px solid #FDE68A; border-radius:12px; color:#92400E; font-size:0.84rem; line-height:1.55;">
            ⚠️ <strong>Tabela <code>public.profiles</code> ainda não foi criada no Supabase.</strong><br/>
            Rode os arquivos SQL em <code>supabase/migrations/</code> no SQL Editor do Supabase.
          </div>`;
        if (todosEl) todosEl.innerHTML = "";
        if (clientesEl) clientesEl.innerHTML = "";
        if (bloqueadosEl) bloqueadosEl.innerHTML = "";
        return;
      }
    }
  }

  function configurarFormularioSenhaAdmin() {
    // Botão Atualizar Solicitações
    const btnRefresh = document.getElementById("btn-cms-refresh-equipe");
    if (btnRefresh && btnRefresh.dataset.bound !== "1") {
      btnRefresh.dataset.bound = "1";
      btnRefresh.addEventListener("click", async () => {
        btnRefresh.textContent = "⏳ Atualizando...";
        await renderizarPainelEquipeCms();
        btnRefresh.textContent = "🔄 Atualizar Solicitações";
        mostrarToast("Lista de solicitações e administradores atualizada!", "success");
      });
    }

    // Formulário para adicionar/autorizar novo administrador manualmente
    const formAdd = document.getElementById("form-cms-add-admin");
    if (formAdd && formAdd.dataset.bound !== "1") {
      formAdd.dataset.bound = "1";
      formAdd.addEventListener("submit", async (e) => {
        e.preventDefault();
        const nome = document.getElementById("cms-new-admin-nome")?.value.trim();
        const email = document.getElementById("cms-new-admin-email")?.value.trim().toLowerCase();
        const senha = document.getElementById("cms-new-admin-senha")?.value.trim();
        const cargo = document.getElementById("cms-new-admin-cargo")?.value || "Funcionário / Vendedor";
        const statusInicial = document.getElementById("cms-new-admin-status")?.value || "aprovado";

        if (!nome || !email || !senha) return;
        const res = await window.SJ_DB.auth.registrar({
          nome,
          email,
          senha,
          cargo,
          motivo: "Cadastrado no Painel Admin"
        });

        if (statusInicial === "aprovado") {
          await window.SJ_DB.auth.alterarStatusUsuario(email, "aprovado");
          if (window.SJ_DB?.auth?.ultimoStatusNuvem?.nuvemOk) {
            mostrarToast(`☁️ E-mail ${escaparHtml(email)} cadastrado e LIBERADO em todos os navegadores!`, "success");
          } else {
            mostrarToast(`⚠️ Salvo apenas neste navegador! Clique em "☁️ Conectar Google Admin" no topo para liberar ${escaparHtml(email)} em outros navegadores.`, "warning");
          }
        } else {
          mostrarToast(`📩 Solicitação para ${escaparHtml(email)} criada como Pendente!`, "success");
        }
        formAdd.reset();
        renderizarPainelEquipeCms();
      });
    }

    const form = document.getElementById("form-cms-change-admin-pwd");
    if (!form || form.dataset.bound === "1") return;
    form.dataset.bound = "1";
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fb = document.getElementById("cms-admin-pwd-feedback");
      const mostrar = (ok, msg) => {
        if (!fb) return alert(msg);
        fb.style.display = "block";
        fb.style.background = ok ? "#DCFCE7" : "#FEE2E2";
        fb.style.color = ok ? "#166534" : "#991B1B";
        fb.textContent = msg;
      };
      const atual = document.getElementById("cms-admin-pwd-current")?.value.trim();
      const nova = document.getElementById("cms-admin-pwd-new")?.value.trim();
      const conf = document.getElementById("cms-admin-pwd-confirm")?.value.trim();
      const uAtual = state.usuarioGoogle || (window.SJ_DB && window.SJ_DB.auth ? window.SJ_DB.auth.getUsuarioAtual() : null);
      const emailAlvo = (uAtual && uAtual.email) ? uAtual.email : "jt.designer21@gmail.com";
      if (nova !== conf) {
        mostrar(false, "A confirmação não confere com a nova senha.");
        return;
      }
      const res = await window.SJ_DB.auth.alterarSenhaAdmin(emailAlvo, atual, nova);
      mostrar(res.sucesso, res.mensagem);
      if (res.sucesso) form.reset();
    });
  }

  function abrirPainelAdminCms(abaInicial = "produtos", produtoIdParaEditar = null) {
    const executarAbertura = () => {
      const isStandaloneAdmin = window.location.pathname.includes("admin.html") || !!document.getElementById("admin-standalone-app");
      if (!isStandaloneAdmin) {
        let targetUrl = `admin.html?aba=${encodeURIComponent(abaInicial || "produtos")}`;
        if (produtoIdParaEditar) targetUrl += `&edit=${encodeURIComponent(produtoIdParaEditar)}`;
        window.open(targetUrl, "_blank");
        return;
      }

      selecionarAbaCms(abaInicial || "produtos");
      configurarFormularioSenhaAdmin();
      atualizarBadgesSolicitacoesPendentes();
      renderizarListaProdutosCms();
      preencherFormularioBannerCms();
      atualizarStatusSupabaseNoCms();

      if (produtoIdParaEditar) {
        abrirEditorProdutoCms(produtoIdParaEditar);
      } else {
        voltarParaListaProdutosCms();
      }
    };

    if (window.SJ_SUPABASE) {
      window.SJ_SUPABASE.guardiao.validarAcessoRota("#admin", executarAbertura, () => {
        abrirModalAuthGoogle(executarAbertura, "email");
      });
      return;
    }

    if (!state.usuarioGoogle) {
      abrirModalAuthGoogle(executarAbertura, "email");
      return;
    }

    executarAbertura();
  }

  function atualizarStatusSupabaseNoCms() {
    const badge = document.getElementById("cms-supabase-status-badge");
    const text = document.getElementById("cms-supabase-status-text");
    const urlInput = document.getElementById("cms-supabase-url");
    const keyInput = document.getElementById("cms-supabase-key");

    if (!window.SJ_SUPABASE) return;
    const cfg = window.SJ_SUPABASE.getConfig();
    if (urlInput && !urlInput.value && cfg.url) urlInput.value = cfg.url;
    if (keyInput && !keyInput.value && cfg.anonKey) keyInput.value = cfg.anonKey;

    const isConnected = window.SJ_SUPABASE.isConfigured();
    if (badge && text) {
      badge.className = `supabase-status-badge ${isConnected ? "connected" : "not-connected"}`;
      text.textContent = isConnected
        ? `Status: Conectado ao Supabase (${cfg.url})`
        : "Status: Supabase não conectado (operando no modo local)";
    }
  }

  function fecharPainelAdminCms() {
    const modal = document.getElementById("modal-admin-cms");
    if (modal) modal.style.display = "none";
  }

  function voltarParaListaProdutosCms() {
    const drawer = document.getElementById("cms-product-drawer");
    if (drawer) {
      if (drawer.open && typeof drawer.close === "function") {
        drawer.close();
      } else {
        drawer.removeAttribute("open");
      }
    }
    const listView = document.getElementById("cms-products-list-view");
    const editorView = document.getElementById("cms-product-editor-view");
    if (listView) listView.style.display = "block";
    if (editorView) editorView.style.display = "none";
    cmsState.produtoEditandoId = null;
    cmsState.corFocoEditando = null;
    renderizarListaProdutosCms();
  }

  function atualizarContadoresEstoqueKpiCms() {
    if (!window.SITE_DATA) return;
    const catalogo = window.SITE_DATA.catalogo || [];

    let totalModelos = catalogo.length;
    let totalSkus = 0;
    let ok = 0;
    let low = 0;
    let out = 0;

    let totalCoresFilamento = 0;
    const contagemPorCat = {
      todos: 0,
      filamentos: 0,
      impressoras: 0,
      pecas: 0,
      manutencao: 0
    };
    const modelosPorCat = {
      todos: catalogo.length,
      filamentos: 0,
      impressoras: 0,
      pecas: 0,
      manutencao: 0
    };

    catalogo.forEach((p) => {
      const cat = p.categoria || "pecas";
      modelosPorCat[cat] = (modelosPorCat[cat] || 0) + 1;
      const chavePaleta = p.tipoFilamento ? mapearChavePaletaSiteData(p.usaCoresDinamicas) : null;
      const paleta = chavePaleta && Array.isArray(window.SITE_DATA[chavePaleta]) ? window.SITE_DATA[chavePaleta] : null;

      if (paleta && paleta.length > 0) {
        const ativosPaleta = paleta.filter((c) => !c.arquivado && !c.oculto && !c.metadata?.oculto);
        // Cada cor ativa da paleta é um produto físico / SKU real
        totalSkus += ativosPaleta.length;
        totalCoresFilamento += ativosPaleta.length;
        contagemPorCat[cat] = (contagemPorCat[cat] || 0) + ativosPaleta.length;

        ativosPaleta.forEach((c) => {
          const st = c.estoqueStatus || p.estoqueStatus || "disponivel";
          if (st === "esgotado") out++;
          else if (st === "poucas_unidades") low++;
          else ok++;
        });
      } else {
        totalSkus += 1;
        contagemPorCat[cat] = (contagemPorCat[cat] || 0) + 1;
        const st = p.estoqueStatus || "disponivel";
        if (st === "esgotado") out++;
        else if (st === "poucas_unidades") low++;
        else ok++;
      }
    });

    contagemPorCat.todos = totalSkus;

    // Atualiza KPIs principais sem poluição visual (Ultra-Clean UI/UX Pro Max)
    document.querySelectorAll("#cms-kpi-total").forEach((el) => { el.textContent = String(totalSkus); });
    document.querySelectorAll("#cms-kpi-sub-total").forEach((el) => { el.textContent = "Itens ativos no catálogo"; });
    document.querySelectorAll("#cms-kpi-ok").forEach((el) => { el.textContent = String(ok); });
    document.querySelectorAll("#cms-kpi-low").forEach((el) => { el.textContent = String(low); });
    document.querySelectorAll("#cms-kpi-out").forEach((el) => { el.textContent = String(out); });

    // Atualiza badges no View Switcher
    document.querySelectorAll("#cms-badge-count-modelos").forEach((el) => { el.textContent = String(totalModelos); });
    document.querySelectorAll("#cms-badge-count-skus").forEach((el) => { el.textContent = String(totalSkus); });

    // Atualiza badges nos filtros de categoria
    const isSkusMode = cmsState.modoVisao === "skus";
    document.querySelectorAll("#cat-pill-num-todos").forEach((el) => { el.textContent = String(isSkusMode ? totalSkus : totalModelos); });
    document.querySelectorAll("#cat-pill-num-filamentos").forEach((el) => { el.textContent = String(isSkusMode ? totalCoresFilamento : (modelosPorCat.filamentos || 6)); });
    document.querySelectorAll("#cat-pill-num-impressoras").forEach((el) => { el.textContent = String(modelosPorCat.impressoras || 6); });
    document.querySelectorAll("#cat-pill-num-pecas").forEach((el) => { el.textContent = String(modelosPorCat.pecas || 19); });
    document.querySelectorAll("#cat-pill-num-manutencao").forEach((el) => { el.textContent = String(modelosPorCat.manutencao || 3); });
  }

  function limparNomeCorPadraoCms(nomeRaw, chavePaleta) {
    let n = String(nomeRaw || "").trim();
    n = n.replace(/\s*\b1\s*kg\b/gi, "");
    n = n.replace(/\s*\(c[oó]d\.?\s*\d+\)/gi, "");
    n = n.replace(/\bc\/\s*glitter\b/gi, "Glitter");
    n = n.replace(/\bcom\s+glitter\b/gi, "Glitter");
    if (chavePaleta === "coresPetg") n = n.replace(/^PETG\s+/i, "");
    if (chavePaleta === "coresPlaSilk") n = n.replace(/^Silk\s+/i, "");
    if (chavePaleta === "coresTpu") n = n.replace(/^TPU\s+/i, "");
    if (chavePaleta === "coresAbsEspeciais") n = n.replace(/^(?:ABS|PLA)\s+/i, "");
    if (chavePaleta === "coresMaxPrint") n = n.replace(/^PLA\s+/i, "");
    if (chavePaleta === "coresBambuLab") n = n.replace(/^Refil\s+PLA\s+/i, "Refil ").replace(/^PLA\s+/i, "");
    return n.replace(/\s{2,}/g, " ").trim() || String(nomeRaw || "").trim();
  }

  function deduzirTipoMaterialFilamentoCms(chavePaleta, cor) {
    if (cor && cor.metadata && cor.metadata.tipo_material) return cor.metadata.tipo_material;
    const nomeLow = String(cor?.nome || "").toLowerCase();
    if (chavePaleta === "coresPlaSilk") return "PLA Silk";
    if (chavePaleta === "coresPetg") return "PETG";
    if (chavePaleta === "coresTpu") return "TPU Flex";
    if (chavePaleta === "coresBambuLab") return "PLA";
    if (chavePaleta === "coresAbsEspeciais") {
      if (nomeLow.includes("abs")) return "ABS";
      if (nomeLow.includes("glitter")) return "Glitter";
      return "ABS";
    }
    return "PLA";
  }

  function deduzirFormatoBambuCms(chavePaleta, cor) {
    if (chavePaleta !== "coresBambuLab") return null;
    if (cor && cor.metadata && cor.metadata.formato_bambu) return cor.metadata.formato_bambu;
    const txt = `${cor?.nome || ""} ${cor?.tipo || ""}`.toLowerCase();
    return txt.includes("refil") ? "refil" : "carretel";
  }

  function gerarListaSkusCms(incluirOcultos = false) {
    const catalogo = window.SITE_DATA?.catalogo || [];
    const lista = [];

    catalogo.forEach((p) => {
      const chavePaleta = p.tipoFilamento ? mapearChavePaletaSiteData(p.usaCoresDinamicas) : null;
      const paletaCores = chavePaleta && Array.isArray(window.SITE_DATA[chavePaleta]) ? window.SITE_DATA[chavePaleta] : null;

      if (paletaCores && paletaCores.length > 0) {
        paletaCores.forEach((c, idx) => {
          const codLimpoCheck = String(c.cod || "").replace(/\D/g, "");
          const ehDuplicadoRemovidoAbs = chavePaleta === "coresAbsEspeciais" && ["55", "80", "90", "107", "149"].includes(codLimpoCheck);
          const oculto = Boolean(ehDuplicadoRemovidoAbs || c.arquivado || c.oculto || c.metadata?.oculto);
          if (oculto && !incluirOcultos) return;
          const precoStr = c.preco || p.precoVista || "Sob consulta";
          const precoNumVal = Number(c.valor) > 0 ? Number(c.valor) : extrairNumeroDePrecoBR(precoStr);
          const marcaRaw = c.metadata?.marca || p.marca || "";
          const marcaNorm = String(marcaRaw).toLowerCase() === "maxprint" ? "Masterprint" : (marcaRaw || "");
          const tipoMaterial = deduzirTipoMaterialFilamentoCms(chavePaleta, c);
          const formatoBambu = deduzirFormatoBambuCms(chavePaleta, c);
          const ehGlitter = tipoMaterial === "Glitter" || /glitter/i.test(String(c.nome || ""));
          const nomeLimpo = limparNomeCorPadraoCms(c.nome, chavePaleta);
          const pesoStr = c.peso || "1 kg";
          const codNum = String(c.cod || "").replace(/\D/g, "");
          const formatoLabel = formatoBambu === "refil" ? "Só refil" : (formatoBambu === "carretel" ? "Com carretel" : "");
          const normBase = normalizarTextoBusca(`${nomeLimpo} ${codNum} #${codNum} cod ${codNum} ${marcaNorm} ${tipoMaterial} ${formatoLabel} ${pesoStr} ${ehGlitter ? "glitter glit glitch" : ""}`);
          const sinonimos = typeof expandirSinonimosCor === "function" ? expandirSinonimosCor(normBase) : "";

          lista.push({
            tipo: "cor",
            id: String(c._dbId || `${p.id}-${c.cod || idx}`),
            dbId: c._dbId ? String(c._dbId) : null,
            produtoId: p.id,
            chavePaleta: chavePaleta,
            corIndex: idx,
            familia: p.nome,
            nome: `${p.nome} — ${nomeLimpo}`,
            modeloNome: p.nome,
            corNome: nomeLimpo,
            nomeLimpo: nomeLimpo,
            peso: pesoStr,
            codigo: codNum ? `Cód. ${codNum}` : `COR ${idx + 1}`,
            codNumero: codNum,
            corHex: c.hex || "#F04E23",
            preco: precoStr,
            precoNum: precoNumVal,
            precoParcelado: p.precoParcelado || "",
            categoria: p.categoria || "filamentos",
            marca: marcaNorm || "Sem marca",
            tipoMaterial,
            formatoBambu,
            ehGlitter,
            oculto,
            semClassificacao: !marcaNorm || !tipoMaterial || (marcaNorm === "Bambu Lab" && !formatoBambu),
            textoBusca: `${normBase} ${sinonimos}`.trim(),
            imagem: c.imgCatalogo || p.imagem || "assets/produtos/pla-maxprint.jpg",
            estoqueStatus: c.estoqueStatus || p.estoqueStatus || "disponivel",
            qrPayload: `SJ3D:FIL:${p.id}:${c.cod || c.nome}`
          });
        });
      } else {
        const precoStr = p.precoVista || "Sob consulta";
        const precoNumVal = Number(p.precoVistaValor) > 0 ? Number(p.precoVistaValor) : extrairNumeroDePrecoBR(precoStr);
        const marcaNorm = String(p.marca || "").toLowerCase() === "maxprint" ? "Masterprint" : (p.marca || "");
        lista.push({
          tipo: "produto",
          id: String(p.id),
          dbId: String(p.id),
          produtoId: p.id,
          chavePaleta: null,
          corIndex: null,
          familia: p.grupoCatalogo || (p.categoria === "impressoras" ? "Impressoras 3D" : p.categoria === "manutencao" ? "Serviços & Manutenção" : "Peças & Acessórios"),
          nome: p.nome,
          modeloNome: p.nome,
          corNome: null,
          nomeLimpo: p.nome,
          codigo: p.id,
          codNumero: "",
          corHex: null,
          preco: precoStr,
          precoNum: precoNumVal,
          precoParcelado: p.precoParcelado || "",
          categoria: p.categoria || "pecas",
          marca: marcaNorm || "Loja SJ 3D",
          tipoMaterial: null,
          formatoBambu: null,
          ehGlitter: false,
          oculto: false,
          semClassificacao: false,
          textoBusca: normalizarTextoBusca(`${p.nome} ${p.subtitulo || ""} ${marcaNorm} ${p.id}`),
          imagem: p.imagem || "assets/produtos/impressora-a1_mini.jpg",
          estoqueStatus: p.estoqueStatus || "disponivel",
          qrPayload: `SJ3D:PROD:${p.id}`
        });
      }
    });

    return lista;
  }

  function obterChaveItemCatalogoCms(skuOrProd) {
    if (skuOrProd && skuOrProd.tipo === "cor" && skuOrProd.chavePaleta) {
      return `cor:${skuOrProd.chavePaleta}:${skuOrProd.corIndex}`;
    }
    const id = skuOrProd?.produtoId || skuOrProd?.id || "";
    return `prod:${id}`;
  }

  function obterItemCatalogoPorKeyCms(key) {
    if (!key || !window.SITE_DATA) return null;
    if (key.startsWith("cor:")) {
      const [, chavePaleta, idxStr] = key.split(":");
      const corIdx = parseInt(idxStr, 10);
      const paleta = window.SITE_DATA[chavePaleta];
      const cor = Array.isArray(paleta) ? paleta[corIdx] : null;
      if (!cor) return null;
      const prod = (window.SITE_DATA.catalogo || []).find(
        (p) => p.tipoFilamento && mapearChavePaletaSiteData(p.usaCoresDinamicas) === chavePaleta
      );
      const pending = cmsState.pendingEdits.get(key) || {};
      const precoAtual = pending.preco !== undefined ? pending.preco : (cor.preco || prod?.precoVista || "R$ 0,00");
      const valorAtual = pending.valor !== undefined ? pending.valor : (cor.valor || extrairNumeroDePrecoBR(precoAtual));
      return {
        key,
        tipo: "cor",
        produto: prod,
        produtoId: prod?.id || "",
        chavePaleta,
        corIdx,
        cor,
        nome: prod ? `${prod.nome} — ${cor.nome}` : cor.nome,
        corNome: cor.nome || "",
        codigo: cor.cod ? `Cód. ${cor.cod}` : `Cor ${corIdx + 1}`,
        precoTexto: precoAtual,
        precoNum: valorAtual,
        estoqueStatus: pending.estoqueStatus || cor.estoqueStatus || prod?.estoqueStatus || "disponivel"
      };
    }
    if (key.startsWith("prod:")) {
      const prodId = key.slice(5);
      const prod = (window.SITE_DATA.catalogo || []).find((p) => p.id === prodId);
      if (!prod) return null;
      const pending = cmsState.pendingEdits.get(key) || {};
      const precoAtual = pending.preco !== undefined ? pending.preco : (prod.precoVista || "R$ 0,00");
      const valorAtual = pending.valor !== undefined ? pending.valor : (prod.precoVistaValor || extrairNumeroDePrecoBR(precoAtual));
      return {
        key,
        tipo: "produto",
        produto: prod,
        produtoId: prod.id,
        chavePaleta: null,
        corIdx: null,
        cor: null,
        nome: prod.nome,
        corNome: "",
        codigo: prod.id,
        precoTexto: precoAtual,
        precoNum: valorAtual,
        estoqueStatus: pending.estoqueStatus || prod.estoqueStatus || "disponivel"
      };
    }
    return null;
  }

  function calcularNovoPrecoLoteCms(valorAtual, mode, amount) {
    const base = Number(valorAtual) || 0;
    const val = Number(amount) || 0;
    let novo = base;
    if (mode === "set") novo = val;
    else if (mode === "add_fixed") novo = base + val;
    else if (mode === "sub_fixed") novo = Math.max(0, base - val);
    else if (mode === "add_pct") novo = base * (1 + val / 100);
    else if (mode === "sub_pct") novo = Math.max(0, base * (1 - val / 100));
    return Math.round(novo * 100) / 100;
  }

  function formatarMoedaBR(num) {
    return Number(num || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  }

  function atualizarBarraLoteCatalogoCms() {
    const bar = document.getElementById("cms-bulk-action-bar");
    const countLabel = document.getElementById("cms-bulk-count-label");
    const btnSelectModelColors = document.getElementById("btn-cms-bulk-select-model-colors");
    const btnSave = document.getElementById("btn-cms-bulk-save");
    if (!bar) return;

    const selCount = cmsState.selectedKeys.size;
    const pendCount = cmsState.pendingEdits.size;
    if (selCount === 0 && pendCount === 0) {
      bar.style.display = "none";
      return;
    }

    bar.style.display = "flex";
    if (countLabel) {
      if (selCount > 0 && pendCount > 0) {
        countLabel.textContent = `${selCount} selecionados · ${pendCount} alterações pendentes`;
      } else if (selCount > 0) {
        countLabel.textContent = selCount === 1 ? "1 item selecionado" : `${selCount} itens selecionados`;
      } else {
        countLabel.textContent = pendCount === 1 ? "1 alteração pendente" : `${pendCount} alterações pendentes`;
      }
    }

    const btnSelectFiltered = document.getElementById("btn-cms-bulk-select-filtered");
    if (btnSelectFiltered) {
      const totalFiltrados = Array.isArray(cmsState.ultimoFiltradosKeys) ? cmsState.ultimoFiltradosKeys.length : 0;
      btnSelectFiltered.style.display = totalFiltrados > 0 ? "inline-flex" : "none";
      btnSelectFiltered.textContent = `Selecionar todas do filtro atual (${totalFiltrados})`;
    }

    if (btnSave) {
      btnSave.disabled = pendCount === 0;
      btnSave.textContent = pendCount > 0 ? `Salvar alterações (${pendCount})` : "Salvar alterações";
    }
  }

  async function desfazerUltimaAlteracaoCatalogoCms() {
    const snap = cmsState.ultimoUndoSnapshot;
    if (!snap || !Array.isArray(snap.entries) || snap.entries.length === 0) return;

    const paletasTouched = new Set();
    const produtosTouched = new Set();

    snap.entries.forEach((entry) => {
      if (entry.tipo === "cor" && entry.chavePaleta && Array.isArray(window.SITE_DATA[entry.chavePaleta])) {
        const cor = window.SITE_DATA[entry.chavePaleta][entry.corIdx];
        if (cor) {
          cor.estoqueStatus = entry.estoqueStatus;
          if (entry.preco !== undefined) cor.preco = entry.preco;
          if (entry.valor !== undefined) cor.valor = entry.valor;
          paletasTouched.add(entry.chavePaleta);
        }
      } else if (entry.tipo === "produto") {
        const prod = (window.SITE_DATA.catalogo || []).find((p) => p.id === entry.produtoId);
        if (prod) {
          prod.estoqueStatus = entry.estoqueStatus;
          if (entry.precoVista !== undefined) prod.precoVista = entry.precoVista;
          if (entry.precoVistaValor !== undefined) prod.precoVistaValor = entry.precoVistaValor;
          produtosTouched.add(prod);
        }
      }
    });

    for (const chave of paletasTouched) {
      if (window.SJ_DB?.catalogo?.salvarPaletaCores) {
        await window.SJ_DB.catalogo.salvarPaletaCores(chave, window.SITE_DATA[chave]);
      }
    }
    for (const prod of produtosTouched) {
      if (window.SJ_DB?.catalogo?.salvarProduto) {
        await window.SJ_DB.catalogo.salvarProduto(prod);
      }
    }

    cmsState.ultimoUndoSnapshot = null;
    atualizarContadoresEstoqueKpiCms();
    renderizarListaProdutosCms();
    atualizarSiteAposEdicaoCms();
    if (cmsState.abaAtiva === "inicio") renderizarPainelInicioCms();
    mostrarToast("Alteração desfeita e restaurada no catálogo.", "info");
  }

  async function executarPersistenciaLoteCatalogoCms() {
    if (cmsState.pendingEdits.size === 0) return;
    const btnSave = document.getElementById("btn-cms-bulk-save");
    if (btnSave) {
      btnSave.disabled = true;
      btnSave.textContent = "Salvando...";
    }

    const snapshotEntries = [];
    const paletasTouched = new Set();
    const produtosTouched = new Set();

    for (const [key, patch] of cmsState.pendingEdits.entries()) {
      const info = obterItemCatalogoPorKeyCms(key);
      if (!info) continue;

      if (info.tipo === "cor" && info.cor) {
        snapshotEntries.push({
          tipo: "cor",
          chavePaleta: info.chavePaleta,
          corIdx: info.corIdx,
          estoqueStatus: info.cor.estoqueStatus || "disponivel",
          preco: info.cor.preco,
          valor: info.cor.valor
        });
        if (patch.estoqueStatus !== undefined) info.cor.estoqueStatus = patch.estoqueStatus;
        if (patch.preco !== undefined) info.cor.preco = patch.preco;
        if (patch.valor !== undefined) info.cor.valor = patch.valor;
        paletasTouched.add(info.chavePaleta);
      } else if (info.tipo === "produto" && info.produto) {
        snapshotEntries.push({
          tipo: "produto",
          produtoId: info.produto.id,
          estoqueStatus: info.produto.estoqueStatus || "disponivel",
          precoVista: info.produto.precoVista,
          precoVistaValor: info.produto.precoVistaValor
        });
        if (patch.estoqueStatus !== undefined) info.produto.estoqueStatus = patch.estoqueStatus;
        if (patch.preco !== undefined) info.produto.precoVista = patch.preco;
        if (patch.valor !== undefined) info.produto.precoVistaValor = patch.valor;
        produtosTouched.add(info.produto);
      }
    }

    let erroNuvem = null;
    try {
      for (const chave of paletasTouched) {
        if (window.SJ_DB?.catalogo?.salvarPaletaCores) {
          const ok = await window.SJ_DB.catalogo.salvarPaletaCores(chave, window.SITE_DATA[chave]);
          if (ok === false && window.SJ_DB?.catalogo?.ultimoStatusNuvem?.erro) {
            erroNuvem = window.SJ_DB.catalogo.ultimoStatusNuvem.erro;
          }
        }
      }
      for (const prod of produtosTouched) {
        if (window.SJ_DB?.catalogo?.salvarProduto) {
          await window.SJ_DB.catalogo.salvarProduto(prod);
        }
      }
    } finally {
      if (btnSave) {
        btnSave.disabled = false;
      }
    }

    cmsState.ultimoUndoSnapshot = { entries: snapshotEntries };
    const totalSalvo = snapshotEntries.length;
    cmsState.pendingEdits.clear();
    cmsState.selectedKeys.clear();
    atualizarContadoresEstoqueKpiCms();
    renderizarListaProdutosCms();
    atualizarSiteAposEdicaoCms();
    if (cmsState.abaAtiva === "inicio") renderizarPainelInicioCms();

    if (!erroNuvem && window.SJ_DB?.catalogo?.ultimoStatusNuvem?.nuvemOk !== false) {
      mostrarToast(`${totalSalvo} ${totalSalvo === 1 ? "item atualizado" : "itens atualizados"} no catálogo.`, "success", {
        acaoTexto: "Desfazer",
        duracao: 10000,
        onClick: desfazerUltimaAlteracaoCatalogoCms
      });
    } else {
      mostrarToast(`Salvo localmente com aviso na nuvem: ${escaparHtml(erroNuvem || "verifique sua sessão")}`, "warning", {
        acaoTexto: "Desfazer",
        duracao: 10000,
        onClick: desfazerUltimaAlteracaoCatalogoCms
      });
    }
  }

  function renderizarListaProdutosCms() {
    const grid = document.getElementById("cms-products-grid");
    if (!grid || !window.SITE_DATA) return;

    atualizarContadoresEstoqueKpiCms();
    const isStandaloneAdmin = Boolean(document.getElementById("admin-standalone-app"));
    const pagBar = document.getElementById("cms-catalog-pagination");
    if (pagBar && !isSkusModeCheck()) pagBar.style.display = "none";

    function isSkusModeCheck() {
      return cmsState.modoVisao === "skus";
    }

    const catalogo = window.SITE_DATA.catalogo || [];
    const termo = (cmsState.busca || "").toLowerCase().trim();
    const isSkusMode = cmsState.modoVisao === "skus";

    const nomesCat = {
      filamentos: "Filamentos",
      impressoras: "Impressoras 3D",
      pecas: "Peças & Acessórios",
      manutencao: "Serviços & Manutenção"
    };
    const statusTextMap = {
      disponivel: "Disponível",
      poucas_unidades: "Poucas unidades",
      esgotado: "Esgotado"
    };
    const statusPillClass = {
      disponivel: "is-green",
      poucas_unidades: "is-yellow",
      esgotado: "is-red"
    };

    if (isStandaloneAdmin) {
      const skusTodos = gerarListaSkusCms(false);
      const isFilamentosTab = cmsState.categoriaFiltro === "filamentos";
      const parsedBusca = analisarBuscaFilamento(cmsState.busca || "");
      const buscaAtiva = parsedBusca.ativa;

      // Sincroniza visual do alternador "Por produto" / "Todos os itens"
      document.querySelectorAll("[data-cms-view-mode]").forEach((b) => {
        const ativo = b.dataset.cmsViewMode === cmsState.modoVisao;
        b.classList.toggle("active", ativo);
        b.setAttribute("aria-pressed", String(ativo));
      });

      // Contagem de códigos repetidos ativos (sem apagar nada)
      const mapaDuplicados = new Map();
      skusTodos.forEach((s) => {
        if (s.codNumero) {
          if (!mapaDuplicados.has(s.codNumero)) mapaDuplicados.set(s.codNumero, []);
          mapaDuplicados.get(s.codNumero).push(s);
        }
      });
      const gruposDuplicados = Array.from(mapaDuplicados.entries()).filter(([, arr]) => arr.length > 1);
      const btnDupes = document.getElementById("btn-cms-review-dupes");
      const cntDupes = document.getElementById("cms-dupes-count");
      if (btnDupes) btnDupes.style.display = gruposDuplicados.length > 0 ? "inline-flex" : "none";
      if (cntDupes) cntDupes.textContent = String(gruposDuplicados.length);

      const codigoRepetido = (codigo) => (codigo && (mapaDuplicados.get(String(codigo))?.length || 0) > 1)
        ? '<span class="cms-catalog-code-warning">Código repetido</span>'
        : "";

      const getStatusEfetivo = (item) => {
        const key = obterChaveItemCatalogoCms(item);
        const pending = cmsState.pendingEdits.get(key) || {};
        return pending.estoqueStatus || item.estoqueStatus || "disponivel";
      };

      // Busca exata por código para "90", "Cód. 90", "#90"; e busca completa por nome/cor/marca/sinônimos ("glit", "glitch")
      const correspondeBuscaAdmin = (item) => {
        if (!buscaAtiva) return true;
        if (parsedBusca.isNumericQuery && parsedBusca.digitsOnly) {
          return String(item.codNumero || "") === parsedBusca.digitsOnly;
        }
        return parsedBusca.tokens.every((t) => {
          if (/^\d+$/.test(t) && item.codNumero) {
            return String(item.codNumero) === t;
          }
          return item.textoBusca.includes(t);
        });
      };

      // Atualiza abas de categoria e visibilidade dos filtros exclusivos de Filamentos
      document.querySelectorAll(".cms-cat-tab[data-cms-cat]").forEach((tab) => {
        const ativo = tab.dataset.cmsCat === cmsState.categoriaFiltro;
        tab.classList.toggle("active", ativo);
        tab.setAttribute("aria-selected", String(ativo));
      });

      const brandGroup = document.getElementById("cms-brand-filter-group");
      const formatGroup = document.getElementById("cms-bambu-format-group");
      const typeRow = document.getElementById("cms-filament-type-row");
      if (brandGroup) {
        brandGroup.style.display = isFilamentosTab ? "inline-flex" : "none";
        brandGroup.classList.toggle("is-suspended", buscaAtiva);
      }
      if (typeRow) {
        typeRow.style.display = isFilamentosTab ? "flex" : "none";
        typeRow.classList.toggle("is-suspended", buscaAtiva);
      }
      if (formatGroup) {
        const mostrarFmt = isFilamentosTab && !buscaAtiva && cmsState.marcaFiltro === "Bambu Lab";
        formatGroup.style.display = mostrarFmt ? "inline-flex" : "none";
      }

      // Base da categoria ativa ("todos" inclui todas as 4 categorias).
      // Com busca ativa, procura no catálogo inteiro (ex.: buscar "A1 mini" estando na aba Filamentos).
      const skusCategoria = (cmsState.categoriaFiltro === "todos" || buscaAtiva)
        ? skusTodos
        : skusTodos.filter((s) => s.categoria === cmsState.categoriaFiltro);

      // Atualiza contagens dos filtros de Filamentos
      if (isFilamentosTab) {
        const baseMarca = buscaAtiva ? skusCategoria.filter(correspondeBuscaAdmin) : skusCategoria;
        const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = String(v); };
        setTxt("cms-cnt-brand-todas", baseMarca.length);
        setTxt("cms-cnt-brand-master", baseMarca.filter((s) => s.marca === "Masterprint").length);
        setTxt("cms-cnt-brand-bambu", baseMarca.filter((s) => s.marca === "Bambu Lab").length);

        const baseBambu = baseMarca.filter((s) => s.marca === "Bambu Lab");
        setTxt("cms-cnt-fmt-todos", baseBambu.length);
        setTxt("cms-cnt-fmt-carretel", baseBambu.filter((s) => s.formatoBambu === "carretel").length);
        setTxt("cms-cnt-fmt-refil", baseBambu.filter((s) => s.formatoBambu === "refil").length);

        const baseTipo = baseMarca.filter((s) => {
          if (buscaAtiva) return true;
          if (cmsState.marcaFiltro !== "todas" && s.marca !== cmsState.marcaFiltro) return false;
          if (cmsState.marcaFiltro === "Bambu Lab" && cmsState.formatoBambuFiltro !== "todos" && s.formatoBambu !== cmsState.formatoBambuFiltro) return false;
          return true;
        });
        setTxt("cms-cnt-type-todos", baseTipo.length);
        ["PLA", "PLA Silk", "PETG", "TPU Flex", "ABS"].forEach((t) => {
          setTxt(`cms-cnt-type-${t}`, baseTipo.filter((s) => s.tipoMaterial === t).length);
        });
        setTxt("cms-cnt-type-Glitter", baseTipo.filter((s) => s.ehGlitter).length);
      }

      const posFiltrosSemStatus = skusCategoria.filter((item) => {
        if (!correspondeBuscaAdmin(item)) return false;
        if (isFilamentosTab && !buscaAtiva) {
          if (cmsState.marcaFiltro !== "todas" && item.marca !== cmsState.marcaFiltro) return false;
          if (cmsState.marcaFiltro === "Bambu Lab" && cmsState.formatoBambuFiltro !== "todos" && item.formatoBambu !== cmsState.formatoBambuFiltro) return false;
          if (cmsState.tipoFilamentoFiltro !== "todos") {
            if (cmsState.tipoFilamentoFiltro === "Glitter") {
              if (!item.ehGlitter) return false;
            } else if (item.tipoMaterial !== cmsState.tipoFilamentoFiltro) {
              return false;
            }
          }
        }
        if (cmsState.semClassificacaoFiltro && !item.semClassificacao) return false;
        return true;
      });

      // Contagens de status
      const setTxtSt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = String(v); };
      setTxtSt("cms-cnt-st-todos", posFiltrosSemStatus.length);
      setTxtSt("cms-cnt-st-disponivel", posFiltrosSemStatus.filter((s) => getStatusEfetivo(s) === "disponivel").length);
      setTxtSt("cms-cnt-st-poucas", posFiltrosSemStatus.filter((s) => getStatusEfetivo(s) === "poucas_unidades").length);
      setTxtSt("cms-cnt-st-esgotado", posFiltrosSemStatus.filter((s) => getStatusEfetivo(s) === "esgotado").length);

      const qtdSemClass = skusCategoria.filter((s) => s.semClassificacao).length;
      const btnSemClass = document.getElementById("btn-cms-unclassified-chip");
      if (btnSemClass) {
        btnSemClass.style.display = qtdSemClass > 0 ? "inline-flex" : "none";
        btnSemClass.classList.toggle("active", Boolean(cmsState.semClassificacaoFiltro));
        setTxtSt("cms-cnt-unclassified", qtdSemClass);
      }

      document.querySelectorAll("[data-cms-brand]").forEach((b) => b.classList.toggle("active", b.dataset.cmsBrand === cmsState.marcaFiltro));
      document.querySelectorAll("[data-cms-format]").forEach((b) => b.classList.toggle("active", b.dataset.cmsFormat === cmsState.formatoBambuFiltro));
      document.querySelectorAll("[data-cms-fil-type]").forEach((b) => b.classList.toggle("active", b.dataset.cmsFilType === cmsState.tipoFilamentoFiltro));
      document.querySelectorAll("[data-cms-stock-chip]").forEach((b) => b.classList.toggle("active", b.dataset.cmsStockChip === cmsState.estoqueFiltro));

      const filtrados = posFiltrosSemStatus.filter((item) => {
        if (cmsState.estoqueFiltro && cmsState.estoqueFiltro !== "todos" && getStatusEfetivo(item) !== cmsState.estoqueFiltro) {
          return false;
        }
        return true;
      });

      const bannerBusca = document.getElementById("cms-search-global-banner");
      const bannerBuscaTxt = document.getElementById("cms-search-global-text");
      const clearX = document.getElementById("cms-search-clear-btn");
      const kbdHint = document.getElementById("cms-search-kbd-hint");
      if (clearX) clearX.hidden = !cmsState.busca;
      if (kbdHint) kbdHint.style.display = cmsState.busca ? "none" : "inline-flex";
      if (bannerBusca) {
        bannerBusca.hidden = !buscaAtiva;
        if (buscaAtiva && bannerBuscaTxt) {
          bannerBuscaTxt.textContent = `Busca para "${parsedBusca.raw}" — ${filtrados.length} ${filtrados.length === 1 ? "resultado" : "resultados"}`;
        }
      }

      // Chips de filtros ativos
      const activeChips = [];
      if (buscaAtiva) activeChips.push({ key: "busca", label: `Busca: "${parsedBusca.raw}"` });
      if (isFilamentosTab && !buscaAtiva && cmsState.marcaFiltro !== "todas") activeChips.push({ key: "marca", label: `Marca: ${cmsState.marcaFiltro}` });
      if (isFilamentosTab && !buscaAtiva && cmsState.marcaFiltro === "Bambu Lab" && cmsState.formatoBambuFiltro !== "todos") {
        activeChips.push({ key: "formato", label: `Formato: ${cmsState.formatoBambuFiltro === "refil" ? "Só refil" : "Com carretel"}` });
      }
      if (isFilamentosTab && !buscaAtiva && cmsState.tipoFilamentoFiltro !== "todos") activeChips.push({ key: "tipo", label: `Tipo: ${cmsState.tipoFilamentoFiltro}` });
      if (cmsState.estoqueFiltro !== "todos") activeChips.push({ key: "status", label: `Status: ${statusTextMap[cmsState.estoqueFiltro] || cmsState.estoqueFiltro}` });
      if (cmsState.semClassificacaoFiltro) activeChips.push({ key: "semClass", label: "Sem classificação" });

      const chipsEl = document.getElementById("cms-active-filter-chips");
      if (chipsEl) {
        chipsEl.innerHTML = activeChips.map((ch) => `
          <span class="cms-active-pill">
            ${escaparHtml(ch.label)}
            <button type="button" data-remove-filter="${escaparHtml(ch.key)}" aria-label="Remover filtro ${escaparHtml(ch.label)}">×</button>
          </span>
        `).join("");
        chipsEl.querySelectorAll("[data-remove-filter]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const k = btn.dataset.removeFilter;
            if (k === "busca") { limparBuscaAdminRestaurandoFiltros(); return; }
            if (k === "marca") { cmsState.marcaFiltro = "todas"; cmsState.formatoBambuFiltro = "todos"; }
            if (k === "formato") cmsState.formatoBambuFiltro = "todos";
            if (k === "tipo") cmsState.tipoFilamentoFiltro = "todos";
            if (k === "status") cmsState.estoqueFiltro = "todos";
            if (k === "semClass") cmsState.semClassificacaoFiltro = false;
            cmsState.paginaSkus = 1;
            renderizarListaProdutosCms();
          });
        });
      }

      const limpar = document.getElementById("cms-catalog-clear-filters");
      if (limpar) limpar.hidden = activeChips.length === 0;

      const resultado = document.getElementById("cms-catalog-results");
      cmsState.ultimoFiltradosKeys = filtrados.map((item) => obterChaveItemCatalogoCms(item));

      if (!isSkusMode) {
        // ============================================================
        // VISÃO "POR PRODUTO": AGRUPADA POR CATEGORIA (RECOLHIDA AO ABRIR)
        // ============================================================
        if (pagBar) pagBar.style.display = "none";
        const gruposCat = new Map([
          ["filamentos", { titulo: "Filamentos", itens: [] }],
          ["impressoras", { titulo: "Impressoras 3D", itens: [] }],
          ["pecas", { titulo: "Peças e Acessórios", itens: [] }],
          ["manutencao", { titulo: "Serviços e Manutenção", itens: [] }]
        ]);

        const porProduto = new Map();
        filtrados.forEach((sku) => {
          if (!porProduto.has(sku.produtoId)) {
            const prodObj = catalogo.find((p) => p.id === sku.produtoId) || { id: sku.produtoId, nome: sku.modeloNome, categoria: sku.categoria, marca: sku.marca, imagem: sku.imagem, precoVista: sku.preco };
            porProduto.set(sku.produtoId, { p: prodObj, chavePaleta: sku.chavePaleta, subItems: [] });
          }
          porProduto.get(sku.produtoId).subItems.push(sku);
        });

        porProduto.forEach((entry) => {
          const cat = entry.p.categoria || "pecas";
          if (!gruposCat.has(cat)) gruposCat.set(cat, { titulo: nomesCat[cat] || cat, itens: [] });
          gruposCat.get(cat).itens.push(entry);
        });

        const gruposVisiveis = Array.from(gruposCat.entries()).filter(([, g]) => g.itens.length > 0);
        const totalModelosVisiveis = gruposVisiveis.reduce((acc, [, g]) => acc + g.itens.length, 0);
        if (resultado) {
          resultado.textContent = `Mostrando ${filtrados.length} ${filtrados.length === 1 ? "item" : "itens"} em ${totalModelosVisiveis} ${totalModelosVisiveis === 1 ? "produto" : "produtos"}`;
        }

        if (gruposVisiveis.length === 0) {
          grid.innerHTML = `<div class="cms-section-card" style="text-align:center; padding:36px 20px; color:#64748b;">Nenhum produto encontrado para estes filtros.</div>`;
          atualizarBarraLoteCatalogoCms();
          return;
        }

        const autoExpand = buscaAtiva || cmsState.estoqueFiltro !== "todos";

        grid.innerHTML = gruposVisiveis.map(([, grupo]) => `
          <div class="cms-model-list-card">
            <div class="cms-category-group-head">
              <strong>${escaparHtml(grupo.titulo)}</strong>
              <span>${grupo.itens.length} ${grupo.itens.length === 1 ? "produto" : "produtos"}</span>
            </div>
            ${grupo.itens.map(({ p, chavePaleta, subItems }) => {
          const temCores = Boolean(chavePaleta);
          const expanded = temCores && (cmsState.expandedModels.has(p.id) !== autoExpand);
          const qtdCores = subItems.length;
          const selectedCount = subItems.filter((s) => cmsState.selectedKeys.has(obterChaveItemCatalogoCms(s))).length;
          const checkedModelo = qtdCores > 0 && selectedCount === qtdCores;
          const indeterminateModelo = selectedCount > 0 && selectedCount < qtdCores;
          const minP = Math.min(...subItems.map((s) => s.precoNum || Infinity));
          const maxP = Math.max(...subItems.map((s) => s.precoNum || 0));
          const faixaPreco = temCores
            ? (minP !== Infinity && maxP > minP ? `${formatarMoedaBR(minP)} – ${formatarMoedaBR(maxP)}` : (minP !== Infinity ? formatarMoedaBR(minP) : "Sob consulta"))
            : (subItems[0]?.preco || p.precoVista || "Sob consulta");

          let subLinhasHtml = "";
          if (expanded && temCores) {
            subLinhasHtml = `
                  <div class="cms-model-subrows">
                    ${subItems.map((sku) => {
              const kCor = obterChaveItemCatalogoCms(sku);
              const pend = cmsState.pendingEdits.get(kCor) || {};
              const stCor = pend.estoqueStatus || sku.estoqueStatus || "disponivel";
              const precoCor = pend.preco !== undefined ? pend.preco : (sku.preco || "Sob consulta");
              const isSel = cmsState.selectedKeys.has(kCor);
              const isDirty = cmsState.pendingEdits.has(kCor);
              return `
                        <div class="cms-color-subrow ${isDirty ? "is-pending-edit" : ""}">
                          <input type="checkbox" class="cms-row-checkbox" data-cms-select-key="${escaparHtml(kCor)}" ${isSel ? "checked" : ""} aria-label="Selecionar ${escaparHtml(sku.nomeLimpo)}" />
                          <div class="cms-color-name-wrap">
                            <span class="cms-color-dot" style="background:${escaparHtml(sku.corHex || "#cbd5e1")};"></span>
                            <span class="cms-color-label">${escaparHtml(sku.nomeLimpo)}</span>
                            <span class="cms-color-code">${escaparHtml(sku.codigo)}</span>${codigoRepetido(sku.codNumero)}
                            <span class="cms-color-weight-val">${escaparHtml(sku.peso || "1 kg")}</span>
                          </div>
                          <div class="cms-color-price-val">${escaparHtml(precoCor)}${isDirty ? `<span class="cms-pending-tag">Alterado</span>` : ""}</div>
                          <select class="cms-quick-stock-select stock-${escaparHtml(stCor)}"
                            data-cms-quick-stock="${escaparHtml(sku.id)}"
                            data-cms-stock-tipo="cor"
                            data-cms-chave-paleta="${escaparHtml(sku.chavePaleta)}"
                            data-cms-cor-idx="${sku.corIndex}"
                            aria-label="Status de ${escaparHtml(sku.nomeLimpo)}">
                            <option value="disponivel" ${stCor === "disponivel" ? "selected" : ""}>Disponível</option>
                            <option value="poucas_unidades" ${stCor === "poucas_unidades" ? "selected" : ""}>Poucas unidades</option>
                            <option value="esgotado" ${stCor === "esgotado" ? "selected" : ""}>Esgotado</option>
                          </select>
                          <button type="button" class="cms-btn-row-edit" data-cms-edit-id="${escaparHtml(sku.produtoId)}" data-cms-focus-cor="${sku.corIndex}">Editar</button>
                        </div>`;
            }).join("")}
                  </div>`;
          }

          const kSingle = subItems[0] ? obterChaveItemCatalogoCms(subItems[0]) : `prod:${p.id}`;
          const stSingle = subItems[0] ? getStatusEfetivo(subItems[0]) : (p.estoqueStatus || "disponivel");
          const resumoEstoqueHtml = temCores
            ? `<span class="cms-mini-pill is-green">${subItems.filter((s) => getStatusEfetivo(s) === "disponivel").length} disp.</span>` +
            (subItems.some((s) => getStatusEfetivo(s) === "esgotado") ? ` <span class="cms-mini-pill is-red">${subItems.filter((s) => getStatusEfetivo(s) === "esgotado").length} esg.</span>` : "")
            : `<select class="cms-quick-stock-select stock-${escaparHtml(stSingle)}" data-cms-quick-stock="${escaparHtml(p.id)}" data-cms-stock-tipo="produto" aria-label="Status de ${escaparHtml(p.nome)}">
                    <option value="disponivel" ${stSingle === "disponivel" ? "selected" : ""}>Disponível</option>
                    <option value="poucas_unidades" ${stSingle === "poucas_unidades" ? "selected" : ""}>Poucas unidades</option>
                    <option value="esgotado" ${stSingle === "esgotado" ? "selected" : ""}>Esgotado</option>
                  </select>`;

          return `
                <div class="cms-model-block">
                  <div class="cms-model-row">
                    <input type="checkbox" class="cms-row-checkbox" data-cms-select-model="${escaparHtml(p.id)}" data-cms-select-keys="${escaparHtml(subItems.map((s) => obterChaveItemCatalogoCms(s)).join(","))}" ${checkedModelo ? "checked" : ""} data-indeterminate="${indeterminateModelo ? "1" : "0"}" aria-label="Selecionar ${escaparHtml(p.nome)}" />
                    <img src="${escaparHtml(p.imagem || "assets/produtos/pla-maxprint.jpg")}" alt="" class="cms-model-thumb" loading="lazy" onerror="this.onerror=null; this.src='assets/produtos/pla-maxprint.jpg';" />
                    <div class="cms-model-main">
                      <div class="cms-model-title">${escaparHtml(p.nome)}</div>
                      <div class="cms-model-meta">${escaparHtml(p.marca === "MaxPrint" ? "Masterprint" : (p.marca || "Loja SJ 3D"))} · ${escaparHtml(grupo.titulo)}</div>
                    </div>
                    <div class="cms-model-count">${temCores ? `${qtdCores} ${qtdCores === 1 ? "cor" : "cores"}` : "Produto único"}</div>
                    <div class="cms-model-price">${escaparHtml(faixaPreco)}</div>
                    <div class="cms-model-stock">${resumoEstoqueHtml}</div>
                    <div class="cms-model-actions">
                      ${temCores ? `<button type="button" class="cms-btn-row-expand" data-cms-toggle-expand="${escaparHtml(p.id)}" aria-expanded="${expanded ? "true" : "false"}">${expanded ? "Ocultar cores" : "Ver cores"}</button>` : ""}
                      <button type="button" class="cms-btn-row-edit" data-cms-edit-id="${escaparHtml(p.id)}">Editar</button>
                    </div>
                  </div>
                  ${subLinhasHtml}
                </div>`;
        }).join("")}
          </div>
        `).join("");

        grid.querySelectorAll("[data-indeterminate='1']").forEach((cb) => { cb.indeterminate = true; });
        grid.querySelectorAll("[data-cms-toggle-expand]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const pId = btn.dataset.cmsToggleExpand;
            if (cmsState.expandedModels.has(pId)) cmsState.expandedModels.delete(pId);
            else cmsState.expandedModels.add(pId);
            renderizarListaProdutosCms();
          });
        });
        grid.querySelectorAll("[data-cms-select-model]").forEach((cb) => {
          cb.addEventListener("change", () => {
            const keys = String(cb.dataset.cmsSelectKeys || "").split(",").filter(Boolean);
            keys.forEach((k) => {
              if (cb.checked) cmsState.selectedKeys.add(k);
              else cmsState.selectedKeys.delete(k);
            });
            renderizarListaProdutosCms();
          });
        });
        grid.querySelectorAll("[data-cms-select-key]").forEach((cb) => {
          cb.addEventListener("change", () => {
            const k = cb.dataset.cmsSelectKey;
            if (cb.checked) cmsState.selectedKeys.add(k);
            else cmsState.selectedKeys.delete(k);
            atualizarBarraLoteCatalogoCms();
          });
        });
        atualizarBarraLoteCatalogoCms();
        return;
      }

      // ============================================================
      // VISÃO "TODOS OS ITENS": LISTA PLANA ORDENÁVEL E PAGINADA (50/PÁG)
      // ============================================================
      const collator = new Intl.Collator("pt-BR", { numeric: true, sensitivity: "base" });
      const dirFactor = cmsState.sortDir === "descending" ? -1 : 1;
      const ordenados = [...filtrados].sort((a, b) => {
        if (buscaAtiva && parsedBusca.isNumericQuery && parsedBusca.digitsOnly) {
          const exA = a.codNumero === parsedBusca.digitsOnly ? 0 : 1;
          const exB = b.codNumero === parsedBusca.digitsOnly ? 0 : 1;
          if (exA !== exB) return exA - exB;
        }
        const ka = obterChaveItemCatalogoCms(a);
        const kb = obterChaveItemCatalogoCms(b);
        const pa = cmsState.pendingEdits.get(ka) || {};
        const pb = cmsState.pendingEdits.get(kb) || {};
        if (cmsState.sortCol === "preco") {
          const va = extrairNumeroDePrecoBR(pa.preco !== undefined ? pa.preco : a.preco);
          const vb = extrairNumeroDePrecoBR(pb.preco !== undefined ? pb.preco : b.preco);
          return dirFactor * (va - vb);
        }
        if (cmsState.sortCol === "codigo") {
          return dirFactor * collator.compare(a.codNumero || a.codigo || "", b.codNumero || b.codigo || "");
        }
        if (cmsState.sortCol === "status") {
          const sa = statusTextMap[pa.estoqueStatus || a.estoqueStatus || "disponivel"] || "";
          const sb = statusTextMap[pb.estoqueStatus || b.estoqueStatus || "disponivel"] || "";
          return dirFactor * collator.compare(sa, sb);
        }
        return dirFactor * collator.compare(a.nomeLimpo || a.corNome || a.nome || "", b.nomeLimpo || b.corNome || b.nome || "");
      });

      const totalItens = ordenados.length;
      const totalBaseCat = skusCategoria.length;
      if (resultado) {
        const labelUnid = isFilamentosTab ? (totalBaseCat === 1 ? "cor" : "cores") : (totalBaseCat === 1 ? "item" : "itens");
        resultado.textContent = buscaAtiva
          ? `${totalItens} ${totalItens === 1 ? "resultado" : "resultados"} para "${parsedBusca.raw}" em todo o catálogo (filamentos, impressoras, peças e serviços)`
          : `Mostrando ${totalItens} de ${totalBaseCat} ${labelUnid}`;
      }

      const porPagina = cmsState.porPaginaSkus || 50;
      const totalPaginas = Math.max(1, Math.ceil(totalItens / porPagina));
      if (cmsState.paginaSkus > totalPaginas) cmsState.paginaSkus = totalPaginas;
      if (cmsState.paginaSkus < 1) cmsState.paginaSkus = 1;

      if (totalItens === 0) {
        grid.innerHTML = `
          <div class="cms-section-card" style="text-align:center; padding:36px 20px; color:#64748b;">
            <strong style="display:block; color:#0f172a; margin-bottom:6px;">Nenhum item encontrado</strong>
            <span>Tente outro termo ou limpe os filtros ativos.</span>
          </div>`;
        if (pagBar) pagBar.style.display = "none";
        atualizarBarraLoteCatalogoCms();
        return;
      }

      const inicioIdx = (cmsState.paginaSkus - 1) * porPagina;
      const paginaItens = ordenados.slice(inicioIdx, inicioIdx + porPagina);
      const todosPaginaSelecionados = paginaItens.every((s) => cmsState.selectedKeys.has(obterChaveItemCatalogoCms(s)));
      const sortAttr = (col) => (cmsState.sortCol === col ? `aria-sort="${cmsState.sortDir}"` : "");

      grid.innerHTML = `
        <div id="cms-table-sort-status" role="status" class="sr-only-live"></div>
        <div tabindex="0" role="region" aria-label="Lista de produtos e cores" class="cms-table-wrapper">
          <table class="cms-catalog-table" id="cms-skus-table">
            <caption>Lista plana do catálogo</caption>
            <thead>
              <tr>
                <th scope="col" style="width:36px;"><input type="checkbox" id="cms-skus-select-page" class="cms-row-checkbox" ${todosPaginaSelecionados ? "checked" : ""} aria-label="Selecionar itens desta página" /></th>
                <th scope="col" ${sortAttr("cor")}><button type="button" class="cms-sort-btn" data-sort-col="cor">${isFilamentosTab ? "Cor" : "Produto"}</button></th>
                <th scope="col">${isFilamentosTab ? "Marca · Tipo" : "Marca"}</th>
                <th scope="col" ${sortAttr("codigo")}><button type="button" class="cms-sort-btn" data-sort-col="codigo">Código</button></th>
                <th scope="col">Peso</th>
                <th scope="col" data-type="number" ${sortAttr("preco")}><button type="button" class="cms-sort-btn" data-sort-col="preco">Preço</button></th>
                <th scope="col" ${sortAttr("status")}><button type="button" class="cms-sort-btn" data-sort-col="status">Status</button></th>
                <th scope="col" style="text-align:right;">Ações</th>
              </tr>
            </thead>
            <tbody>
              ${paginaItens.map((sku) => {
        const key = obterChaveItemCatalogoCms(sku);
        const pending = cmsState.pendingEdits.get(key) || {};
        const statusEst = pending.estoqueStatus || sku.estoqueStatus || "disponivel";
        const precoExib = pending.preco !== undefined ? pending.preco : (sku.preco || "Sob consulta");
        const checked = cmsState.selectedKeys.has(key);
        const isDirty = cmsState.pendingEdits.has(key);
        const isBambu = sku.marca === "Bambu Lab";
        const tagTexto = sku.tipo === "cor"
          ? `${sku.marca} · ${sku.tipoMaterial}${sku.formatoBambu === "refil" ? " (Refil)" : ""}`
          : sku.marca;

        return `
                  <tr class="${isDirty ? "is-pending-edit" : ""}">
                    <td>
                      <input type="checkbox" class="cms-row-checkbox" data-cms-select-key="${escaparHtml(key)}" ${checked ? "checked" : ""} aria-label="Selecionar ${escaparHtml(sku.nomeLimpo || sku.nome)}" />
                    </td>
                    <td data-label="${isFilamentosTab ? "Cor" : "Produto"}">
                      <div style="display:flex; align-items:center; gap:10px; min-width:0;">
                        ${sku.corHex
            ? `<span class="cms-color-dot" style="background:${escaparHtml(sku.corHex)}; width:14px; height:14px; flex-shrink:0;"></span>`
            : ""}
                        <img src="${escaparHtml(sku.imagem || "assets/produtos/pla-maxprint.jpg")}" alt="" class="cms-model-thumb" style="width:34px; height:34px; flex-shrink:0;" loading="lazy" onerror="this.onerror=null; this.src='assets/produtos/pla-maxprint.jpg';" />
                        <div style="min-width:0;">
                          <div style="font-weight:700; color:#0f172a; line-height:1.25;">${escaparHtml(sku.nomeLimpo || sku.nome)}</div>
                        </div>
                      </div>
                    </td>
                    <td data-label="${isFilamentosTab ? "Marca · Tipo" : "Marca"}">
                      <span class="cms-sku-tag-pill ${isBambu ? "is-bambu" : ""}">${escaparHtml(tagTexto)}</span>
                    </td>
                    <td data-label="Código" style="font-family:ui-monospace, monospace; font-size:0.8rem; color:#475569; white-space:nowrap;">
                      ${escaparHtml(sku.codigo || "—")}${codigoRepetido(sku.codNumero)}
                    </td>
                    <td data-label="Peso" style="font-size:0.82rem; color:#475569; white-space:nowrap;">
                      ${escaparHtml(sku.peso || "—")}
                    </td>
                    <td data-label="Preço" style="font-weight:700; font-variant-numeric:tabular-nums; white-space:nowrap;">
                      <button type="button" class="cms-price-edit-btn" data-cms-price-key="${escaparHtml(key)}" title="Clique para mudar o preço" aria-label="Mudar preço de ${escaparHtml(sku.nomeLimpo || sku.nome)} (${escaparHtml(precoExib)})">
                        ${escaparHtml(precoExib)}<span class="cms-price-edit-ico" aria-hidden="true">✎</span>
                      </button>
                      ${isDirty ? `<span class="cms-pending-tag">Alterado</span>` : ""}
                    </td>
                    <td data-label="Status">
                      <select class="cms-quick-stock-select stock-${escaparHtml(statusEst)}"
                        data-cms-quick-stock="${escaparHtml(sku.id)}"
                        data-cms-stock-tipo="${escaparHtml(sku.tipo)}"
                        data-cms-chave-paleta="${escaparHtml(sku.chavePaleta || "")}"
                        data-cms-cor-idx="${sku.corIndex !== null && sku.corIndex !== undefined ? sku.corIndex : ""}"
                        aria-label="Status de ${escaparHtml(sku.nomeLimpo || sku.nome)}">
                        <option value="disponivel" ${statusEst === "disponivel" ? "selected" : ""}>Disponível</option>
                        <option value="poucas_unidades" ${statusEst === "poucas_unidades" ? "selected" : ""}>Poucas unidades</option>
                        <option value="esgotado" ${statusEst === "esgotado" ? "selected" : ""}>Esgotado</option>
                      </select>
                    </td>
                    <td data-label="Ações" style="text-align:right; white-space:nowrap;">
                      <button type="button" class="cms-btn-row-edit" data-cms-edit-id="${escaparHtml(sku.produtoId)}" data-cms-focus-cor="${sku.corIndex !== null && sku.corIndex !== undefined ? sku.corIndex : ""}">Editar</button>
                    </td>
                  </tr>
                `;
      }).join("")}
            </tbody>
          </table>
        </div>
      `;

      if (pagBar) {
        pagBar.style.display = totalItens > porPagina ? "flex" : "none";
        const fimIdx = Math.min(totalItens, inicioIdx + paginaItens.length);
        pagBar.innerHTML = `
          <span>Mostrando <strong>${inicioIdx + 1}–${fimIdx}</strong> de <strong>${totalItens}</strong></span>
          <div class="cms-pagination-btns">
            <button type="button" class="btn-cms-secondary" id="btn-cms-page-prev" ${cmsState.paginaSkus <= 1 ? "disabled" : ""}>Anterior</button>
            <span>Página ${cmsState.paginaSkus} de ${totalPaginas}</span>
            <button type="button" class="btn-cms-secondary" id="btn-cms-page-next" ${cmsState.paginaSkus >= totalPaginas ? "disabled" : ""}>Próxima</button>
          </div>
        `;
        document.getElementById("btn-cms-page-prev")?.addEventListener("click", () => {
          if (cmsState.paginaSkus > 1) { cmsState.paginaSkus--; renderizarListaProdutosCms(); }
        });
        document.getElementById("btn-cms-page-next")?.addEventListener("click", () => {
          if (cmsState.paginaSkus < totalPaginas) { cmsState.paginaSkus++; renderizarListaProdutosCms(); }
        });
      }

      grid.querySelector("#cms-skus-select-page")?.addEventListener("change", (e) => {
        const marcar = e.target.checked;
        paginaItens.forEach((s) => {
          const k = obterChaveItemCatalogoCms(s);
          if (marcar) cmsState.selectedKeys.add(k);
          else cmsState.selectedKeys.delete(k);
        });
        renderizarListaProdutosCms();
      });

      grid.querySelectorAll("[data-sort-col]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const col = btn.dataset.sortCol;
          if (cmsState.sortCol === col) {
            cmsState.sortDir = cmsState.sortDir === "ascending" ? "descending" : "ascending";
          } else {
            cmsState.sortCol = col;
            cmsState.sortDir = "ascending";
          }
          cmsState.paginaSkus = 1;
          renderizarListaProdutosCms();
        });
      });

      grid.querySelectorAll("[data-cms-select-key]").forEach((cb) => {
        cb.addEventListener("change", () => {
          const k = cb.dataset.cmsSelectKey;
          if (cb.checked) cmsState.selectedKeys.add(k);
          else cmsState.selectedKeys.delete(k);
          atualizarBarraLoteCatalogoCms();
        });
      });

      atualizarBarraLoteCatalogoCms();
    } else if (isSkusMode) {
      // -------------------------------------------------------------
      // FALLBACK LEGADO (MODAL CMS EM index.html)
      // -------------------------------------------------------------
      const todosSkus = gerarListaSkusCms();
      const filtrados = todosSkus.filter((item) => {
        if (cmsState.categoriaFiltro !== "todos" && item.categoria !== cmsState.categoriaFiltro) {
          return false;
        }
        const st = item.estoqueStatus || "disponivel";
        if (cmsState.estoqueFiltro && cmsState.estoqueFiltro !== "todos" && st !== cmsState.estoqueFiltro) {
          return false;
        }
        if (termo) {
          const texto = normalizarTextoBusca(`${item.nome || ""} ${item.modeloNome || ""} ${item.corNome || ""} ${item.codigo || ""} ${item.marca || ""} ${item.id || ""}`);
          const termos = normalizarTextoBusca(termo).split(/\s+/).filter(Boolean);
          const casou = termos.every((t) => texto.includes(t));
          if (!casou) return false;
        }
        return true;
      });

      if (filtrados.length === 0) {
        grid.innerHTML = `<div style="padding:48px 24px; text-align:center; color:#64748b; grid-column:1/-1; background:#ffffff; border-radius:14px; border:1.5px dashed #cbd5e1;">
          <strong style="color:#0f172a; font-size:1rem;">Nenhum SKU encontrado para este filtro.</strong>
          <p style="font-size:0.82rem; margin:6px 0 0;">Tente buscar por código (ex: 137), nome da cor ou altere a categoria selecionada.</p>
        </div>`;
        return;
      }

      grid.innerHTML = filtrados
        .map((sku) => {
          const statusEst = sku.estoqueStatus || "disponivel";
          const brandClass = (sku.marca || "").toLowerCase().includes("bambu")
            ? "brand-bambu"
            : (sku.marca || "").toLowerCase().includes("max") || (sku.marca || "").toLowerCase().includes("master")
              ? "brand-maxprint"
              : "brand-sj";

          return `
            <div class="cms-sku-item-card">
              <div class="cms-sku-card-thumb">
                <img src="${escaparHtml(sku.imagem || 'assets/produtos/pla-maxprint.jpg')}" alt="${escaparHtml(sku.nome)}" loading="lazy" onerror="this.onerror=null; this.src='assets/produtos/pla-maxprint.jpg';" />
                <span class="cms-sku-code-tag">${escaparHtml(sku.codigo || 'SKU')}</span>
                ${sku.corHex ? `<span style="position:absolute; bottom:6px; right:6px; width:18px; height:18px; border-radius:50%; background:${escaparHtml(sku.corHex)}; border:2px solid #ffffff; box-shadow:0 0 0 1px rgba(0,0,0,0.25);" title="Cor: ${escaparHtml(sku.corNome || '')}"></span>` : ''}
              </div>

              <div>
                <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; margin-bottom:3px;">
                  <span class="cms-prod-brand-tag ${brandClass}">${escaparHtml(sku.marca || 'Loja SJ')}</span>
                  <span style="font-size:0.68rem; font-weight:700; color:#64748b;">${escaparHtml(nomesCat[sku.categoria] || sku.categoria)}</span>
                </div>
                <strong style="font-size:0.86rem; font-weight:800; color:#0f172a; display:block; line-height:1.25; margin-bottom:2px;">${escaparHtml(sku.nome)}</strong>
                <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; margin:4px 0;">
                  <span class="cms-prod-price-badge">${escaparHtml(sku.preco || 'Sob consulta')}</span>
                  ${sku.corNome ? `<span style="font-size:0.7rem; font-weight:700; color:#475569; background:#f1f5f9; padding:1px 6px; border-radius:4px;">${escaparHtml(sku.corNome)}</span>` : ''}
                </div>
              </div>

              <div style="margin-top:2px;">
                <select class="cms-quick-stock-select stock-${statusEst}"
                  data-cms-quick-stock="${escaparHtml(sku.id)}"
                  data-cms-stock-tipo="${escaparHtml(sku.tipo)}"
                  data-cms-chave-paleta="${escaparHtml(sku.chavePaleta || '')}"
                  data-cms-cor-idx="${sku.corIndex !== null && sku.corIndex !== undefined ? sku.corIndex : ''}"
                  title="Alterar estoque desta cor/SKU individual">
                  <option value="disponivel" ${statusEst === "disponivel" ? "selected" : ""}>Disponível</option>
                  <option value="poucas_unidades" ${statusEst === "poucas_unidades" ? "selected" : ""}>Poucas unidades</option>
                  <option value="esgotado" ${statusEst === "esgotado" ? "selected" : ""}>Esgotado</option>
                </select>
              </div>

              <div class="cms-prod-card-actions">
                <button type="button" class="btn-cms-edit-item" data-cms-edit-id="${escaparHtml(sku.produtoId)}" title="Editar modelo e todas as cores">
                  Editar Produto
                </button>
                <button type="button" class="btn-cms-qr-item" data-cms-qr-payload="${escaparHtml(sku.qrPayload)}" data-cms-qr-title="${escaparHtml(sku.nome)}" title="Imprimir etiqueta com QR Code deste SKU">
                  QR
                </button>
              </div>
            </div>
          `;
        })
        .join("");

    } else {
      const filtrados = catalogo.filter((item) => {
        if (cmsState.categoriaFiltro !== "todos" && item.categoria !== cmsState.categoriaFiltro) {
          return false;
        }
        const st = item.estoqueStatus || "disponivel";
        if (cmsState.estoqueFiltro && cmsState.estoqueFiltro !== "todos" && st !== cmsState.estoqueFiltro) {
          return false;
        }
        if (termo) {
          const chavePaleta = item.tipoFilamento ? mapearChavePaletaSiteData(item.usaCoresDinamicas) : null;
          const paletaCores = chavePaleta && Array.isArray(window.SITE_DATA[chavePaleta]) ? window.SITE_DATA[chavePaleta] : null;
          const coresTexto = paletaCores ? paletaCores.map((c) => `${c.nome || ''} ${c.cod || ''}`).join(" ") : "";
          const texto = normalizarTextoBusca(`${item.nome || ""} ${item.subtitulo || ""} ${item.marca || ""} ${item.id || ""} ${coresTexto}`);
          const termos = normalizarTextoBusca(termo).split(/\s+/).filter(Boolean);
          const casou = termos.every((t) => texto.includes(t));
          if (!casou) return false;
        }
        return true;
      });

      if (filtrados.length === 0) {
        grid.innerHTML = `<div style="padding:48px 24px; text-align:center; color:#64748b; grid-column:1/-1; background:#ffffff; border-radius:14px; border:1.5px dashed #cbd5e1;">
          <strong style="color:#0f172a; font-size:1rem;">Nenhum produto encontrado para este filtro.</strong>
          <p style="font-size:0.82rem; margin:6px 0 0;">Tente outro termo de busca ou altere a categoria acima.</p>
        </div>`;
        return;
      }

      grid.innerHTML = filtrados
        .map((p) => {
          const chavePaleta = p.tipoFilamento ? mapearChavePaletaSiteData(p.usaCoresDinamicas) : null;
          const paletaCores = chavePaleta && Array.isArray(window.SITE_DATA[chavePaleta]) ? window.SITE_DATA[chavePaleta] : null;
          const qtdCores = paletaCores ? paletaCores.length : 0;
          const statusEst = p.estoqueStatus || "disponivel";

          const brandClass = (p.marca || "").toLowerCase().includes("bambu")
            ? "brand-bambu"
            : (p.marca || "").toLowerCase().includes("max") || (p.marca || "").toLowerCase().includes("master")
              ? "brand-maxprint"
              : "brand-sj";

          let swatchesHtml = "";
          if (qtdCores > 0 && paletaCores) {
            const amostra = paletaCores.slice(0, 6);
            const restantes = qtdCores - amostra.length;
            swatchesHtml = `
              <div class="cms-colors-swatch-row" title="Clique para gerenciar a paleta de cores deste filamento">
                ${amostra
                .map(
                  (c) => `
                      <span class="cms-color-mini-dot"
                        style="background:${escaparHtml(c.hex || '#ccc')};"
                        title="${escaparHtml(c.nome)} (${escaparHtml(c.cod ? 'CÓD. ' + c.cod : '')})"
                        data-cms-open-color="${escaparHtml(p.id)}"></span>
                    `
                )
                .join("")}
                ${restantes > 0 ? `<span class="cms-colors-more-chip" data-cms-open-color="${escaparHtml(p.id)}" title="Ver todas as ${qtdCores} cores">+${restantes} cores</span>` : ""}
              </div>
            `;
          }

          return `
            <div class="cms-product-item-card">
              <div class="cms-prod-card-top-bar">
                <span class="cms-prod-brand-tag ${brandClass}">${escaparHtml(p.marca || "Loja SJ 3D")}</span>
                <span style="font-size:0.7rem; font-weight:700; color:#64748b;">${escaparHtml(nomesCat[p.categoria] || p.categoria)}</span>
              </div>

              <div class="cms-prod-card-thumb">
                <img src="${escaparHtml(p.imagem || (paletaCores && paletaCores[0] && paletaCores[0].imgCatalogo) || "assets/produtos/pla-maxprint.jpg")}"
                     alt="${escaparHtml(p.nome)}"
                     loading="lazy"
                     onerror="this.onerror=null; this.src='assets/produtos/pla-maxprint.jpg';" />
                ${qtdCores > 0 ? `<span class="cms-prod-card-floating-badge">${qtdCores} Cores</span>` : ""}
              </div>

              <div class="cms-prod-card-body">
                <strong>${escaparHtml(p.nome)}</strong>
                <p>${escaparHtml(p.subtitulo || "")}</p>
                ${swatchesHtml}
                <div class="cms-prod-card-meta">
                  <span class="cms-prod-price-badge">${escaparHtml(p.precoVista || "Sob consulta")}</span>
                  ${qtdCores > 0 ? `<span class="cms-prod-colors-badge">${qtdCores} cores</span>` : `<span style="font-size:0.72rem; color:#64748b;">${escaparHtml(p.precoParcelado || "Pronta entrega")}</span>`}
                </div>
                <div style="margin-top:8px;">
                  <select class="cms-quick-stock-select stock-${statusEst}" data-cms-quick-stock="${escaparHtml(p.id)}" data-cms-stock-tipo="produto" title="Alterar status de estoque deste produto">
                    <option value="disponivel" ${statusEst === "disponivel" ? "selected" : ""}>Disponível</option>
                    <option value="poucas_unidades" ${statusEst === "poucas_unidades" ? "selected" : ""}>Poucas unidades</option>
                    <option value="esgotado" ${statusEst === "esgotado" ? "selected" : ""}>Esgotado</option>
                  </select>
                </div>
              </div>

              <div class="cms-prod-card-actions">
                <button type="button" class="btn-cms-edit-item" data-cms-edit-id="${escaparHtml(p.id)}">
                  ${qtdCores > 0 ? "Editar Preço & Cores" : "Editar Produto"}
                </button>
                <button type="button" class="btn-cms-qr-item" data-cms-qr-prod-id="${escaparHtml(p.id)}" title="Imprimir etiquetas de QR Code deste produto">QR</button>
                <button type="button" class="btn-cms-del-item" data-cms-del-id="${escaparHtml(p.id)}" title="Excluir produto do catálogo">Excluir</button>
              </div>
            </div>
          `;
        })
        .join("");
    }

    // Eventos da grade/lista dinâmica (troca rápida individual gravando direto em public.products com opção Desfazer)
    grid.querySelectorAll("[data-cms-quick-stock]").forEach((sel) => {
      sel.addEventListener("change", async (e) => {
        const id = sel.dataset.cmsQuickStock;
        const tipo = sel.dataset.cmsStockTipo || "produto";
        const novoStatus = e.target.value;

        sel.disabled = true;
        try {
          if (tipo === "cor") {
            const chavePaleta = sel.dataset.cmsChavePaleta;
            const corIdx = parseInt(sel.dataset.cmsCorIdx, 10);
            if (chavePaleta && Array.isArray(window.SITE_DATA[chavePaleta]) && window.SITE_DATA[chavePaleta][corIdx]) {
              const cor = window.SITE_DATA[chavePaleta][corIdx];
              const anterior = cor.estoqueStatus || "disponivel";
              cmsState.ultimoUndoSnapshot = {
                entries: [{ tipo: "cor", chavePaleta, corIdx, estoqueStatus: anterior, preco: cor.preco, valor: cor.valor }]
              };
              cor.estoqueStatus = novoStatus;
              sel.className = `cms-quick-stock-select stock-${novoStatus}`;
              if (window.SJ_DB && window.SJ_DB.catalogo) {
                if (typeof window.SJ_DB.catalogo.atualizarEstoqueCor === "function") {
                  await window.SJ_DB.catalogo.atualizarEstoqueCor(chavePaleta, corIdx, novoStatus);
                } else {
                  await window.SJ_DB.catalogo.salvarPaletaCores(chavePaleta, window.SITE_DATA[chavePaleta]);
                }
              }
              atualizarContadoresEstoqueKpiCms();
              atualizarSiteAposEdicaoCms();
              if (cmsState.abaAtiva === "inicio") renderizarPainelInicioCms();
              const nuvemOkCor = window.SJ_DB?.catalogo?.ultimoStatusNuvem?.nuvemOk;
              if (nuvemOkCor) {
                mostrarToast(`Estoque de <strong>"${escaparHtml(cor.nome)}"</strong> alterado para <strong>${statusTextMap[novoStatus] || novoStatus}</strong>.`, "success", {
                  acaoTexto: "Desfazer",
                  duracao: 8000,
                  onClick: desfazerUltimaAlteracaoCatalogoCms
                });
              } else {
                mostrarToast(`Erro ao gravar no Supabase: ${escaparHtml(window.SJ_DB?.catalogo?.ultimoStatusNuvem?.erro || "verifique sua sessão.")}`, "warning");
              }
            }
          } else {
            const prod = (window.SITE_DATA.catalogo || []).find((i) => i.id === id);
            if (!prod) return;
            const anterior = prod.estoqueStatus || "disponivel";
            cmsState.ultimoUndoSnapshot = {
              entries: [{ tipo: "produto", produtoId: prod.id, estoqueStatus: anterior, precoVista: prod.precoVista, precoVistaValor: prod.precoVistaValor }]
            };
            prod.estoqueStatus = novoStatus;
            sel.className = `cms-quick-stock-select stock-${novoStatus}`;
            if (window.SJ_DB && window.SJ_DB.catalogo) {
              await window.SJ_DB.catalogo.salvarProduto(prod);
            }
            atualizarContadoresEstoqueKpiCms();
            atualizarSiteAposEdicaoCms();
            if (cmsState.abaAtiva === "inicio") renderizarPainelInicioCms();
            const nuvemOkProd = window.SJ_DB?.catalogo?.ultimoStatusNuvem?.nuvemOk;
            if (nuvemOkProd) {
              mostrarToast(`Estoque de <strong>"${escaparHtml(prod.nome)}"</strong> alterado para <strong>${statusTextMap[novoStatus] || novoStatus}</strong>.`, "success", {
                acaoTexto: "Desfazer",
                duracao: 8000,
                onClick: desfazerUltimaAlteracaoCatalogoCms
              });
            } else {
              mostrarToast(`Erro ao gravar no Supabase: ${escaparHtml(window.SJ_DB?.catalogo?.ultimoStatusNuvem?.erro || "verifique sua sessão.")}`, "warning");
            }
          }
        } finally {
          sel.disabled = false;
        }
      });
    });

    // Preço editável direto na tabela: Enter ou sair do campo salva; Esc cancela
    grid.querySelectorAll("[data-cms-price-key]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.cmsPriceKey;
        const info = obterItemCatalogoPorKeyCms(key);
        if (!info) return;
        const input = document.createElement("input");
        input.type = "text";
        input.inputMode = "decimal";
        input.className = "cms-price-edit-input";
        input.value = info.precoTexto || "";
        input.setAttribute("aria-label", `Novo preço de ${info.corNome || info.nome}`);
        btn.replaceWith(input);
        input.focus();
        input.select();

        let finalizado = false;
        const finalizar = async (salvar) => {
          if (finalizado) return;
          finalizado = true;
          const num = extrairNumeroDePrecoBR(input.value);
          if (!salvar || !(num > 0) || num === Number(info.precoNum)) {
            if (salvar && !(num > 0) && input.value.trim()) {
              mostrarToast("Preço inválido. Use o formato 59,90.", "warning");
            }
            renderizarListaProdutosCms();
            return;
          }
          input.disabled = true;
          cmsState.pendingEdits.set(key, {
            ...(cmsState.pendingEdits.get(key) || {}),
            preco: textoPrecoPadraoCms(num),
            valor: num
          });
          await executarPersistenciaLoteCatalogoCms();
        };
        input.addEventListener("keydown", (ev) => {
          if (ev.key === "Enter") { ev.preventDefault(); finalizar(true); }
          else if (ev.key === "Escape") { ev.preventDefault(); finalizar(false); }
        });
        input.addEventListener("blur", () => finalizar(true));
      });
    });

    grid.querySelectorAll("[data-cms-edit-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const corRaw = btn.dataset.cmsFocusCor;
        const corIdx = corRaw !== undefined && corRaw !== "" ? parseInt(corRaw, 10) : null;
        abrirEditorProdutoCms(btn.dataset.cmsEditId, isNaN(corIdx) ? null : corIdx);
      });
    });

    grid.querySelectorAll("[data-cms-open-color]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        abrirEditorProdutoCms(el.dataset.cmsOpenColor);
      });
    });

    grid.querySelectorAll("[data-cms-qr-prod-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pId = btn.dataset.cmsQrProdId;
        const prod = (window.SITE_DATA.catalogo || []).find((i) => i.id === pId);
        if (!prod) return;
        const chavePaleta = prod.tipoFilamento ? mapearChavePaletaSiteData(prod.usaCoresDinamicas) : null;
        if (chavePaleta && Array.isArray(window.SITE_DATA[chavePaleta])) {
          imprimirCartelaQrCodes(
            window.SITE_DATA[chavePaleta].map((c) => ({
              id: `${prod.id}-${c.cod}`,
              nome: `${prod.nome} (${c.nome})`,
              codigo: c.cod ? `CÓD. ${c.cod}` : prod.id,
              preco: c.preco || prod.precoVista,
              qrPayload: `SJ3D:FIL:${prod.id}:${c.cod || c.nome}`
            }))
          );
        } else {
          imprimirCartelaQrCodes([
            {
              id: prod.id,
              nome: prod.nome,
              codigo: prod.id,
              preco: prod.precoVista,
              qrPayload: `SJ3D:PROD:${prod.id}`
            }
          ]);
        }
      });
    });

    grid.querySelectorAll("[data-cms-qr-payload]").forEach((btn) => {
      btn.addEventListener("click", () => {
        imprimirCartelaQrCodes([
          {
            id: "sku-quick",
            nome: btn.dataset.cmsQrTitle || "SKU Loja SJ 3D",
            codigo: "SKU",
            preco: "Sob consulta",
            qrPayload: btn.dataset.cmsQrPayload
          }
        ]);
      });
    });

    grid.querySelectorAll("[data-cms-del-id]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.dataset.cmsDelId;
        const prod = (window.SITE_DATA.catalogo || []).find((i) => i.id === id);
        if (!prod) return;
        if (confirm(`Tem certeza que deseja excluir o produto "${prod.nome}" do catálogo?`)) {
          btn.disabled = true;
          let res = { ok: true, nuvem: false };
          try {
            if (window.SJ_DB && window.SJ_DB.catalogo) {
              res = await window.SJ_DB.catalogo.excluirProduto(id);
            } else {
              window.SITE_DATA.catalogo = window.SITE_DATA.catalogo.filter((i) => i.id !== id);
            }
          } finally {
            btn.disabled = false;
          }
          renderizarListaProdutosCms();
          atualizarSiteAposEdicaoCms();
          if (res && res.nuvem) {
            mostrarToast(`Produto <strong>${escaparHtml(prod.nome)}</strong> excluído do catálogo.`, "success");
          } else {
            mostrarToast(`Produto removido localmente, aviso na nuvem: ${escaparHtml(res?.erro || "verifique o Supabase")}`, "warning");
          }
        }
      });
    });
  }

  function renderizarLinhasFichaTecnicaCms(fichaObj = {}) {
    const container = document.getElementById("cms-specs-list");
    if (!container) return;
    const entries = Object.entries(fichaObj);
    if (entries.length === 0) {
      entries.push(["Garantia", "Garantia Oficial Loja SJ 3D Umuarama"]);
    }

    container.innerHTML = entries
      .map(
        ([chave, valor], idx) => `
          <div class="cms-spec-row" data-spec-idx="${idx}">
            <input type="text" class="cms-spec-key" placeholder="Característica (ex: Volume de Impressão)" value="${String(chave).replace(/"/g, "&quot;")}" />
            <input type="text" class="cms-spec-val" placeholder="Descrição / Valor (ex: 256 × 256 × 256 mm³)" value="${String(valor).replace(/"/g, "&quot;")}" />
            <button type="button" class="btn-cms-remove-row" data-remove-spec="${idx}" title="Remover linha">&times;</button>
          </div>
        `
      )
      .join("");

    container.querySelectorAll("[data-remove-spec]").forEach((btn) => {
      btn.addEventListener("click", () => {
        btn.closest(".cms-spec-row")?.remove();
      });
    });
  }

  function renderizarListaCoresFilamentoCms(focoCorIdx = null) {
    const container = document.getElementById("cms-filament-colors-list");
    if (!container) return;

    const countEl = document.getElementById("cms-drawer-colors-count");
    if (countEl) {
      const n = (cmsState.coresTempEditando || []).length;
      countEl.textContent = n === 1 ? "1 cor" : `${n} cores`;
    }

    if (!cmsState.coresTempEditando || cmsState.coresTempEditando.length === 0) {
      container.innerHTML = `<div style="padding:14px; color:var(--text-muted); font-size:0.82rem;">Nenhuma cor cadastrada nesta paleta.</div>`;
      return;
    }

    container.innerHTML = cmsState.coresTempEditando
      .map(
        (c, idx) => {
          const stCor = c.estoqueStatus || "disponivel";
          const isFoco = focoCorIdx !== null && Number(focoCorIdx) === idx;
          return `
          <div class="cms-color-edit-row" data-color-row-idx="${idx}" ${isFoco ? `style="border:1.5px solid #F04E23; background:#fff7ed;"` : ""}>
            <input type="color" class="cms-color-hex-picker" data-c-field="hex" data-c-idx="${idx}" value="${(c.hex && c.hex.startsWith("#") && c.hex.length === 7) ? c.hex : "#F04E23"}" title="Escolher tom da cor" />
            <div class="cms-color-thumb-mini">
              <img src="${c.imgCatalogo || "assets/produtos/pla-maxprint.jpg"}" alt="${escaparHtml(c.nome)}" id="cms-c-thumb-${idx}" />
            </div>
            <input type="text" class="cms-c-input-name" data-c-field="nome" data-c-idx="${idx}" value="${String(c.nome || "").replace(/"/g, "&quot;")}" placeholder="Nome da Cor (ex: Preto 1kg)" />
            <input type="text" class="cms-c-input-cod" data-c-field="cod" data-c-idx="${idx}" value="${String(c.cod || "").replace(/"/g, "&quot;")}" placeholder="CÓD." title="Código no Catálogo" />
            <input type="text" class="cms-c-input-price" data-c-field="preco" data-c-idx="${idx}" value="${String(c.preco || "R$ 84,90").replace(/"/g, "&quot;")}" placeholder="Preço (R$)" />
            <select class="cms-c-input-stock stock-${stCor}" data-c-field="estoqueStatus" data-c-idx="${idx}" title="Disponibilidade desta cor">
              <option value="disponivel" ${stCor === "disponivel" ? "selected" : ""}>Disponível</option>
              <option value="poucas_unidades" ${stCor === "poucas_unidades" ? "selected" : ""}>Poucas unid.</option>
              <option value="esgotado" ${stCor === "esgotado" ? "selected" : ""}>Esgotado</option>
            </select>
            <input type="text" class="cms-c-input-img" data-c-field="imgCatalogo" data-c-idx="${idx}" value="${String(c.imgCatalogo || "").replace(/"/g, "&quot;")}" placeholder="URL/Caminho da Foto" />
            <label class="btn-cms-color-upload" title="Enviar nova foto para esta cor">
              Foto
              <input type="file" accept="image/*" data-c-upload-idx="${idx}" style="display:none;" />
            </label>
            <button type="button" class="btn-cms-remove-row" data-c-del-idx="${idx}" title="Remover esta cor">&times;</button>
          </div>
        `;
        }
      )
      .join("");

    // Sincroniza alterações nos inputs e selects de cada cor
    container.querySelectorAll("[data-c-field]").forEach((inp) => {
      const evtName = inp.tagName === "SELECT" ? "change" : "input";
      inp.addEventListener(evtName, (e) => {
        const idx = Number(inp.dataset.cIdx);
        const field = inp.dataset.cField;
        if (!cmsState.coresTempEditando[idx]) return;
        cmsState.coresTempEditando[idx][field] = e.target.value;
        if (field === "estoqueStatus") {
          inp.className = `cms-c-input-stock stock-${e.target.value}`;
        }
        if (field === "preco") {
          const valNum = extrairNumeroDePrecoBR(e.target.value);
          if (valNum > 0) cmsState.coresTempEditando[idx].valor = valNum;
        }
        if (field === "imgCatalogo") {
          cmsState.coresTempEditando[idx].usaFotoCatalogoDireta = true;
          const thumb = document.getElementById(`cms-c-thumb-${idx}`);
          if (thumb && e.target.value) thumb.src = e.target.value;
        }
      });
    });

    // Upload de foto para uma cor específica
    container.querySelectorAll("[data-c-upload-idx]").forEach((fileInp) => {
      fileInp.addEventListener("change", async (e) => {
        const idx = Number(fileInp.dataset.cUploadIdx);
        const file = e.target.files && e.target.files[0];
        if (!file || !cmsState.coresTempEditando[idx]) return;
        try {
          const dataUrl = await comprimirImagemUpload(file, 750, 0.82);
          cmsState.coresTempEditando[idx].imgCatalogo = dataUrl;
          cmsState.coresTempEditando[idx].usaFotoCatalogoDireta = true;
          renderizarListaCoresFilamentoCms();
        } catch (_) { }
      });
    });

    // Excluir uma cor específica
    container.querySelectorAll("[data-c-del-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.cDelIdx);
        cmsState.coresTempEditando.splice(idx, 1);
        renderizarListaCoresFilamentoCms();
      });
    });

    if (focoCorIdx !== null) {
      const targetRow = container.querySelector(`[data-color-row-idx="${Number(focoCorIdx)}"]`);
      targetRow?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  function configurarModoEdicaoCorCms(corIdx, produto, temPaleta) {
    cmsState.corFocoEditando = corIdx;
    const painel = document.getElementById("cms-color-focus-panel");
    const essenciais = document.getElementById("cms-prod-essentials");
    const precoLabel = document.getElementById("cms-prod-preco-label");
    const precoHint = document.getElementById("cms-prod-preco-hint");
    const precoVistaInput = document.getElementById("cms-prod-preco-vista");
    const badgeEl = document.getElementById("cms-editor-mode-badge");

    if (precoLabel) precoLabel.textContent = temPaleta ? "Preço do card da linha no site *" : "Preço exibido *";
    if (precoHint) precoHint.hidden = !temPaleta;
    cmsState.precoLinhaOriginal = precoVistaInput ? precoVistaInput.value : "";

    if (corIdx === null || !painel) {
      if (painel) painel.hidden = true;
      if (essenciais) essenciais.hidden = false;
      if (precoVistaInput) precoVistaInput.required = true;
      return;
    }

    const cor = cmsState.coresTempEditando[corIdx];
    const nomeCor = limparNomeCorPadraoCms(cor.nome, cmsState.chavePaletaEditando) || cor.nome || "Cor";
    painel.hidden = false;
    if (essenciais) essenciais.hidden = true;
    // Escondido não pode bloquear o envio do formulário
    if (precoVistaInput) precoVistaInput.required = false;
    if (badgeEl) badgeEl.textContent = `Editar cor: ${nomeCor}`;

    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
    setTxt("cms-cf-linha", produto?.nome || "");
    setTxt("cms-cf-titulo", cor.cod ? `${nomeCor} · Cód. ${cor.cod}` : nomeCor);
    setVal("cms-cf-preco", cor.preco || (Number(cor.valor) > 0 ? textoPrecoPadraoCms(Number(cor.valor)) : ""));
    setVal("cms-cf-estoque", cor.estoqueStatus || "disponivel");
    setVal("cms-cf-nome", cor.nome || "");
    setVal("cms-cf-cod", cor.cod || "");
    setVal("cms-cf-hex", (cor.hex && /^#[0-9a-f]{6}$/i.test(cor.hex)) ? cor.hex : "#F04E23");
    setVal("cms-cf-img", cor.imgCatalogo || "");
    const thumb = document.getElementById("cms-cf-thumb");
    if (thumb) thumb.src = cor.imgCatalogo || produto?.imagem || "assets/produtos/pla-maxprint.jpg";
    const dot = document.getElementById("cms-cf-dot");
    if (dot) dot.style.background = cor.hex || "#F04E23";

    setTimeout(() => document.getElementById("cms-cf-preco")?.focus(), 60);
  }

  // Liga os campos do painel "Editar cor" à cor em edição (uma vez só)
  function ligarPainelEdicaoCorCms() {
    const campos = [
      ["cms-cf-preco", "preco", "input"],
      ["cms-cf-estoque", "estoqueStatus", "change"],
      ["cms-cf-nome", "nome", "input"],
      ["cms-cf-cod", "cod", "input"],
      ["cms-cf-hex", "hex", "input"],
      ["cms-cf-img", "imgCatalogo", "input"]
    ];
    campos.forEach(([id, campo, evento]) => {
      document.getElementById(id)?.addEventListener(evento, (e) => {
        const idx = cmsState.corFocoEditando;
        if (idx === null || idx === undefined) return;
        const cor = cmsState.coresTempEditando[idx];
        if (!cor) return;
        const valor = e.target.value;
        cor[campo] = valor;
        if (campo === "preco") {
          const num = extrairNumeroDePrecoBR(valor);
          if (num > 0) cor.valor = num;
        }
        if (campo === "imgCatalogo") {
          cor.usaFotoCatalogoDireta = true;
          const thumb = document.getElementById("cms-cf-thumb");
          if (thumb && valor) thumb.src = valor;
        }
        if (campo === "hex") {
          const dot = document.getElementById("cms-cf-dot");
          if (dot) dot.style.background = valor;
        }
        // Mantém a lista "Cores desta linha" igual ao painel
        const espelho = document.querySelector(`#cms-filament-colors-list [data-c-field="${campo}"][data-c-idx="${idx}"]`);
        if (espelho && espelho !== e.target) espelho.value = valor;
      });
    });

    document.getElementById("btn-cms-show-line-fields")?.addEventListener("click", (e) => {
      const essenciais = document.getElementById("cms-prod-essentials");
      if (!essenciais) return;
      essenciais.hidden = !essenciais.hidden;
      const precoVistaInput = document.getElementById("cms-prod-preco-vista");
      if (precoVistaInput) precoVistaInput.required = !essenciais.hidden;
      e.currentTarget.textContent = essenciais.hidden ? "Editar dados da linha inteira" : "Ocultar dados da linha";
    });
  }

  // Normaliza o preço de todas as cores antes de salvar ("59,9" → "R$ 59,90" e valor numérico igual)
  function textoPrecoPadraoCms(num) {
    return "R$ " + Number(num || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function normalizarPrecosCoresCms(cores) {
    (cores || []).forEach((c) => {
      if (!c) return;
      const num = extrairNumeroDePrecoBR(c.preco);
      if (num > 0) {
        c.preco = textoPrecoPadraoCms(num);
        c.valor = num;
      } else if (Number(c.valor) > 0) {
        c.preco = textoPrecoPadraoCms(Number(c.valor));
      }
    });
  }

  function abrirEditorProdutoCms(produtoId = null, focoCorIdx = null) {
    const drawer = document.getElementById("cms-product-drawer");
    const listView = document.getElementById("cms-products-list-view");
    const editorView = document.getElementById("cms-product-editor-view");

    if (!drawer) {
      if (listView) listView.style.display = "none";
      if (editorView) editorView.style.display = "block";
    }

    const existente = produtoId
      ? (window.SITE_DATA.catalogo || []).find((p) => p.id === produtoId)
      : null;

    cmsState.produtoEditandoId = existente ? existente.id : null;

    const badgeEl = document.getElementById("cms-editor-mode-badge");
    if (badgeEl) {
      badgeEl.textContent = existente ? `Editar: ${existente.nome}` : "Novo produto";
    }

    const moreDetails = document.getElementById("cms-prod-more-options");
    if (moreDetails) moreDetails.open = false;

    const item = existente || {
      id: "prod-" + Date.now(),
      categoria: cmsState.categoriaFiltro !== "todos" ? cmsState.categoriaFiltro : "impressoras",
      marca: "Loja SJ 3D",
      nome: "",
      subtitulo: "",
      precoVista: "R$ 104,90",
      precoVistaValor: 104.90,
      precoParcelado: "",
      tagDestaque: "",
      imagem: "assets/produtos/impressora-a1_mini.jpg",
      select1Opcoes: ["À Vista", "Parcelado"],
      select2Opcoes: ["Padrão"],
      botaoTexto: "Adicionar ao Pedido",
      fichaTecnica: {
        "Marca": "Loja SJ 3D",
        "Disponibilidade": "Pronta Entrega em Umuarama - PR"
      }
    };

    document.getElementById("cms-prod-id").value = item.id;
    const codDisplayEl = document.getElementById("cms-prod-codigo-display");
    if (codDisplayEl) codDisplayEl.value = item.id;
    document.getElementById("cms-prod-nome").value = item.nome || "";
    document.getElementById("cms-prod-categoria").value = item.categoria || "impressoras";
    document.getElementById("cms-prod-subtitulo").value = item.subtitulo || "";
    document.getElementById("cms-prod-preco-vista").value = item.precoVista || "";
    document.getElementById("cms-prod-preco-valor").value =
      item.precoVistaValor !== undefined ? item.precoVistaValor : extrairNumeroDePrecoBR(item.precoVista);
    document.getElementById("cms-prod-marca").value =
      item.marca === "MaxPrint" ? "Masterprint" : item.marca || "";
    document.getElementById("cms-prod-preco-parcelado").value = item.precoParcelado || "";
    document.getElementById("cms-prod-tag").value = item.tagDestaque || "";
    const estoqueSelectEl = document.getElementById("cms-prod-estoque");
    if (estoqueSelectEl) {
      estoqueSelectEl.value = item.estoqueStatus || "disponivel";
    }
    document.getElementById("cms-prod-imagem").value = item.imagem || "";

    const previewImg = document.getElementById("cms-prod-img-preview");
    if (previewImg) {
      previewImg.src = item.imagem || "assets/produtos/impressora-a1_mini.jpg";
    }

    document.getElementById("cms-prod-select1").value = Array.isArray(item.select1Opcoes)
      ? item.select1Opcoes.join(", ")
      : "";
    document.getElementById("cms-prod-select2").value = Array.isArray(item.select2Opcoes)
      ? item.select2Opcoes.join(", ")
      : "";

    renderizarLinhasFichaTecnicaCms(item.fichaTecnica || {});

    // QR Code individual do produto no editor
    const qrWrap = document.getElementById("cms-editor-qr-preview");
    const qrText = document.getElementById("cms-editor-qr-code-text");
    const qrPayload = `SJ3D:PROD:${item.id}`;
    if (qrWrap) {
      renderizarQrCodeHtml(qrWrap, qrPayload, 64);
    }
    if (qrText) {
      qrText.textContent = qrPayload;
    }

    const btnPrintSingleQr = document.getElementById("btn-cms-print-single-qr");
    if (btnPrintSingleQr) {
      btnPrintSingleQr.onclick = () => {
        imprimirEtiquetaQrIndividual({
          id: item.id,
          nome: item.nome,
          codigo: item.id,
          preco: item.precoVista,
          imagem: item.imagem,
          marca: item.marca
        });
      };
    }

    // Se for um produto de filamento com paleta de cores, carrega o editor de cores
    const colorsBlock = document.getElementById("cms-filament-colors-block");
    const select2Wrap = document.getElementById("cms-prod-select2-wrap");
    const btnPrintColorsQr = document.getElementById("btn-cms-print-filament-colors-qr");
    const chavePaleta = item.tipoFilamento ? mapearChavePaletaSiteData(item.usaCoresDinamicas) : null;

    if (chavePaleta && Array.isArray(window.SITE_DATA[chavePaleta])) {
      cmsState.chavePaletaEditando = chavePaleta;
      cmsState.coresTempEditando = JSON.parse(JSON.stringify(window.SITE_DATA[chavePaleta]));
      if (colorsBlock) {
        colorsBlock.style.display = "block";
        if (colorsBlock.tagName === "DETAILS") {
          colorsBlock.open = focoCorIdx !== null;
        }
      }
      if (select2Wrap) select2Wrap.style.display = "none";
      if (btnPrintColorsQr) {
        btnPrintColorsQr.style.display = "inline-flex";
        btnPrintColorsQr.onclick = () => {
          imprimirCartelaQrCodes(cmsState.coresTempEditando.map(c => ({
            id: `${item.id}-${c.cod}`,
            nome: `${item.nome} (${c.nome})`,
            codigo: c.cod ? `CÓD. ${c.cod}` : item.id,
            preco: c.preco || item.precoVista,
            qrPayload: `SJ3D:FIL:${item.id}:${c.cod || c.nome}`
          })));
        };
      }
      renderizarListaCoresFilamentoCms(focoCorIdx);
    } else {
      cmsState.chavePaletaEditando = null;
      cmsState.coresTempEditando = [];
      if (colorsBlock) colorsBlock.style.display = "none";
      if (select2Wrap) select2Wrap.style.display = "flex";
      if (btnPrintColorsQr) btnPrintColorsQr.style.display = "none";
    }

    // "Editar" numa cor da tabela abre só os campos daquela cor (preço da cor = preço da tabela).
    // Os dados da linha inteira (preço do card, nome, foto da linha) ficam atrás de um botão.
    const corFocoValida = chavePaleta
      && focoCorIdx !== null
      && cmsState.coresTempEditando[Number(focoCorIdx)];
    configurarModoEdicaoCorCms(corFocoValida ? Number(focoCorIdx) : null, item, Boolean(chavePaleta));
    if (corFocoValida && colorsBlock && colorsBlock.tagName === "DETAILS") {
      colorsBlock.open = false;
    }

    if (drawer) {
      if (typeof drawer.showModal === "function") {
        if (!drawer.open) drawer.showModal();
      } else {
        drawer.setAttribute("open", "");
      }
    }
  }

  function preencherFormularioBannerCms() {
    const b = obterConfigBannerPromocao();
    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = val !== undefined && val !== null ? val : "";
    };
    const setCheck = (id, bool) => {
      const el = document.getElementById(id);
      if (el) el.checked = Boolean(bool);
    };

    setCheck("cms-ban-ativo", b.ativo !== false);
    setCheck("cms-ban-secao-imp", b.exibirBannerSecaoImpressoras !== false);
    setCheck("cms-ban-cupons-carrinho", b.exibirCuponsCarrinho !== false);
    setVal("cms-ban-estilo", b.estilo || "sorteio");
    setVal("cms-ban-imagem", b.imagemFundo || "assets/produtos/banner-sorteio-natal-wide.jpg");

    const preview = document.getElementById("cms-ban-img-preview");
    if (preview) {
      preview.src = b.imagemFundo || "assets/produtos/banner-sorteio-natal-wide.jpg";
    }

    setVal("cms-ban-badge", b.badge);
    setVal("cms-ban-data", b.dataSorteio);
    setVal("cms-ban-kicker", b.tituloKicker);
    setVal("cms-ban-titulo", b.tituloPrincipal);
    setVal("cms-ban-subtitulo", b.subtituloPremio);
    setVal("cms-ban-preco-destaque", b.precoDestaque);
    setVal("cms-ban-btn1-txt", b.btn1Texto);
    setVal("cms-ban-btn1-url", b.btn1Url);
    setVal("cms-ban-btn2-txt", b.btn2Texto);
    setVal("cms-ban-btn2-url", b.btn2Url);
    setCheck("cms-ban-vip-ativo", b.vipBannerAtivo !== false);
    setVal("cms-ban-vip-desktop-img", b.vipBannerDesktopImg || "assets/banners/desktop/comunidade-vip.png");
    setVal("cms-ban-vip-mobile-img", b.vipBannerMobileImg || "assets/banners/mobile/comunidade-vip.png");
    setVal("cms-ban-vip-titulo", b.vipBannerTitulo || "Comunidade Loja SJ — Sua conexão com o universo 3D");
    setVal("cms-ban-vip-subtitulo", b.vipBannerSubtitulo || "Tudo em um só lugar: suporte e dúvidas, promoções da loja, novidades e lançamentos");

    const cards = Array.isArray(b.regrasCards) ? b.regrasCards : [];
    [0, 1, 2].forEach((i) => {
      const c = cards[i] || { tag: "", titulo: "", texto: "" };
      setVal(`cms-rule${i + 1}-tag`, c.tag);
      setVal(`cms-rule${i + 1}-title`, c.titulo);
      setVal(`cms-rule${i + 1}-text`, c.texto);
    });
  }

  // =========================================================================
  // SISTEMA DE SEGURANÇA E AUTH GATE STANDALONE (/admin & admin.html)
  // Isolamento estrito: clientes comuns nunca têm acesso ao painel de gestão.
  // =========================================================================

  function obterSessaoAdminAtiva() {
    let sessao = null;
    try {
      const raw = localStorage.getItem("loja_sj_sessao_admin_v1");
      if (raw) sessao = JSON.parse(raw);
    } catch (_) { }

    if (!sessao && window.SJ_DB && window.SJ_DB.auth) {
      sessao = window.SJ_DB.auth.getUsuarioAtual();
    }

    if (sessao && ehUsuarioEquipe(sessao)) {
      return sessao;
    }
    return null;
  }

  function mostrarFeedbackGate(tipo, mensagem) {
    const fb = document.getElementById("admin-gate-feedback");
    if (!fb) return;
    fb.style.display = "block";
    if (tipo === "error") {
      fb.style.background = "#fef2f2";
      fb.style.color = "#991b1b";
      fb.style.border = "1px solid #fecaca";
    } else if (tipo === "success") {
      fb.style.background = "#f0fdf4";
      fb.style.color = "#166534";
      fb.style.border = "1px solid #bbf7d0";
    } else {
      fb.style.background = "#eff6ff";
      fb.style.color = "#1e40af";
      fb.style.border = "1px solid #bfdbfe";
    }
    fb.innerHTML = mensagem;
  }

  function mostrarFeedbackGateReq(tipo, mensagem) {
    const fb = document.getElementById("admin-gate-req-feedback");
    if (!fb) return;
    fb.style.display = "block";
    if (tipo === "error") {
      fb.style.background = "#fef2f2";
      fb.style.color = "#991b1b";
      fb.style.border = "1px solid #fecaca";
    } else {
      fb.style.background = "#f0fdf4";
      fb.style.color = "#166534";
      fb.style.border = "1px solid #bbf7d0";
    }
    fb.innerHTML = mensagem;
  }

  function encerrarSessaoAdministrativa() {
    try {
      localStorage.removeItem("loja_sj_sessao_admin_v1");
      localStorage.removeItem("SJ_DB_USUARIO_ATIVO_V1");
      localStorage.removeItem("loja_sj_usuario_ativo");
      if (window.localStorage) {
        window.localStorage.removeItem(STORAGE_KEY_GOOGLE_USER);
      }
    } catch (_) { }

    if (window.SJ_DB && window.SJ_DB.auth && typeof window.SJ_DB.auth.logout === "function") {
      window.SJ_DB.auth.logout();
    }
    if (window.SJ_SUPABASE && window.SJ_SUPABASE.auth && typeof window.SJ_SUPABASE.auth.logout === "function") {
      window.SJ_SUPABASE.auth.logout();
    }

    state.usuarioGoogle = null;
    document.body.classList.remove("is-admin-logged-in");

    const appEl = document.getElementById("admin-standalone-app");
    const gateEl = document.getElementById("admin-standalone-auth-gate");
    if (appEl) appEl.style.display = "none";
    if (gateEl) {
      gateEl.style.display = "flex";
      const statusScreen = document.getElementById("admin-gate-status-screen");
      const authForms = document.getElementById("admin-gate-auth-forms");
      if (statusScreen) statusScreen.style.display = "none";
      if (authForms) authForms.style.display = "block";
      const pwdInput = document.getElementById("admin-gate-senha");
      if (pwdInput) pwdInput.value = "";
      mostrarFeedbackGate("info", "✅ Sessão encerrada com segurança.");
    }
    atualizarBadgeUsuarioHeader();
    mostrarToast("🔒 Sessão administrativa encerrada com sucesso.", "info");
  }

  function inicializarPainelAdminStandalone() {
    const appEl = document.getElementById("admin-standalone-app");
    const gateEl = document.getElementById("admin-standalone-auth-gate");
    if (!appEl && !gateEl) return;

    // Configura botões de logout
    document.getElementById("btn-admin-logout")?.addEventListener("click", encerrarSessaoAdministrativa);
    document.getElementById("btn-admin-logout-sidebar")?.addEventListener("click", encerrarSessaoAdministrativa);

    // Menu Mobile da Barra Lateral do Admin (Gaveta Deslizante & Backdrop)
    const btnMobileToggle = document.getElementById("btn-admin-mobile-toggle");
    const btnMobileClose = document.getElementById("btn-admin-sidebar-close");
    const mobileBackdrop = document.getElementById("admin-mobile-backdrop");
    const adminSidebar = document.querySelector(".admin-standalone-sidebar");

    function abrirMenuMobileAdmin() {
      if (adminSidebar) adminSidebar.classList.add("mobile-open");
      if (mobileBackdrop) mobileBackdrop.classList.add("active");
    }

    function fecharMenuMobileAdmin() {
      if (adminSidebar) adminSidebar.classList.remove("mobile-open");
      if (mobileBackdrop) mobileBackdrop.classList.remove("active");
    }

    btnMobileToggle?.addEventListener("click", abrirMenuMobileAdmin);
    btnMobileClose?.addEventListener("click", fecharMenuMobileAdmin);
    mobileBackdrop?.addEventListener("click", fecharMenuMobileAdmin);

    document.querySelectorAll(".admin-cms-tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (window.innerWidth <= 1024) {
          fecharMenuMobileAdmin();
        }
      });
    });

    // Barra/Indicador Discreto de Status de Sincronização Global em Nuvem
    async function atualizarBannerSincronizacaoNuvemAdmin(statusForcado = null) {
      const pill = document.getElementById("admin-cloud-sync-pill");
      const pillText = document.getElementById("admin-cloud-sync-pill-text");
      const banner = document.getElementById("admin-cloud-sync-banner");
      const iconEl = document.getElementById("admin-cloud-sync-icon");
      const textEl = document.getElementById("admin-cloud-sync-text");
      const btnGoogle = document.getElementById("btn-admin-connect-cloud-google");
      const btnSync = document.getElementById("btn-admin-force-publish-cloud");

      const sessao = window.SJ_DB?.catalogo?.verificarSessaoNuvem
        ? await window.SJ_DB.catalogo.verificarSessaoNuvem()
        : { conectado: false, email: "" };
      const st = statusForcado || window.SJ_DB?.catalogo?.ultimoStatusNuvem || {};
      const temErro = Boolean(st && st.erro);
      const conectado = Boolean((sessao.conectado || st.nuvemOk) && !temErro);

      if (pill && pillText) {
        pill.classList.remove("is-checking", "is-synced", "is-error");
        if (conectado) {
          pill.classList.add("is-synced");
          pillText.textContent = "Sincronizado";
          pill.title = sessao.email ? `Sincronizado com Supabase (${sessao.email})` : "Sincronizado com Supabase";
        } else {
          pill.classList.add("is-error");
          pillText.textContent = temErro ? "Erro ao sincronizar" : "Desconectado";
          pill.title = st?.erro || "Sessão desconectada do Supabase";
        }
      }

      if (conectado) {
        if (btnGoogle) btnGoogle.style.display = "none";
        if (btnSync) btnSync.style.display = "flex";
      } else {
        if (btnGoogle) btnGoogle.style.display = "flex";
        if (btnSync) btnSync.style.display = "flex";
      }

      if (banner && textEl) {
        if (conectado) {
          banner.style.borderColor = "#bbf7d0";
          banner.style.background = "#f0fdf4";
          banner.style.color = "#166534";
          if (iconEl) iconEl.textContent = "☁️";
          const contaTxt = sessao.email ? ` (<strong>${escaparHtml(sessao.email)}</strong>)` : "";
          textEl.innerHTML = `<strong>Sincronização Global Ativa${contaTxt}</strong>`;
        } else {
          banner.style.borderColor = "#fde68a";
          banner.style.background = "#fffbeb";
          banner.style.color = "#92400e";
          if (iconEl) iconEl.textContent = "⚠️";
          textEl.innerHTML = `<strong>Sessão Supabase desconectada:</strong> faça login para publicar alterações.`;
        }
      }
    }

    document.getElementById("btn-admin-connect-cloud-google")?.addEventListener("click", async () => {
      document.getElementById("admin-actions-popover")?.hidePopover?.();
      if (window.SJ_SUPABASE?.auth?.loginGoogle) {
        await window.SJ_SUPABASE.auth.loginGoogle();
      }
    });

    document.getElementById("btn-admin-force-publish-cloud")?.addEventListener("click", async () => {
      const btn = document.getElementById("btn-admin-force-publish-cloud");
      const labelSpan = btn?.querySelector("span");
      if (btn) btn.disabled = true;
      if (labelSpan) labelSpan.textContent = "Sincronizando...";
      try {
        await window.SJ_DB?.catalogo?.sincronizarDaNuvem?.({ forcar: true });
        await renderizarPainelEquipeCms(true);
        renderizarListaProdutosCms();
        atualizarContadoresEstoqueKpiCms();
        if (cmsState.abaAtiva === "inicio") renderizarPainelInicioCms();
        mostrarToast("Catálogo e acessos sincronizados!", "success");
      } finally {
        if (btn) btn.disabled = false;
        if (labelSpan) labelSpan.textContent = "Sincronizar tudo agora";
        document.getElementById("admin-actions-popover")?.hidePopover?.();
        atualizarBannerSincronizacaoNuvemAdmin();
      }
    });

    window.addEventListener("sj-catalogo-sync-status", (e) => {
      atualizarBannerSincronizacaoNuvemAdmin(e.detail);
    });

    // Helpers visuais do Gate de Autenticação (Login / Solicitar Acesso Staff / Telas de Status)
    let dashboardAdminInicializado = false;
    let profilesRealtimeSub = null;
    let quotesRealtimeSub = null;
    let lgpdRealtimeSub = null;

    function exibirFormularioLoginGate() {
      const statusScreen = document.getElementById("admin-gate-status-screen");
      const tabsEl = document.getElementById("admin-auth-gate-tabs");
      const formLoginEl = document.getElementById("form-admin-gate-login");
      const formRegEl = document.getElementById("form-admin-gate-register");
      if (statusScreen) statusScreen.style.display = "none";
      if (tabsEl) tabsEl.style.display = "grid";
      if (formLoginEl) formLoginEl.style.display = "block";
      if (formRegEl) formRegEl.style.display = "none";
      document.querySelectorAll("[data-gate-tab]").forEach((b) => b.classList.toggle("active", b.dataset.gateTab === "login"));
    }

    function exibirTelaStatusGate(modo, emailUsuario = "") {
      if (appEl) appEl.style.display = "none";
      if (gateEl) gateEl.style.display = "flex";
      const statusScreen = document.getElementById("admin-gate-status-screen");
      const tabsEl = document.getElementById("admin-auth-gate-tabs");
      const formLoginEl = document.getElementById("form-admin-gate-login");
      const formRegEl = document.getElementById("form-admin-gate-register");
      const iconEl = document.getElementById("admin-gate-status-icon");
      const titleEl = document.getElementById("admin-gate-status-title");
      const descEl = document.getElementById("admin-gate-status-desc");
      const emailPill = document.getElementById("admin-gate-status-email-pill");
      const btnRecheck = document.getElementById("btn-admin-gate-recheck");

      if (tabsEl) tabsEl.style.display = "none";
      if (formLoginEl) formLoginEl.style.display = "none";
      if (formRegEl) formRegEl.style.display = "none";
      if (statusScreen) statusScreen.style.display = "block";
      if (emailPill) emailPill.textContent = emailUsuario || "Conta autenticada";

      if (modo === "blocked") {
        if (iconEl) { iconEl.textContent = "🚫"; iconEl.style.background = "#fef2f2"; iconEl.style.borderColor = "#fecaca"; }
        if (titleEl) titleEl.textContent = "Acesso bloqueado pelo administrador";
        if (descEl) descEl.innerHTML = "Esta conta foi <strong>bloqueada ou revogada</strong> e não tem permissão para acessar o painel de gestão.";
        if (btnRecheck) btnRecheck.style.display = "none";
      } else if (modo === "customer_redirect") {
        if (iconEl) { iconEl.textContent = "🔒"; iconEl.style.background = "#fff4ef"; iconEl.style.borderColor = "#fed7aa"; }
        if (titleEl) titleEl.textContent = "Área restrita à equipe";
        if (descEl) descEl.innerHTML = "Sua conta é de <strong>Cliente</strong>. Redirecionando você para o seu painel em <a href=\"/conta\" style=\"color:#f04e23; font-weight:800;\">/conta</a>...";
        if (btnRecheck) btnRecheck.style.display = "none";
      } else if (modo === "needs_migration") {
        if (iconEl) { iconEl.textContent = "⚙️"; iconEl.style.background = "#eff6ff"; iconEl.style.borderColor = "#bfdbfe"; }
        if (titleEl) titleEl.textContent = "Tabela profiles ainda não criada";
        if (descEl) descEl.innerHTML = "Execute os arquivos SQL em <code>supabase/migrations/</code> no SQL Editor do Supabase.";
        if (btnRecheck) btnRecheck.style.display = "inline-flex";
      } else {
        // pending (funcionário aguardando aprovação)
        if (iconEl) { iconEl.textContent = "⏳"; iconEl.style.background = "#fffbeb"; iconEl.style.borderColor = "#fde68a"; }
        if (titleEl) titleEl.textContent = "Aguardando aprovação do administrador";
        if (descEl) descEl.innerHTML = "Sua solicitação como <strong>Funcionário</strong> está com status <strong>Pendente</strong>. Assim que o administrador aprovar, clique abaixo ou atualize a página para entrar.";
        if (btnRecheck) btnRecheck.style.display = "inline-flex";
      }
    }

    async function abrirDashboardAdminConfirmado(perfil) {
      const ehAdmin = perfil.role === "admin";
      const usuarioEquipe = {
        id: perfil.id,
        nome: perfil.nome || perfil.email.split("@")[0],
        email: perfil.email,
        cargo: ehAdmin ? "Administrador" : (perfil.cargo || "Funcionário (Staff)"),
        role: perfil.role,
        status: perfil.status,
        tipo: ehAdmin ? "admin" : "operador",
        isMaster: ehAdmin
      };

      state.usuarioGoogle = usuarioEquipe;
      document.body.classList.add("is-admin-logged-in");

      // Mostra ou oculta abas exclusivas de Administrador (ex: Acessos)
      document.querySelectorAll("[data-admin-only='true']").forEach((el) => {
        el.style.display = ehAdmin ? "" : "none";
      });

      const emailEl = document.getElementById("crm-sidebar-admin-email");
      if (emailEl) emailEl.textContent = usuarioEquipe.email;
      const roleBadge = document.getElementById("crm-sidebar-role-badge");
      if (roleBadge) roleBadge.textContent = ehAdmin ? "Administrador" : "Funcionário";
      const headerEmailEl = document.getElementById("cms-equipe-logged-email");
      if (headerEmailEl) headerEmailEl.textContent = usuarioEquipe.email;

      const avatarEl = document.getElementById("crm-topbar-avatar-initials");
      if (avatarEl) {
        const parts = String(usuarioEquipe.nome || usuarioEquipe.email || "SJ").trim().split(/\s+/);
        const ini = parts.length >= 2 ? `${parts[0][0]}${parts[1][0]}` : String(parts[0] || "SJ").slice(0, 2);
        avatarEl.textContent = ini.toUpperCase();
      }
      const shortUserEl = document.getElementById("crm-topbar-user-short");
      if (shortUserEl) {
        shortUserEl.textContent = ehAdmin ? "Admin" : "Equipe";
      }

      if (gateEl) gateEl.style.display = "none";
      if (appEl) appEl.style.display = "grid";

      await atualizarBannerSincronizacaoNuvemAdmin();
      await window.SJ_DB?.catalogo?.sincronizarDaNuvem?.({ forcar: true });

      if (!dashboardAdminInicializado) {
        dashboardAdminInicializado = true;
        const urlParams = new URLSearchParams(window.location.search);
        const rotaInicial = resolverAbaAdminPorUrl();
        const aba = rotaInicial.aba;
        const editId = urlParams.get("edit");

        // Submenu "Mais" no menu lateral
        const btnMais = document.getElementById("btn-crm-nav-mais");
        const panelMais = document.getElementById("crm-nav-mais-panel");
        btnMais?.addEventListener("click", () => {
          if (!panelMais) return;
          const abrir = panelMais.hidden;
          panelMais.hidden = !abrir;
          btnMais.setAttribute("aria-expanded", abrir ? "true" : "false");
        });

        // Posicionamento & fallback de popovers da barra superior (Ações / Usuário)
        const configurarPopoverTopo = (triggerId, popId) => {
          const trigger = document.getElementById(triggerId);
          const pop = document.getElementById(popId);
          if (!trigger || !pop) return;

          const posicionar = () => {
            const rect = trigger.getBoundingClientRect();
            const widthPop = Math.max(pop.offsetWidth || 230, 220);
            const left = Math.max(12, Math.min(rect.right - widthPop, window.innerWidth - widthPop - 12));
            pop.style.top = `${Math.round(rect.bottom + 8)}px`;
            pop.style.left = `${Math.round(left)}px`;
          };

          const supportsPopover = Object.hasOwn(HTMLElement.prototype, "popover");
          if (supportsPopover) {
            pop.addEventListener("toggle", (e) => {
              const aberto = e.newState === "open";
              trigger.setAttribute("aria-expanded", aberto ? "true" : "false");
              if (aberto) requestAnimationFrame(posicionar);
            });
          } else {
            trigger.addEventListener("click", (e) => {
              e.stopPropagation();
              const aberto = !pop.classList.contains("is-open");
              document.querySelectorAll(".admin-top-popover.is-open").forEach((p) => p.classList.remove("is-open"));
              if (aberto) {
                pop.classList.add("is-open");
                trigger.setAttribute("aria-expanded", "true");
                posicionar();
              } else {
                trigger.setAttribute("aria-expanded", "false");
              }
            });
            document.addEventListener("click", (e) => {
              if (!pop.contains(e.target) && e.target !== trigger) {
                pop.classList.remove("is-open");
                trigger.setAttribute("aria-expanded", "false");
              }
            });
          }
        };
        configurarPopoverTopo("btn-admin-actions-menu", "admin-actions-popover");
        configurarPopoverTopo("btn-admin-user-menu", "admin-user-popover");

        document.getElementById("btn-admin-user-goto-access")?.addEventListener("click", () => {
          document.getElementById("admin-user-popover")?.hidePopover?.();
          document.getElementById("admin-user-popover")?.classList.remove("is-open");
          selecionarAbaCms("equipe");
        });

        // Fallback leve para <dialog closedby="any"> em navegadores sem closedBy nativo
        if (!("closedBy" in HTMLDialogElement.prototype)) {
          const isOutside = (e, dlg) => {
            const r = dlg.getBoundingClientRect();
            return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
          };
          document.querySelectorAll('dialog[closedby="any"]').forEach((dlg) => {
            let pressedOut = false;
            dlg.addEventListener("pointerdown", (e) => { pressedOut = isOutside(e, dlg); });
            dlg.addEventListener("pointerup", (e) => {
              if (pressedOut && isOutside(e, dlg) && typeof dlg.close === "function") dlg.close();
            });
          });
        }

        // Bind cartões da tela Início
        document.getElementById("btn-inicio-kpi-quotes")?.addEventListener("click", () => {
          const inp = document.getElementById("cms-filter-quotes-status");
          if (inp) inp.value = "solicitado";
          document.querySelectorAll("[data-quote-status-tab]").forEach((t) => t.classList.toggle("active", t.dataset.quoteStatusTab === "solicitado"));
          selecionarAbaCms("orcamentos-clientes");
        });
        document.getElementById("btn-inicio-kpi-out")?.addEventListener("click", () => {
          cmsState.estoqueFiltro = "esgotado";
          cmsState.paginaSkus = 1;
          const sel = document.getElementById("cms-stock-filter-select");
          if (sel) sel.value = "esgotado";
          selecionarAbaCms("produtos");
        });
        document.getElementById("btn-inicio-kpi-low")?.addEventListener("click", () => {
          cmsState.estoqueFiltro = "poucas_unidades";
          cmsState.paginaSkus = 1;
          const sel = document.getElementById("cms-stock-filter-select");
          if (sel) sel.value = "poucas_unidades";
          selecionarAbaCms("produtos");
        });
        document.getElementById("btn-inicio-kpi-clients")?.addEventListener("click", () => {
          selecionarAbaCms("clientes");
        });
        document.getElementById("btn-inicio-kpi-lgpd")?.addEventListener("click", () => {
          selecionarAbaCms("lgpd");
        });
        document.getElementById("cms-lgpd-search-input")?.addEventListener("input", () => renderizarPainelLgpdCms(true));
        document.getElementById("cms-lgpd-status-filter")?.addEventListener("change", () => renderizarPainelLgpdCms(true));
        document.getElementById("btn-cms-close-lgpd-drawer")?.addEventListener("click", () => {
          const d = document.getElementById("cms-lgpd-drawer");
          if (d?.close) d.close();
        });
        document.getElementById("btn-inicio-refresh")?.addEventListener("click", async () => {
          cmsState.quotesCache = [];
          cmsState.lgpdCache = [];
          await window.SJ_DB?.catalogo?.sincronizarDaNuvem?.({ forcar: true });
          if (ehAdmin) await renderizarPainelEquipeCms(true);
          await renderizarPainelLgpdCms(false);
          renderizarPainelInicioCms();
        });

        // Bind abas rápidas e gaveta de Orçamentos
        document.querySelectorAll("[data-quote-status-tab]").forEach((tab) => {
          tab.addEventListener("click", () => {
            const st = tab.dataset.quoteStatusTab || "todos";
            const hiddenInp = document.getElementById("cms-filter-quotes-status");
            if (hiddenInp) hiddenInp.value = st;
            document.querySelectorAll("[data-quote-status-tab]").forEach((t) => t.classList.toggle("active", t === tab));
            renderizarOrcamentosPortalCms();
          });
        });
        document.getElementById("btn-cms-close-quote-drawer")?.addEventListener("click", () => {
          const d = document.getElementById("cms-quote-drawer");
          if (d?.close) d.close();
        });

        // Bind barra de ações em lote e modais do Catálogo
        document.getElementById("btn-cms-bulk-clear")?.addEventListener("click", () => {
          cmsState.selectedKeys.clear();
          cmsState.pendingEdits.clear();
          renderizarListaProdutosCms();
        });
        document.getElementById("btn-cms-bulk-select-filtered")?.addEventListener("click", () => {
          const keys = Array.isArray(cmsState.ultimoFiltradosKeys) ? cmsState.ultimoFiltradosKeys : [];
          if (keys.length === 0) return;
          keys.forEach((k) => cmsState.selectedKeys.add(k));
          renderizarListaProdutosCms();
          mostrarToast(`${keys.length} ${keys.length === 1 ? "item selecionado" : "itens selecionados"} no filtro atual.`, "info");
        });
        document.querySelectorAll("[data-bulk-stock]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const st = btn.dataset.bulkStock;
            if (!st || cmsState.selectedKeys.size === 0) return;
            for (const key of cmsState.selectedKeys) {
              const prev = cmsState.pendingEdits.get(key) || {};
              cmsState.pendingEdits.set(key, { ...prev, estoqueStatus: st });
            }
            renderizarListaProdutosCms();
          });
        });

        const priceDlg = document.getElementById("cms-bulk-price-dialog");
        const atualizarPreviewPrecoLote = () => {
          const mode = document.getElementById("cms-bulk-price-mode")?.value || "set";
          const amount = Number(document.getElementById("cms-bulk-price-amount")?.value) || 0;
          const listEl = document.getElementById("cms-bulk-price-preview-list");
          if (!listEl) return;
          const keys = Array.from(cmsState.selectedKeys);
          listEl.innerHTML = keys.slice(0, 40).map((key) => {
            const info = obterItemCatalogoPorKeyCms(key);
            if (!info) return "";
            const novoNum = calcularNovoPrecoLoteCms(info.precoNum, mode, amount);
            return `
              <div class="cms-bulk-preview-row">
                <span style="font-weight:600; color:#0f172a; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escaparHtml(info.nome)}</span>
                <span style="white-space:nowrap; font-variant-numeric:tabular-nums;">
                  <span style="color:#64748b; text-decoration:line-through; margin-right:6px;">${escaparHtml(formatarMoedaBR(info.precoNum))}</span>
                  <strong style="color:#15803d;">${escaparHtml(formatarMoedaBR(novoNum))}</strong>
                </span>
              </div>
            `;
          }).join("") + (keys.length > 40 ? `<div class="cms-bulk-preview-row" style="color:#64748b;">+ ${keys.length - 40} itens adicionais...</div>` : "");
        };
        document.getElementById("btn-cms-bulk-price")?.addEventListener("click", () => {
          if (cmsState.selectedKeys.size === 0 || !priceDlg) return;
          const inp = document.getElementById("cms-bulk-price-amount");
          if (inp) inp.value = "";
          atualizarPreviewPrecoLote();
          if (typeof priceDlg.showModal === "function") priceDlg.showModal();
        });
        document.getElementById("cms-bulk-price-mode")?.addEventListener("change", atualizarPreviewPrecoLote);
        document.getElementById("cms-bulk-price-amount")?.addEventListener("input", atualizarPreviewPrecoLote);
        document.getElementById("btn-cms-bulk-price-close")?.addEventListener("click", () => priceDlg?.close?.());
        document.getElementById("btn-cms-bulk-price-cancel")?.addEventListener("click", () => priceDlg?.close?.());
        document.getElementById("btn-cms-bulk-price-confirm")?.addEventListener("click", () => {
          const mode = document.getElementById("cms-bulk-price-mode")?.value || "set";
          const rawVal = document.getElementById("cms-bulk-price-amount")?.value;
          const amount = Number(rawVal);
          if (rawVal === "" || isNaN(amount) || amount < 0) {
            mostrarToast("Informe um valor numérico válido.", "warning");
            return;
          }
          for (const key of cmsState.selectedKeys) {
            const info = obterItemCatalogoPorKeyCms(key);
            if (!info) continue;
            const novoNum = calcularNovoPrecoLoteCms(info.precoNum, mode, amount);
            const prev = cmsState.pendingEdits.get(key) || {};
            cmsState.pendingEdits.set(key, {
              ...prev,
              preco: formatarMoedaBR(novoNum),
              valor: novoNum
            });
          }
          priceDlg?.close?.();
          renderizarListaProdutosCms();
          mostrarToast("Novos preços preparados. Clique em Salvar alterações para confirmar.", "info");
        });

        const confirmDlg = document.getElementById("cms-bulk-confirm-dialog");
        document.getElementById("btn-cms-bulk-save")?.addEventListener("click", async () => {
          const qtd = cmsState.pendingEdits.size;
          if (qtd === 0) return;
          if (confirmDlg && typeof confirmDlg.showModal === "function") {
            const txt = document.getElementById("cms-bulk-confirm-text");
            if (txt) {
              const keys = Array.from(cmsState.pendingEdits.keys());
              const paletasAfetadas = new Map();
              keys.forEach((k) => {
                if (k.startsWith("cor:")) {
                  const pKey = k.split(":")[1];
                  paletasAfetadas.set(pKey, (paletasAfetadas.get(pKey) || 0) + 1);
                }
              });
              let incluiFamiliaInteira = false;
              paletasAfetadas.forEach((cnt, pKey) => {
                const ativosPal = (window.SITE_DATA?.[pKey] || []).filter((c) => !c.arquivado && !c.oculto && !c.metadata?.oculto).length;
                if (ativosPal > 0 && cnt >= ativosPal) incluiFamiliaInteira = true;
              });
              const escopoMsg = incluiFamiliaInteira
                ? "A seleção inclui uma ou mais famílias inteiras de filamentos."
                : "A seleção inclui somente as variações exibidas/marcadas (não altera a família inteira).";
              txt.textContent = `Você está prestes a salvar alterações em ${qtd} ${qtd === 1 ? "item" : "itens"} do catálogo. ${escopoMsg} Você ainda poderá clicar em "Desfazer" logo após salvar.`;
            }
            confirmDlg.showModal();
          } else {
            await executarPersistenciaLoteCatalogoCms();
          }
        });
        document.getElementById("btn-cms-bulk-confirm-close")?.addEventListener("click", () => confirmDlg?.close?.());
        document.getElementById("btn-cms-bulk-confirm-cancel")?.addEventListener("click", () => confirmDlg?.close?.());
        document.getElementById("btn-cms-bulk-confirm-proceed")?.addEventListener("click", async () => {
          confirmDlg?.close?.();
          await executarPersistenciaLoteCatalogoCms();
        });

        // Atalho "/" para focar a busca do catálogo
        document.addEventListener("keydown", (e) => {
          if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
          const tag = (e.target?.tagName || "").toUpperCase();
          if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || e.target?.isContentEditable) return;
          if (document.querySelector("dialog[open]")) return;
          const searchInp = cmsState.abaAtiva === "clientes"
            ? document.getElementById("cms-clients-search-input")
            : cmsState.abaAtiva === "orcamentos-clientes"
              ? document.getElementById("cms-search-quotes-input")
              : document.getElementById("cms-product-search");
          if (searchInp && searchInp.offsetParent !== null) {
            e.preventDefault();
            searchInp.focus();
          }
        });

        // Bind filtros, busca e botão de atualizar da aba Orçamentos dos Clientes
        document.getElementById("cms-filter-quotes-status")?.addEventListener("change", () => renderizarOrcamentosPortalCms());
        document.getElementById("cms-filter-quotes-nf")?.addEventListener("change", () => renderizarOrcamentosPortalCms());
        document.getElementById("cms-search-quotes-input")?.addEventListener("input", () => renderizarOrcamentosPortalCms());
        document.getElementById("btn-cms-refresh-portal-quotes")?.addEventListener("click", () => renderizarOrcamentosPortalCms());

        // Ponte oficial para o módulo independente Emitir Orçamento (js/issued-quotes.js)
        window.SJ_ADMIN_BRIDGE = {
          escaparHtml,
          formatarMoedaBR,
          extrairNumeroDePrecoBR,
          obterDataHojeFormatada,
          validarCpfOficial,
          validarCnpjOficial,
          validarDocumentoCpfOuCnpj,
          gerarListaSkusCms,
          montarHtmlFolhaTimbradaOficial,
          obterConfiguracaoHtml2Pdf,
          abrirModalOrientacaoPdfWhatsApp,
          selecionarAbaCms,
          renderizarOrcamentosPortalCms,
          mostrarToast,
          getUsuarioAtual: () => state.usuarioGoogle,
          getQuotesCache: () => (Array.isArray(cmsState.quotesCache) ? cmsState.quotesCache : [])
        };

        window.addEventListener("popstate", () => {
          const r = resolverAbaAdminPorUrl();
          selecionarAbaCms(r.aba, { subtab: r.subtab || "novo", skipHistory: true, force: true });
        });

        selecionarAbaCms(aba, { subtab: rotaInicial.subtab || "novo", skipHistory: !rotaInicial.fromUrl, replace: true });
        configurarFormularioSenhaAdmin();
        renderizarListaProdutosCms();
        preencherFormularioBannerCms();
        atualizarStatusSupabaseNoCms();
        atualizarContadoresEstoqueKpiCms();
        await renderizarOrcamentosPortalCms();
        await renderizarPainelLgpdCms(false);
        if (ehAdmin) await renderizarPainelEquipeCms(true);
        if (aba === "inicio") renderizarPainelInicioCms();

        if (editId) abrirEditorProdutoCms(editId);

        // Realtime em public.profiles: atualiza pedidos pendentes, clientes cadastrados e revoga acesso na hora se bloqueado
        if (!profilesRealtimeSub && window.SJ_SUPABASE?.profiles?.assinarRealtime) {
          profilesRealtimeSub = window.SJ_SUPABASE.profiles.assinarRealtime(async () => {
            const aindaAutorizado = await verificarSessaoAdminSupabase(false);
            if (aindaAutorizado && state.usuarioGoogle?.role === "admin") {
              await renderizarPainelEquipeCms(true);
              if (cmsState.abaAtiva === "inicio") renderizarPainelInicioCms();
            }
            window.SJ_CUSTOMERS?.onProfilesRealtime?.();
          });
        }
        // Realtime em quotes para equipe ver novos orçamentos e alterações ao vivo
        if (!quotesRealtimeSub && window.SJ_SUPABASE?.quotes?.assinarRealtime) {
          quotesRealtimeSub = window.SJ_SUPABASE.quotes.assinarRealtime(async () => {
            await renderizarOrcamentosPortalCms();
            if (cmsState.abaAtiva === "inicio") renderizarPainelInicioCms();
            window.SJ_CUSTOMERS?.onProfilesRealtime?.();
          });
        }
        // Realtime em solicitacoes_titular (LGPD) para equipe ver novos pedidos na hora
        if (!lgpdRealtimeSub && window.SJ_SUPABASE?.direitosTitular?.assinarRealtime) {
          lgpdRealtimeSub = window.SJ_SUPABASE.direitosTitular.assinarRealtime(async () => {
            await renderizarPainelLgpdCms(false);
            if (cmsState.abaAtiva === "inicio") renderizarPainelInicioCms();
          });
        }
      } else {
        renderizarListaProdutosCms();
        atualizarContadoresEstoqueKpiCms();
        await renderizarOrcamentosPortalCms();
        await renderizarPainelLgpdCms(false);
        if (ehAdmin) await renderizarPainelEquipeCms(true);
        if (cmsState.abaAtiva === "inicio") renderizarPainelInicioCms();
      }
    }

    // GUARDIÃO OFICIAL DA ROTA /admin:
    //   - Permite SOMENTE role in ('admin', 'staff') E status = 'approved'.
    //   - Cliente ('customer') é barrado e redirecionado para /conta.
    //   - Funcionário 'pending' vê tela "Aguardando aprovação".
    //   - Conta 'blocked' perde acesso imediatamente.
    async function verificarSessaoAdminSupabase(mostrarAviso = false) {
      if (!window.SJ_SUPABASE || !window.SJ_SUPABASE.auth || !window.SJ_SUPABASE.profiles) {
        if (gateEl) gateEl.style.display = "flex";
        if (appEl) appEl.style.display = "none";
        exibirFormularioLoginGate();
        return false;
      }

      const sessao = await window.SJ_SUPABASE.auth.obterSessao();
      if (!sessao || !sessao.user) {
        if (appEl) appEl.style.display = "none";
        if (gateEl) gateEl.style.display = "flex";
        exibirFormularioLoginGate();
        return false;
      }

      const emailAtual = sessao.user.email || "";
      const resPerfil = await window.SJ_SUPABASE.profiles.obterMeuPerfil();

      if (resPerfil && resPerfil.tabelaAusente) {
        exibirTelaStatusGate("needs_migration", emailAtual);
        return false;
      }

      const perfil = resPerfil && resPerfil.perfil ? resPerfil.perfil : null;
      if (!perfil) {
        exibirTelaStatusGate("pending", emailAtual);
        return false;
      }

      if (perfil.status === "blocked") {
        exibirTelaStatusGate("blocked", emailAtual);
        if (mostrarAviso) mostrarToast("🚫 Esta conta está bloqueada pelo administrador.", "warning");
        return false;
      }

      const role = String(perfil.role || "customer").toLowerCase();

      // Cliente tentando acessar /admin -> barrado e redirecionado para /conta
      if (role === "customer" || role === "user") {
        exibirTelaStatusGate("customer_redirect", emailAtual);
        setTimeout(() => {
          window.location.replace("/conta");
        }, 1200);
        return false;
      }

      // Funcionário (staff) ainda pendente -> tela "Aguardando aprovação"
      if (perfil.status === "pending") {
        exibirTelaStatusGate("pending", emailAtual);
        if (mostrarAviso) mostrarToast("⏳ Sua solicitação de funcionário ainda aguarda aprovação do administrador.", "info");
        return false;
      }

      // Admin ou Staff aprovado -> entra no painel de gestão
      if (perfil.status === "approved" && (role === "admin" || role === "staff")) {
        await abrirDashboardAdminConfirmado(perfil);
        return true;
      }

      exibirTelaStatusGate("pending", emailAtual);
      return false;
    }

    document.getElementById("btn-admin-gate-recheck")?.addEventListener("click", async () => {
      const btn = document.getElementById("btn-admin-gate-recheck");
      if (btn) { btn.disabled = true; btn.textContent = "⏳ Verificando..."; }
      await verificarSessaoAdminSupabase(true);
      if (btn) { btn.disabled = false; btn.textContent = "🔄 Verificar se já fui aprovado"; }
    });

    document.getElementById("btn-admin-gate-status-logout")?.addEventListener("click", async () => {
      await encerrarSessaoAdministrativa();
      exibirFormularioLoginGate();
    });

    document.getElementById("btn-admin-gate-google")?.addEventListener("click", async () => {
      const btn = document.getElementById("btn-admin-gate-google");
      if (btn) { btn.disabled = true; btn.textContent = "⏳ Conectando ao Google..."; }
      const r = await window.SJ_SUPABASE?.auth?.loginGoogle?.();
      if (!r || !r.sucesso) {
        mostrarFeedbackGate("error", (r && r.mensagem) || "Não foi possível iniciar o login com Google.");
        if (btn) { btn.disabled = false; btn.textContent = "Entrar com Conta Google"; }
      }
    });

    window.addEventListener("sj-auth-state-changed", async () => {
      await verificarSessaoAdminSupabase(false);
    });

    // Configura abas do Gate (Entrar vs Criar Conta)
    document.querySelectorAll("[data-gate-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tab = btn.dataset.gateTab;
        document.querySelectorAll("[data-gate-tab]").forEach((b) => b.classList.toggle("active", b === btn));
        const formLogin = document.getElementById("form-admin-gate-login");
        const formReq = document.getElementById("form-admin-gate-register");
        if (formLogin) formLogin.style.display = tab === "login" ? "block" : "none";
        if (formReq) formReq.style.display = tab === "register" ? "block" : "none";
      });
    });

    // Toggle de visibilidade da senha no Gate
    const btnTogglePwd = document.getElementById("btn-toggle-gate-pwd");
    const pwdInput = document.getElementById("admin-gate-senha");
    if (btnTogglePwd && pwdInput) {
      btnTogglePwd.addEventListener("click", () => {
        const isPwd = pwdInput.type === "password";
        pwdInput.type = isPwd ? "text" : "password";
        btnTogglePwd.textContent = isPwd ? "🙈 Ocultar" : "👁️ Ver senha";
      });
    }

    // Formulário de Login do Gate (Supabase Auth real -> verifica public.profiles)
    const formLogin = document.getElementById("form-admin-gate-login");
    if (formLogin) {
      formLogin.addEventListener("submit", async (e) => {
        e.preventDefault();
        const email = (document.getElementById("admin-gate-email")?.value || "").toLowerCase().trim();
        const senha = (document.getElementById("admin-gate-senha")?.value || "").trim();
        const submitBtn = document.getElementById("btn-admin-gate-submit");

        if (!email || !senha) {
          mostrarFeedbackGate("error", "Informe seu e-mail e sua senha.");
          return;
        }

        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = "Validando acesso...";
        }

        try {
          if (!window.SJ_SUPABASE || !window.SJ_SUPABASE.auth) {
            mostrarFeedbackGate("error", "Serviço de autenticação Supabase indisponível. Recarregue a página.");
            return;
          }

          const res = await window.SJ_SUPABASE.auth.loginEmail(email, senha);
          if (!res || !res.sucesso) {
            // Mensagem genérica para impedir enumeração de usuários (Pilar 2 de Segurança)
            mostrarFeedbackGate("error", "E-mail ou senha incorretos.");
            return;
          }

          const liberado = await verificarSessaoAdminSupabase(false);
          if (liberado) {
            mostrarToast(`👋 Bem-vindo ao Painel, <strong>${escaparHtml(email)}</strong>!`, "success");
          }
        } catch (err) {
          mostrarFeedbackGate("error", "E-mail ou senha incorretos.");
        } finally {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = "Entrar no Painel Administrativo →";
          }
        }
      });
    }

    // Formulário de Criação de Conta / Solicitação de Acesso (nasce como pending no Supabase)
    const formReq = document.getElementById("form-admin-gate-register");
    if (formReq) {
      formReq.addEventListener("submit", async (e) => {
        e.preventDefault();
        const nome = document.getElementById("admin-gate-req-nome")?.value.trim();
        const email = (document.getElementById("admin-gate-req-email")?.value || "").toLowerCase().trim();
        const senha = document.getElementById("admin-gate-req-senha")?.value.trim();
        const cargo = document.getElementById("admin-gate-req-cargo")?.value || "Vendedor Autorizado";
        const submitBtn = document.getElementById("btn-admin-gate-req-submit");

        if (!nome || !email || !senha) {
          mostrarFeedbackGateReq("error", "Preencha todos os campos obrigatórios.");
          return;
        }
        if (senha.length < 6) {
          mostrarFeedbackGateReq("error", "A senha deve ter no mínimo 6 caracteres.");
          return;
        }

        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = "Criando conta...";
        }

        try {
          // Porta /admin sempre envia accountType = 'staff' (nasce como role='staff' e status='pending' no trigger do banco)
          const res = await window.SJ_SUPABASE.auth.registrar({ nome, email, password: senha, cargo, accountType: "staff" });
          if (res && res.sucesso) {
            formReq.reset();
            exibirTelaStatusGate("pending", email);
            mostrarToast("📨 Solicitação de funcionário enviada! Aguarde aprovação do administrador.", "success");
          } else {
            mostrarFeedbackGateReq("error", (res && res.mensagem) || "Não foi possível criar a conta. Verifique os dados informados.");
          }
        } catch (err) {
          mostrarFeedbackGateReq("error", "Erro ao criar conta: " + (err.message || err));
        } finally {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = "📨 Criar Conta e Solicitar Aprovação";
          }
        }
      });
    }

    // VERIFICAÇÃO AUTOMÁTICA AO ABRIR /admin (não confia em localStorage — consulta Supabase Auth + public.profiles!)
    verificarSessaoAdminSupabase(false);
  }

  // Inicialização Geral
  document.addEventListener("DOMContentLoaded", () => {
    carregarPedidoSalvo();
    carregarUsuarioGoogle();
    renderizarCapaHome();
    renderizarCatalogoCompleto();
    atualizarCaixaLateral();
    atualizarVisaoPrincipal();
    configurarEventosNovosModulosCms();

    // Inicialização do Painel Standalone (/admin ou admin.html)
    const isStandaloneAdmin =
      window.location.pathname.includes("admin") ||
      !!document.getElementById("admin-standalone-app") ||
      !!document.getElementById("admin-standalone-auth-gate");
    if (isStandaloneAdmin) {
      inicializarPainelAdminStandalone();
    }

    // Eventos de Autenticação Google & Operador
    document.getElementById("close-google-auth-btn")?.addEventListener("click", () => {
      fecharModalAuthGoogle();
    });

    document.getElementById("modal-google-auth")?.addEventListener("click", (e) => {
      if (e.target && e.target.id === "modal-google-auth") {
        fecharModalAuthGoogle();
      }
    });

    document.getElementById("modal-quote-history")?.addEventListener("click", (e) => {
      if (e.target && e.target.id === "modal-quote-history") {
        fecharModalHistoricoOrcamentos();
      }
    });

    // (Removido) Login Google / "Balcão Rápido" sem senha na Área Restrita — apenas e-mail + senha aprovados.

    // =====================================================================
    // SISTEMA DE ABAS DE AUTENTICAÇÃO (Google | E-mail & Senha | Cadastrar)
    // =====================================================================
    document.querySelectorAll("[data-auth-tab]").forEach((tabBtn) => {
      tabBtn.addEventListener("click", () => {
        const tabId = tabBtn.dataset.authTab; // "google" | "email" | "register"

        // Atualiza botões ativos
        document.querySelectorAll("[data-auth-tab]").forEach((b) => {
          const ativo = b === tabBtn;
          b.classList.toggle("active", ativo);
          b.setAttribute("aria-selected", ativo ? "true" : "false");
        });

        // Mostra/esconde painéis
        const panes = ["pane-auth-google", "pane-auth-email", "pane-auth-register"];
        const paneMap = { google: "pane-auth-google", email: "pane-auth-email", register: "pane-auth-register" };
        panes.forEach((paneId) => {
          const el = document.getElementById(paneId);
          if (el) {
            el.style.display = (paneId === paneMap[tabId]) ? "block" : "none";
          }
        });

        // Limpa feedback ao trocar de aba
        const fb = document.getElementById("auth-feedback-box");
        if (fb) fb.style.display = "none";
      });
    });

    // BOTÃO MOSTRAR / OCULTAR SENHA NOS CAMPOS DE LOGIN E CADASTRO
    document.querySelectorAll("[data-toggle-pwd]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const inputId = btn.dataset.togglePwd;
        const inputEl = document.getElementById(inputId);
        if (!inputEl) return;
        const ehPassword = inputEl.type === "password";
        inputEl.type = ehPassword ? "text" : "password";
        btn.style.color = ehPassword ? "#E84520" : "#8e8e98";
      });
    });

    // LOGIN POR E-MAIL & SENHA
    document.getElementById("form-email-auth")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = document.getElementById("email-login-input")?.value.trim();
      const senha = document.getElementById("senha-login-input")?.value.trim();

      if (!email || !senha) {
        mostrarFeedbackAuth("error", "Informe o e-mail e a senha de acesso.");
        return;
      }

      if (window.SJ_DB && window.SJ_DB.auth) {
        const result = await window.SJ_DB.auth.loginEmail(email, senha);
        if (result.sucesso) {
          mostrarFeedbackAuth("success", `Bem-vindo(a), ${result.usuario.nome}!`);
          salvarLoginUsuario(result.usuario);
        } else {
          mostrarFeedbackAuth("error", result.mensagem);
        }
      } else {
        mostrarFeedbackAuth("error", "Sistema de autenticação indisponível. Recarregue a página.");
      }
    });

    // SOLICITAR AUTORIZAÇÃO PARA SER ADMINISTRADOR (fica pendente até o Admin Oficial liberar)
    document.getElementById("form-register-auth")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const nome = document.getElementById("reg-name-input")?.value.trim();
      const email = document.getElementById("reg-email-input")?.value.trim();
      const senha = document.getElementById("reg-senha-input")?.value.trim();
      const motivo = document.getElementById("reg-cargo-input")?.value.trim() || "";

      if (!nome || !email || !senha) {
        mostrarFeedbackAuth("error", "Preencha todos os campos obrigatórios.");
        return;
      }

      if (window.SJ_DB && window.SJ_DB.auth) {
        const result = await window.SJ_DB.auth.registrar({
          nome,
          email,
          senha,
          cargo: "Administrador Autorizado",
          motivo
        });
        if (result.sucesso) {
          mostrarFeedbackAuth("success", result.mensagem || "Solicitação enviada! Aguarde a liberação do Administrador Oficial.");
          e.target.reset();
          atualizarBadgesSolicitacoesPendentes();
          // NÃO faz login: o acesso só é liberado após aprovação
        } else {
          mostrarFeedbackAuth("error", result.mensagem);
        }
      } else {
        mostrarFeedbackAuth("error", "Sistema de dados indisponível. Recarregue a página.");
      }
    });

    // STATUS DE CONEXÃO COM O SERVIDOR (SJ_DB)
    (async () => {
      const statusEl = document.getElementById("auth-sync-status-txt");
      const pillEl = document.getElementById("auth-sync-status-pill");
      if (!statusEl) return;
      if (window.SJ_DB && typeof window.SJ_DB.estaConectadoAoServidor === "function") {
        await new Promise((r) => setTimeout(r, 1200));
        if (window.SJ_DB.estaConectadoAoServidor()) {
          pillEl?.classList.remove("local-mode");
          statusEl.textContent = "Conectado ao Servidor Local — Sincronização Ativa";
        } else {
          pillEl?.classList.add("local-mode");
          statusEl.textContent = "Modo Nuvem / Local — Dados Salvos no Navegador";
        }
      }
    })();

    // Eventos do Histórico de Orçamentos
    document.getElementById("close-quote-history-btn")?.addEventListener("click", () => {
      fecharModalHistoricoOrcamentos();
    });

    // =====================================================================
    // EVENTOS DO ASSISTENTE RÁPIDO DE ORÇAMENTO (CLIENTE, 5% E PAGAMENTO)
    // =====================================================================
    document.getElementById("close-quote-wizard-btn")?.addEventListener("click", () => {
      fecharAssistenteOrcamento();
    });

    document.getElementById("modal-quote-wizard")?.addEventListener("click", (e) => {
      if (e.target && e.target.id === "modal-quote-wizard") {
        fecharAssistenteOrcamento();
      }
    });

    document.getElementById("btn-wizard-open-history")?.addEventListener("click", () => {
      fecharAssistenteOrcamento();
      abrirModalHistoricoOrcamentos();
    });

    aplicarMascaraCpfCnpj(document.getElementById("wiz-client-cpf"));
    aplicarMascaraTelefone(document.getElementById("wiz-client-phone"));

    // Sistema de Busca Inteligente Omni-Search de Clientes (Nome, CNPJ, CPF, WhatsApp)
    const inpWizName = document.getElementById("wiz-client-name");
    const inpWizPhone = document.getElementById("wiz-client-phone");
    const inpWizCpf = document.getElementById("wiz-client-cpf");
    const wizDropdown = document.getElementById("wiz-client-dropdown");
    const wizClearBtn = document.getElementById("wiz-client-clear-btn");
    const wizBadgeStatus = document.getElementById("wiz-client-badge-status");
    const wizDocFeedback = document.getElementById("wiz-client-doc-feedback");
    const wizInfoBox = document.getElementById("wiz-client-info-box");

    function renderizarDropdownSugestoesClientes(termo) {
      if (!wizDropdown) return;
      const q = (termo || "").trim().toLowerCase();
      const qDigits = (termo || "").replace(/\D/g, "");

      if (!q || !window.SJ_DB || !window.SJ_DB.clientes) {
        wizDropdown.style.display = "none";
        return;
      }

      const lista = window.SJ_DB.clientes.listar() || [];
      const matches = lista.filter((c) => {
        const nome = (c.nome || c.razaoSocial || "").toLowerCase();
        const doc = (c.cnpjCpf || c.cpf || "").replace(/\D/g, "");
        const tel = (c.whatsapp || c.telefone || c.cepTelefone || "").replace(/\D/g, "");
        const email = (c.email || "").toLowerCase();
        const cidade = (c.cidade || c.bairroCidadeUf || "").toLowerCase();

        if (nome.includes(q)) return true;
        if (email.includes(q)) return true;
        if (cidade.includes(q)) return true;
        if (qDigits.length >= 3 && (doc.includes(qDigits) || tel.includes(qDigits))) return true;
        return false;
      });

      if (matches.length > 0) {
        const itemsHtml = matches.slice(0, 7).map((c, idx) => {
          const docFmt = c.cnpjCpf || c.cpf ? mascararCpfCnpj(c.cnpjCpf || c.cpf) : "";
          const telFmt = c.whatsapp || c.telefone || c.cepTelefone || "";
          const locFmt = c.cidade || c.bairroCidadeUf || "";
          return `
            <div class="wiz-client-dropdown-item" data-client-idx="${idx}" role="option">
              <div class="client-item-name">
                <span>👤 ${escaparHtml(c.nome)}</span>
                ${docFmt ? `<span style="font-size:0.7rem; color:#f04e23; font-weight:800;">${escaparHtml(docFmt)}</span>` : ""}
              </div>
              <div class="client-item-meta">
                ${telFmt ? `<span>📞 ${escaparHtml(telFmt)}</span>` : ""}
                ${locFmt ? `<span>📍 ${escaparHtml(locFmt)}</span>` : ""}
                ${c.email ? `<span>✉️ ${escaparHtml(c.email)}</span>` : ""}
              </div>
            </div>
          `;
        }).join("");

        const novoHtml = `
          <div class="wiz-client-dropdown-item create-new-option" data-action="create-new" role="option">
            <span>➕ Cadastrar como Novo Cliente: "<strong>${escaparHtml(termo)}</strong>"</span>
          </div>
        `;

        wizDropdown.innerHTML = itemsHtml + novoHtml;
        wizDropdown.style.display = "block";

        // Vincula cliques nas sugestões
        wizDropdown.querySelectorAll("[data-client-idx]").forEach((itemEl) => {
          itemEl.addEventListener("click", () => {
            const idx = Number(itemEl.dataset.clientIdx);
            const selecionado = matches[idx];
            if (selecionado) {
              wizardState.clienteSelecionado = selecionado;
              if (inpWizName) inpWizName.value = selecionado.nome;
              if (inpWizPhone) inpWizPhone.value = selecionado.whatsapp || selecionado.telefone || selecionado.cepTelefone || "";
              if (inpWizCpf) {
                inpWizCpf.value = selecionado.cnpjCpf || selecionado.cpf || "";
                const check = validarDocumentoCpfOuCnpj(inpWizCpf.value);
                if (wizDocFeedback) {
                  wizDocFeedback.textContent = check.mensagem;
                  wizDocFeedback.style.color = check.valido ? "#10b981" : "#ef4444";
                }
              }
              if (wizClearBtn) wizClearBtn.style.display = "flex";
              if (wizBadgeStatus) {
                wizBadgeStatus.textContent = "✓ Cliente Cadastrado";
                wizBadgeStatus.className = "wiz-client-status-pill";
                wizBadgeStatus.style.display = "inline-flex";
              }
              if (wizInfoBox) {
                wizInfoBox.className = "wiz-client-info-box registered";
                wizInfoBox.innerHTML = `<span>👤 <strong>${escaparHtml(selecionado.nome)}</strong> selecionado do cadastro (${escaparHtml(selecionado.cidade || selecionado.bairroCidadeUf || "Umuarama/PR")})</span>`;
                wizInfoBox.style.display = "flex";
              }
              wizDropdown.style.display = "none";
            }
          });
        });

        wizDropdown.querySelector("[data-action='create-new']")?.addEventListener("click", () => {
          wizardState.clienteSelecionado = null;
          wizDropdown.style.display = "none";
          if (wizBadgeStatus) {
            wizBadgeStatus.textContent = "✨ Novo Cliente";
            wizBadgeStatus.className = "wiz-client-status-pill new-client";
            wizBadgeStatus.style.display = "inline-flex";
          }
          if (wizInfoBox) {
            wizInfoBox.className = "wiz-client-info-box new-customer";
            wizInfoBox.innerHTML = `<span>✨ <strong>Novo Cliente:</strong> Os dados serão gravados automaticamente no cadastro ao avançar.</span>`;
            wizInfoBox.style.display = "flex";
          }
        });
      } else {
        wizDropdown.innerHTML = `
          <div class="wiz-client-dropdown-item create-new-option" data-action="create-new" role="option">
            <span>➕ Novo Cliente: "<strong>${escaparHtml(termo)}</strong>" (Clique para cadastrar)</span>
          </div>
        `;
        wizDropdown.style.display = "block";

        wizDropdown.querySelector("[data-action='create-new']")?.addEventListener("click", () => {
          wizardState.clienteSelecionado = null;
          wizDropdown.style.display = "none";
          if (wizBadgeStatus) {
            wizBadgeStatus.textContent = "✨ Novo Cliente";
            wizBadgeStatus.className = "wiz-client-status-pill new-client";
            wizBadgeStatus.style.display = "inline-flex";
          }
          if (wizInfoBox) {
            wizInfoBox.className = "wiz-client-info-box new-customer";
            wizInfoBox.innerHTML = `<span>✨ <strong>Novo Cliente:</strong> Os dados serão gravados no cadastro da Loja SJ 3D ao avançar.</span>`;
            wizInfoBox.style.display = "flex";
          }
        });
      }
    }

    inpWizName?.addEventListener("input", (e) => {
      const val = e.target.value.trim();
      if (wizClearBtn) wizClearBtn.style.display = val ? "flex" : "none";
      if (!val) {
        if (wizDropdown) wizDropdown.style.display = "none";
        wizardState.clienteSelecionado = null;
        if (wizBadgeStatus) wizBadgeStatus.style.display = "none";
        if (wizInfoBox) wizInfoBox.style.display = "none";
        return;
      }
      renderizarDropdownSugestoesClientes(val);
    });

    inpWizName?.addEventListener("focus", (e) => {
      const val = e.target.value.trim();
      if (val.length >= 2) {
        renderizarDropdownSugestoesClientes(val);
      }
    });

    wizClearBtn?.addEventListener("click", () => {
      if (inpWizName) inpWizName.value = "";
      if (inpWizPhone) inpWizPhone.value = "";
      if (inpWizCpf) inpWizCpf.value = "";
      wizardState.clienteSelecionado = null;
      if (wizClearBtn) wizClearBtn.style.display = "none";
      if (wizDropdown) wizDropdown.style.display = "none";
      if (wizBadgeStatus) wizBadgeStatus.style.display = "none";
      if (wizDocFeedback) wizDocFeedback.textContent = "";
      if (wizInfoBox) wizInfoBox.style.display = "none";
      inpWizName?.focus();
    });

    // Fecha dropdown se clicar fora
    document.addEventListener("click", (e) => {
      if (!e.target.closest(".operator-field") && wizDropdown) {
        wizDropdown.style.display = "none";
      }
    });

    // Busca cliente automático ao digitar CPF ou CNPJ
    inpWizCpf?.addEventListener("input", () => {
      const val = inpWizCpf.value.trim();
      const check = validarDocumentoCpfOuCnpj(val);
      if (wizDocFeedback) {
        wizDocFeedback.textContent = val ? check.mensagem : "";
        wizDocFeedback.style.color = check.valido ? "#10b981" : "#ef4444";
      }

      if (check.valido && window.SJ_DB && window.SJ_DB.clientes) {
        const digits = val.replace(/\D/g, "");
        const match = (window.SJ_DB.clientes.listar() || []).find((c) => {
          const d = (c.cnpjCpf || c.cpf || "").replace(/\D/g, "");
          return d === digits && d.length > 0;
        });
        if (match) {
          wizardState.clienteSelecionado = match;
          if (inpWizName && (!inpWizName.value || inpWizName.value === "Cliente Balcão")) {
            inpWizName.value = match.nome;
          }
          if (inpWizPhone && !inpWizPhone.value) {
            inpWizPhone.value = match.whatsapp || match.telefone || match.cepTelefone || "";
          }
          if (wizClearBtn) wizClearBtn.style.display = "flex";
          if (wizBadgeStatus) {
            wizBadgeStatus.textContent = "✓ Cliente Cadastrado";
            wizBadgeStatus.className = "wiz-client-status-pill";
            wizBadgeStatus.style.display = "inline-flex";
          }
          if (wizInfoBox) {
            wizInfoBox.className = "wiz-client-info-box registered";
            wizInfoBox.innerHTML = `<span>👤 <strong>${escaparHtml(match.nome)}</strong> localizado por ${check.tipo}!</span>`;
            wizInfoBox.style.display = "flex";
          }
        }
      }
    });

    // Busca cliente automático ao digitar Telefone / WhatsApp
    inpWizPhone?.addEventListener("input", () => {
      const val = inpWizPhone.value.trim();
      const digits = val.replace(/\D/g, "");
      if (digits.length >= 10 && window.SJ_DB && window.SJ_DB.clientes) {
        const match = (window.SJ_DB.clientes.listar() || []).find((c) => {
          const d = (c.whatsapp || c.telefone || c.cepTelefone || "").replace(/\D/g, "");
          return d.length >= 10 && d.endsWith(digits.slice(-8));
        });
        if (match) {
          wizardState.clienteSelecionado = match;
          if (inpWizName && (!inpWizName.value || inpWizName.value === "Cliente Balcão")) {
            inpWizName.value = match.nome;
          }
          if (inpWizCpf && !inpWizCpf.value) {
            inpWizCpf.value = match.cnpjCpf || match.cpf || "";
            const check = validarDocumentoCpfOuCnpj(inpWizCpf.value);
            if (wizDocFeedback) {
              wizDocFeedback.textContent = check.mensagem;
              wizDocFeedback.style.color = check.valido ? "#10b981" : "#ef4444";
            }
          }
          if (wizClearBtn) wizClearBtn.style.display = "flex";
          if (wizBadgeStatus) {
            wizBadgeStatus.textContent = "✓ Cliente Cadastrado";
            wizBadgeStatus.className = "wiz-client-status-pill";
            wizBadgeStatus.style.display = "inline-flex";
          }
        }
      }
    });

    // Seleção de Forma de Pagamento (PIX | Dinheiro | Débito | Crédito)
    document.querySelectorAll("[data-pay-method]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const method = btn.dataset.payMethod;
        wizardState.metodoPagamento = method;

        document.querySelectorAll("[data-pay-method]").forEach((b) => {
          b.classList.toggle("active", b === btn);
        });

        const wrapCred = document.getElementById("wiz-credit-installments-wrap");
        if (wrapCred) {
          wrapCred.style.display = method === "credito" ? "flex" : "none";
        }
      });
    });

    // Seleção de Desconto à Vista (0% ou 5% OFF)
    document.querySelectorAll("[data-wiz-discount]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pct = Number(btn.dataset.wizDiscount) || 0;
        wizardState.descontoPercentual = pct;

        document.querySelectorAll("[data-wiz-discount]").forEach((b) => {
          b.classList.toggle("active", b === btn);
        });

        atualizarResumoFinanceiroWizard();
      });
    });

    // Submissão do Assistente -> Gera o Orçamento Timbrado e Avança para Adicionar Itens
    function executarGeracaoOrcamentoWizard(e) {
      if (e) e.preventDefault();

      const nomeCliente = document.getElementById("wiz-client-name")?.value.trim() || "Cliente Balcão";
      const telefoneCliente = document.getElementById("wiz-client-phone")?.value.trim() || "";
      const cpfCliente = document.getElementById("wiz-client-cpf")?.value.trim() || "";

      if (cpfCliente) {
        const checkWizDoc = validarDocumentoCpfOuCnpj(cpfCliente);
        if (!checkWizDoc.valido) {
          const inpWizCpfEl = document.getElementById("wiz-client-cpf");
          atualizarFeedbackVisualCpfCnpj(inpWizCpfEl, true);
          inpWizCpfEl?.focus();
          mostrarToast(checkWizDoc.mensagem, "error");
          alert(checkWizDoc.mensagem);
          return;
        }
      }

      // Procura dados do cliente no banco ou no objeto selecionado
      let clienteSalvo = wizardState.clienteSelecionado;
      if (!clienteSalvo && window.SJ_DB && window.SJ_DB.clientes) {
        const listaCli = window.SJ_DB.clientes.listar() || [];
        const digitsDoc = cpfCliente.replace(/\D/g, "");
        clienteSalvo = listaCli.find((c) => {
          if (digitsDoc && (c.cnpjCpf || c.cpf) && (c.cnpjCpf || c.cpf).replace(/\D/g, "") === digitsDoc) return true;
          return (c.nome || "").toLowerCase() === nomeCliente.toLowerCase();
        });
      }

      // Auto-salva ou atualiza o cliente na base de dados (CRM)
      if (window.SJ_DB && window.SJ_DB.clientes && nomeCliente && nomeCliente !== "Cliente Balcão") {
        try {
          const novoClienteObj = {
            id: clienteSalvo?.id || ("cli-" + Date.now()),
            nome: nomeCliente,
            cnpjCpf: cpfCliente,
            cpf: cpfCliente,
            whatsapp: telefoneCliente,
            cepTelefone: telefoneCliente,
            endereco: clienteSalvo?.endereco || "",
            bairroCidadeUf: clienteSalvo?.bairroCidadeUf || "Umuarama / PR",
            email: clienteSalvo?.email || "",
            origem: clienteSalvo?.origem || "Orçamento Timbrado"
          };
          window.SJ_DB.clientes.salvar(novoClienteObj);
          clienteSalvo = novoClienteObj;
        } catch (_) { }
      }

      const subtotal = (wizardState.itens || []).reduce(
        (acc, it) => acc + (Number(it.qtd) || 0) * (Number(it.precoUnitario) || 0),
        0
      );
      const descontoReais = wizardState.descontoPercentual === 5
        ? Number((subtotal * 0.05).toFixed(2))
        : 0;

      // Monta texto da Forma de Pagamento
      const mapPagamento = {
        pix: "PIX à Vista (Chave CNPJ: 66.275.129/0001-10)",
        dinheiro: "Dinheiro à Vista",
        debito: "Cartão de Débito",
        credito: document.getElementById("wiz-credit-installments")?.value || "Cartão de Crédito"
      };
      let textoPagamento = mapPagamento[wizardState.metodoPagamento] || mapPagamento.pix;
      if (wizardState.descontoPercentual === 5) {
        textoPagamento += " — Com 5% de Desconto à Vista aplicado";
      }

      const numeroOrcamento = (state.orcamentoMetadados && state.orcamentoMetadados.numero)
        ? state.orcamentoMetadados.numero
        : gerarNumeroOrcamento();

      const novosMetadados = {
        numero: numeroOrcamento,
        data: obterDataHojeFormatada(),
        status: "pendente",
        validade: "15 dias",
        frete: 0,
        desconto: descontoReais,
        formaPagamento: textoPagamento,
        prazoEntrega: "Pronta Entrega / Imediato",
        observacoes: "Produtos novos com garantia oficial Grupo SJ. Suporte técnico especializado na Av. Portugal, 6759 - Umuarama/PR.",
        cliente: {
          nome: nomeCliente,
          cnpjCpf: cpfCliente,
          endereco: clienteSalvo?.endereco || "",
          bairroCidadeUf: clienteSalvo?.bairroCidadeUf || "Umuarama / PR",
          cepTelefone: telefoneCliente,
          email: clienteSalvo?.email || ""
        }
      };

      fecharAssistenteOrcamento();

      abrirEmissorOrcamento({
        itens: wizardState.itens,
        metadados: novosMetadados
      });

      // Salva automaticamente no histórico de orçamentos
      if (window.SJ_DB && window.SJ_DB.orcamentos) {
        try {
          window.SJ_DB.orcamentos.salvar({
            vendedor: state.usuarioGoogle ? state.usuarioGoogle.nome : "Thiago Novais (Loja SJ)",
            status: "pendente",
            metadados: state.orcamentoMetadados,
            itens: state.itensOrcamento
          });
        } catch (_) { }
      }

      mostrarToast(`📄 Orçamento <strong>${numeroOrcamento}</strong> pronto! Adicione os produtos e imprima/envie.`, "success");
    }

    document.getElementById("form-quote-wizard")?.addEventListener("submit", executarGeracaoOrcamentoWizard);
    document.getElementById("btn-wizard-submit")?.addEventListener("click", (e) => {
      const form = document.getElementById("form-quote-wizard");
      if (form && !form.checkValidity()) {
        form.reportValidity();
        return;
      }
      executarGeracaoOrcamentoWizard(e);
    });

    // Botões da Barra Exclusiva do Vendedor Autenticado (#admin-vendor-topbar)
    document.getElementById("admin-bar-btn-cms")?.addEventListener("click", () => {
      abrirPainelAdminCms("produtos");
    });

    document.getElementById("admin-bar-btn-scanner")?.addEventListener("click", () => {
      abrirPainelAdminCms("consulta-qr");
      iniciarCameraLeitorQr();
    });

    document.getElementById("admin-bar-btn-clients")?.addEventListener("click", () => {
      abrirPainelAdminCms("clientes");
    });

    document.getElementById("crm-btn-open-scanner-quick")?.addEventListener("click", () => {
      selecionarAbaCms("consulta-qr");
      iniciarCameraLeitorQr();
    });

    document.getElementById("crm-top-btn-qr-shortcut")?.addEventListener("click", () => {
      selecionarAbaCms("consulta-qr");
      iniciarCameraLeitorQr();
    });

    document.getElementById("crm-top-btn-clients-shortcut")?.addEventListener("click", () => {
      selecionarAbaCms("clientes");
    });

    document.getElementById("header-btn-quote")?.addEventListener("click", () => {
      abrirEmissorOuPedirLogin();
    });

    document.getElementById("admin-bar-btn-history")?.addEventListener("click", () => {
      abrirModalHistoricoOrcamentos();
    });

    document.getElementById("admin-bar-btn-users")?.addEventListener("click", () => {
      abrirPainelAdminCms("equipe");
    });

    document.getElementById("admin-bar-btn-logout")?.addEventListener("click", () => {
      const nome = state.usuarioGoogle ? state.usuarioGoogle.nome : "vendedor";
      if (confirm(`Deseja encerrar a sessão de ${nome} e voltar ao site público?`)) {
        fazerLogoutGoogle();
        fecharPainelAdminCms();
        if (window.location.hash === "#admin" || window.location.hash === "#orcamento") {
          history.replaceState(null, "", window.location.pathname);
        }
      }
    });

    // =====================================================================
    // EVENTOS DO PAINEL DE GESTÃO DO SITE (/ADMIN CMS: PRODUTOS & BANNER)
    // =====================================================================
    window.addEventListener("sj-catalogo-sincronizado", () => {
      atualizarSiteAposEdicaoCms();
      if (document.getElementById("cms-products-grid")) {
        renderizarListaProdutosCms();
        atualizarContadoresEstoqueKpiCms();
        preencherFormularioBannerCms();
      }
      if (document.getElementById("cms-qr-lookup-grid") && cmsState.abaAtiva === "consulta-qr") {
        renderizarGradeConsultaQr();
      }
    });

    document.getElementById("close-admin-cms-btn")?.addEventListener("click", () => {
      fecharPainelAdminCms();
    });

    document.getElementById("modal-admin-cms")?.addEventListener("click", (e) => {
      if (e.target && e.target.id === "modal-admin-cms") {
        fecharPainelAdminCms();
      }
    });

    document.querySelectorAll("[data-cms-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        selecionarAbaCms(btn.dataset.cmsTab);
      });
    });

    document.getElementById("crm-top-btn-equipe-shortcut")?.addEventListener("click", () => {
      selecionarAbaCms("equipe");
    });

    document.getElementById("crm-btn-open-quote")?.addEventListener("click", () => {
      fecharPainelAdminCms();
      abrirEmissorOuPedirLogin();
    });

    document.getElementById("crm-btn-open-history")?.addEventListener("click", () => {
      fecharPainelAdminCms();
      abrirModalHistoricoOrcamentos();
    });

    // Filtros de estoque via KPIs clicáveis e select no CRM
    document.querySelectorAll("[data-cms-stock-kpi]").forEach((card) => {
      card.addEventListener("click", () => {
        const val = card.dataset.cmsStockKpi || "todos";
        cmsState.estoqueFiltro = val;
        document.querySelectorAll("[data-cms-stock-kpi]").forEach((c) => {
          c.classList.toggle("active", c === card);
        });
        const sel = document.getElementById("cms-stock-filter-select");
        if (sel) sel.value = val;
        renderizarListaProdutosCms();
      });
    });

    document.getElementById("cms-stock-filter-select")?.addEventListener("change", (e) => {
      const val = e.target.value || "todos";
      cmsState.estoqueFiltro = val;
      cmsState.paginaSkus = 1;
      document.querySelectorAll("[data-cms-stock-kpi]").forEach((c) => {
        c.classList.toggle("active", c.dataset.cmsStockKpi === val);
      });
      renderizarListaProdutosCms();
    });

    // Switcher de Modo de Visão: Famílias de Produtos vs Todas as Cores e SKUs Individuais
    document.querySelectorAll("[data-cms-view-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const modo = btn.dataset.cmsViewMode || "modelos";
        cmsState.modoVisao = modo;
        cmsState.paginaSkus = 1;
        document.querySelectorAll("[data-cms-view-mode]").forEach((b) => {
          b.classList.toggle("active", b === btn);
        });
        atualizarContadoresEstoqueKpiCms();
        renderizarListaProdutosCms();
      });
    });

    function limparBuscaAdminRestaurandoFiltros() {
      cmsState.busca = "";
      if (cmsState.filtrosAntesBusca) {
        cmsState.marcaFiltro = cmsState.filtrosAntesBusca.marca || "todas";
        cmsState.formatoBambuFiltro = cmsState.filtrosAntesBusca.formato || "todos";
        cmsState.tipoFilamentoFiltro = cmsState.filtrosAntesBusca.tipo || "todos";
        cmsState.filtrosAntesBusca = null;
      }
      const buscaEl = document.getElementById("cms-product-search");
      if (buscaEl) buscaEl.value = "";
      cmsState.paginaSkus = 1;
      renderizarListaProdutosCms();
    }

    function abrirModalDuplicadosCatalogoCms() {
      const dlg = document.getElementById("cms-dupes-dialog");
      const listEl = document.getElementById("cms-dupes-list");
      if (!dlg || !listEl) return;
      const todos = gerarListaSkusCms(false);
      const mapa = new Map();
      todos.forEach((s) => {
        if (!s.codNumero) return;
        if (!mapa.has(s.codNumero)) mapa.set(s.codNumero, []);
        mapa.get(s.codNumero).push(s);
      });
      const grupos = Array.from(mapa.entries()).filter(([, arr]) => arr.length > 1);
      if (grupos.length === 0) {
        listEl.innerHTML = `<div style="padding:20px; text-align:center; color:#15803d; font-weight:700;">Nenhum código repetido ativo no catálogo!</div>`;
      } else {
        listEl.innerHTML = grupos.map(([cod, arr]) => `
          <div class="cms-dupe-group">
            <div class="cms-dupe-group-head">Código #${escaparHtml(cod)} (${arr.length} registros)</div>
            <div class="cms-dupe-cards">
              ${arr.map((it) => `
                <div class="cms-dupe-item">
                  <strong style="font-size:0.86rem; color:#0f172a;">${escaparHtml(it.corNome || it.nome)}</strong>
                  <span style="font-size:0.76rem; color:#64748b;">Lista: ${escaparHtml(it.modeloNome)} · ${escaparHtml(it.preco)}</span>
                  <button type="button" class="btn-cms-secondary" data-keep-dupe-cod="${escaparHtml(cod)}" data-keep-dupe-pal="${escaparHtml(it.chavePaleta || "")}" data-keep-dupe-idx="${it.corIndex}">
                    Manter este e ocultar o outro
                  </button>
                </div>
              `).join("")}
            </div>
          </div>
        `).join("");

        listEl.querySelectorAll("[data-keep-dupe-cod]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            const cod = btn.dataset.keepDupeCod;
            const keepPal = btn.dataset.keepDupePal;
            const keepIdx = Number(btn.dataset.keepDupeIdx);
            const grp = mapa.get(cod) || [];
            const paletasTouched = new Set();
            grp.forEach((other) => {
              if (other.chavePaleta === keepPal && other.corIndex === keepIdx) return;
              const arrPal = window.SITE_DATA?.[other.chavePaleta];
              if (Array.isArray(arrPal) && arrPal[other.corIndex]) {
                arrPal[other.corIndex].oculto = true;
                arrPal[other.corIndex].metadata = { ...(arrPal[other.corIndex].metadata || {}), oculto: true };
                paletasTouched.add(other.chavePaleta);
              }
            });
            for (const pKey of paletasTouched) {
              if (window.SJ_DB?.catalogo?.salvarPaletaCores) {
                await window.SJ_DB.catalogo.salvarPaletaCores(pKey, window.SITE_DATA[pKey]);
              }
            }
            mostrarToast(`Duplicado do código #${cod} ocultado (nenhum dado foi apagado).`, "success");
            abrirModalDuplicadosCatalogoCms();
            renderizarListaProdutosCms();
          });
        });
      }
      if (typeof dlg.showModal === "function" && !dlg.open) dlg.showModal();
    }

    // Abas de categoria no Catálogo Admin
    document.querySelectorAll("[data-cms-cat]").forEach((pill) => {
      pill.addEventListener("click", () => {
        cmsState.categoriaFiltro = pill.dataset.cmsCat || "filamentos";
        cmsState.paginaSkus = 1;
        renderizarListaProdutosCms();
      });
    });

    // Filtros de Marca, Formato Bambu Lab, Tipo e Status
    document.querySelectorAll("[data-cms-brand]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (analisarBuscaFilamento(cmsState.busca).ativa) limparBuscaAdminRestaurandoFiltros();
        cmsState.marcaFiltro = btn.dataset.cmsBrand || "todas";
        if (cmsState.marcaFiltro !== "Bambu Lab") cmsState.formatoBambuFiltro = "todos";
        cmsState.paginaSkus = 1;
        renderizarListaProdutosCms();
      });
    });

    document.querySelectorAll("[data-cms-format]").forEach((btn) => {
      btn.addEventListener("click", () => {
        cmsState.formatoBambuFiltro = btn.dataset.cmsFormat || "todos";
        cmsState.paginaSkus = 1;
        renderizarListaProdutosCms();
      });
    });

    document.querySelectorAll("[data-cms-fil-type]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (analisarBuscaFilamento(cmsState.busca).ativa) limparBuscaAdminRestaurandoFiltros();
        cmsState.tipoFilamentoFiltro = btn.dataset.cmsFilType || "todos";
        cmsState.paginaSkus = 1;
        renderizarListaProdutosCms();
      });
    });

    document.querySelectorAll("[data-cms-stock-chip]").forEach((btn) => {
      btn.addEventListener("click", () => {
        cmsState.estoqueFiltro = btn.dataset.cmsStockChip || "todos";
        cmsState.paginaSkus = 1;
        renderizarListaProdutosCms();
      });
    });

    document.getElementById("btn-cms-unclassified-chip")?.addEventListener("click", () => {
      cmsState.semClassificacaoFiltro = !cmsState.semClassificacaoFiltro;
      cmsState.paginaSkus = 1;
      renderizarListaProdutosCms();
    });

    let timerBuscaAdmin = null;
    document.getElementById("cms-product-search")?.addEventListener("input", (e) => {
      const novoTexto = e.target.value || "";
      clearTimeout(timerBuscaAdmin);
      timerBuscaAdmin = setTimeout(() => {
        const antesAtiva = analisarBuscaFilamento(cmsState.busca).ativa;
        const depoisAtiva = analisarBuscaFilamento(novoTexto).ativa;
        if (!antesAtiva && depoisAtiva) {
          cmsState.filtrosAntesBusca = {
            marca: cmsState.marcaFiltro,
            formato: cmsState.formatoBambuFiltro,
            tipo: cmsState.tipoFilamentoFiltro
          };
        } else if (antesAtiva && !depoisAtiva && cmsState.filtrosAntesBusca) {
          cmsState.marcaFiltro = cmsState.filtrosAntesBusca.marca || "todas";
          cmsState.formatoBambuFiltro = cmsState.filtrosAntesBusca.formato || "todos";
          cmsState.tipoFilamentoFiltro = cmsState.filtrosAntesBusca.tipo || "todos";
          cmsState.filtrosAntesBusca = null;
        }
        cmsState.busca = novoTexto;
        cmsState.paginaSkus = 1;
        renderizarListaProdutosCms();
      }, 150);
    });

    document.getElementById("cms-search-clear-btn")?.addEventListener("click", () => {
      limparBuscaAdminRestaurandoFiltros();
      document.getElementById("cms-product-search")?.focus();
    });

    document.getElementById("btn-cms-clear-search-banner")?.addEventListener("click", () => {
      limparBuscaAdminRestaurandoFiltros();
    });

    document.getElementById("cms-catalog-clear-filters")?.addEventListener("click", () => {
      cmsState.busca = "";
      cmsState.filtrosAntesBusca = null;
      cmsState.marcaFiltro = "todas";
      cmsState.formatoBambuFiltro = "todos";
      cmsState.tipoFilamentoFiltro = "todos";
      cmsState.estoqueFiltro = "todos";
      cmsState.semClassificacaoFiltro = false;
      cmsState.paginaSkus = 1;
      const busca = document.getElementById("cms-product-search");
      if (busca) busca.value = "";
      renderizarListaProdutosCms();
      busca?.focus();
    });

    document.getElementById("btn-cms-review-dupes")?.addEventListener("click", abrirModalDuplicadosCatalogoCms);
    document.getElementById("btn-cms-dupes-close")?.addEventListener("click", () => document.getElementById("cms-dupes-dialog")?.close?.());
    document.getElementById("btn-cms-dupes-backup")?.addEventListener("click", () => {
      const payload = JSON.stringify(window.SITE_DATA || {}, null, 2);
      const blob = new Blob([payload], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `backup-catalogo-lojasj3d-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      mostrarToast("Backup JSON do catálogo baixado com sucesso!", "success");
    });

    document.querySelectorAll("#btn-cms-new-product, #btn-novo-produto-cms").forEach((btn) => {
      btn.addEventListener("click", () => {
        abrirEditorProdutoCms(null);
      });
    });

    document.getElementById("btn-cms-back-to-list")?.addEventListener("click", () => {
      voltarParaListaProdutosCms();
    });

    document.getElementById("btn-cms-cancel-product")?.addEventListener("click", () => {
      voltarParaListaProdutosCms();
    });

    // Sincronizar preço texto -> valor numérico automaticamente no editor de produto
    document.getElementById("cms-prod-preco-vista")?.addEventListener("input", (e) => {
      const num = extrairNumeroDePrecoBR(e.target.value);
      const valInput = document.getElementById("cms-prod-preco-valor");
      if (valInput && num > 0) {
        valInput.value = num.toFixed(2);
      }
    });

    // Upload de foto principal do produto
    document.getElementById("input-cms-prod-file")?.addEventListener("change", async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const dataUrl = await comprimirImagemUpload(file, 900, 0.85);
        const inpUrl = document.getElementById("cms-prod-imagem");
        const prev = document.getElementById("cms-prod-img-preview");
        if (inpUrl) inpUrl.value = dataUrl;
        if (prev) prev.src = dataUrl;
      } catch (err) {
        mostrarToast(err.message || "Erro ao processar imagem.", "warning");
        e.target.value = "";
      }
    });

    document.getElementById("cms-prod-imagem")?.addEventListener("input", (e) => {
      const prev = document.getElementById("cms-prod-img-preview");
      if (prev && e.target.value.trim()) {
        prev.src = e.target.value.trim();
      }
    });

    // Adicionar nova linha na Ficha Técnica do Produto
    document.getElementById("btn-cms-add-spec")?.addEventListener("click", () => {
      const container = document.getElementById("cms-specs-list");
      if (!container) return;
      const idx = container.querySelectorAll(".cms-spec-row").length;
      const row = document.createElement("div");
      row.className = "cms-spec-row";
      row.innerHTML = `
        <input type="text" class="cms-spec-key" placeholder="Característica (ex: Garantia)" />
        <input type="text" class="cms-spec-val" placeholder="Descrição / Valor" />
        <button type="button" class="btn-cms-remove-row" title="Remover linha">&times;</button>
      `;
      row.querySelector(".btn-cms-remove-row")?.addEventListener("click", () => row.remove());
      container.appendChild(row);
    });

    // Aplicar Preço em Massa para todas as cores da linha de filamento
    document.getElementById("btn-cms-apply-bulk-price")?.addEventListener("click", () => {
      const raw = document.getElementById("cms-bulk-color-price")?.value.trim();
      if (!raw) {
        mostrarToast("Digite o novo preço (ex: R$ 84,90) para aplicar nas cores desta linha.", "warning");
        return;
      }
      const precoFormatado = formatarTextoPrecoPadrao(raw);
      const valorNumerico = extrairNumeroDePrecoBR(precoFormatado);
      cmsState.coresTempEditando.forEach((cor) => {
        cor.preco = precoFormatado;
        if (valorNumerico > 0) cor.valor = valorNumerico;
      });
      renderizarListaCoresFilamentoCms();
      const precoVistaInput = document.getElementById("cms-prod-preco-vista");
      const precoValorInput = document.getElementById("cms-prod-preco-valor");
      if (precoVistaInput) precoVistaInput.value = precoFormatado;
      if (precoValorInput && valorNumerico > 0) precoValorInput.value = valorNumerico.toFixed(2);
      mostrarToast(`Preço ${precoFormatado} aplicado em todas as cores! Clique em Salvar Produto para confirmar.`, "success");
    });

    // Adicionar nova cor na linha de filamento
    document.getElementById("btn-cms-add-color")?.addEventListener("click", () => {
      cmsState.coresTempEditando.push({
        nome: "Nova Cor 1kg",
        cod: String(Math.floor(200 + Math.random() * 700)),
        preco: document.getElementById("cms-prod-preco-vista")?.value || "R$ 84,90",
        valor: Number(document.getElementById("cms-prod-preco-valor")?.value) || 79.9,
        hex: "#F04E23",
        filtroCss: "none",
        usaFotoCatalogoDireta: true,
        imgCatalogo: document.getElementById("cms-prod-imagem")?.value || "assets/produtos/pla-maxprint.jpg"
      });
      renderizarListaCoresFilamentoCms();
    });

    ligarPainelEdicaoCorCms();

    // Salvar Produto Editado ou Novo
    document.getElementById("form-cms-product")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const id = document.getElementById("cms-prod-id")?.value.trim() || ("prod-" + Date.now());
      const existente = (window.SITE_DATA.catalogo || []).find((p) => p.id === id) || {};

      const nome = document.getElementById("cms-prod-nome")?.value.trim() || "Produto Loja SJ";
      const categoria = document.getElementById("cms-prod-categoria")?.value || "impressoras";
      const subtitulo = document.getElementById("cms-prod-subtitulo")?.value.trim() || "";
      const precoVista = formatarTextoPrecoPadrao(document.getElementById("cms-prod-preco-vista")?.value.trim() || "");
      const precoValorRaw = Number(document.getElementById("cms-prod-preco-valor")?.value);
      const precoVistaValor = !isNaN(precoValorRaw) && precoValorRaw > 0
        ? precoValorRaw
        : extrairNumeroDePrecoBR(precoVista);
      const marca = document.getElementById("cms-prod-marca")?.value.trim() || "Loja SJ 3D";
      const precoParcelado = document.getElementById("cms-prod-preco-parcelado")?.value.trim() || "";
      const tagDestaque = document.getElementById("cms-prod-tag")?.value.trim() || "";
      const estoqueStatus = document.getElementById("cms-prod-estoque")?.value || "disponivel";
      const imagem = document.getElementById("cms-prod-imagem")?.value.trim() || "assets/produtos/impressora-a1_mini.jpg";

      const sel1Raw = document.getElementById("cms-prod-select1")?.value || "";
      const sel2Raw = document.getElementById("cms-prod-select2")?.value || "";
      const select1Opcoes = sel1Raw.split(",").map((s) => s.trim()).filter(Boolean);
      const select2Opcoes = sel2Raw.split(",").map((s) => s.trim()).filter(Boolean);

      // Coleta Ficha Técnica
      const fichaTecnica = {};
      document.querySelectorAll("#cms-specs-list .cms-spec-row").forEach((row) => {
        const k = row.querySelector(".cms-spec-key")?.value.trim();
        const v = row.querySelector(".cms-spec-val")?.value.trim();
        if (k && v) fichaTecnica[k] = v;
      });

      const produtoAtualizado = {
        ...existente,
        id,
        nome,
        nomeCustomizado: true,
        categoria,
        marca,
        subtitulo,
        precoVista,
        precoVistaValor,
        precoParcelado,
        tagDestaque,
        estoqueStatus,
        imagem,
        imagemCustomizada: imagem !== existente.imagem ? true : Boolean(existente.imagemCustomizada),
        opcoesCustomizadas: true,
        select1Opcoes: select1Opcoes.length > 0 ? select1Opcoes : (existente.select1Opcoes || ["Padrão"]),
        select2Opcoes: select2Opcoes.length > 0 ? select2Opcoes : (existente.select2Opcoes || ["Padrão"]),
        fichaTecnica
      };

      const submitBtn = e.target.querySelector("button[type='submit']");
      const origSubmitText = submitBtn ? submitBtn.textContent : "";
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "⏳ Salvando no banco global...";
      }

      // Linha de filamento: o preço do card é separado do preço de cada cor.
      // Se ele mudou, pergunta se deve valer também para todas as cores (que é o que a tabela e a página da cor mostram).
      const corFocoIdx = cmsState.corFocoEditando;
      if (cmsState.chavePaletaEditando && Array.isArray(cmsState.coresTempEditando)) {
        const precoLinhaMudou = precoVistaValor > 0
          && extrairNumeroDePrecoBR(cmsState.precoLinhaOriginal) !== precoVistaValor;
        if (precoLinhaMudou && cmsState.coresTempEditando.length > 0) {
          const qtd = cmsState.coresTempEditando.length;
          const aplicar = confirm(
            `O preço do card da linha mudou para ${textoPrecoPadraoCms(precoVistaValor)}.\n\n` +
            `Aplicar esse preço também nas ${qtd} cores desta linha?\n\n` +
            `OK = aplicar em todas as cores · Cancelar = mudar só o card da linha`
          );
          if (aplicar) {
            cmsState.coresTempEditando.forEach((c) => {
              c.preco = textoPrecoPadraoCms(precoVistaValor);
              c.valor = precoVistaValor;
            });
          }
        }
        normalizarPrecosCoresCms(cmsState.coresTempEditando);
      }
      const corSalvaNome = (corFocoIdx !== null && corFocoIdx !== undefined && cmsState.coresTempEditando[corFocoIdx])
        ? limparNomeCorPadraoCms(cmsState.coresTempEditando[corFocoIdx].nome, cmsState.chavePaletaEditando)
        : null;

      let resProd = { ok: true, nuvem: false };
      let resCores = { ok: true, nuvem: true };
      try {
        // Se estava editando uma paleta de cores de filamento, salva também a paleta
        if (cmsState.chavePaletaEditando && Array.isArray(cmsState.coresTempEditando)) {
          window.SITE_DATA[cmsState.chavePaletaEditando] = JSON.parse(JSON.stringify(cmsState.coresTempEditando));
          if (window.SJ_DB && window.SJ_DB.catalogo) {
            await window.SJ_DB.catalogo.salvarPaletaCores(
              cmsState.chavePaletaEditando,
              window.SITE_DATA[cmsState.chavePaletaEditando]
            );
            // salvarPaletaCores devolve true/false; o resultado da nuvem fica em ultimoStatusNuvem
            const st = window.SJ_DB.catalogo.ultimoStatusNuvem || {};
            resCores = { ok: true, nuvem: st.nuvemOk !== false, erro: st.erro || null };
          }
        }

        if (window.SJ_DB && window.SJ_DB.catalogo) {
          // salvarProduto devolve o produto salvo, não o status: lê o status da nuvem logo depois
          await window.SJ_DB.catalogo.salvarProduto(produtoAtualizado);
          const st = window.SJ_DB.catalogo.ultimoStatusNuvem || {};
          resProd = { ok: true, nuvem: st.nuvemOk === true, erro: st.erro || null };
        } else {
          const idx = window.SITE_DATA.catalogo.findIndex((p) => p.id === id);
          if (idx >= 0) window.SITE_DATA.catalogo[idx] = produtoAtualizado;
          else window.SITE_DATA.catalogo.push(produtoAtualizado);
        }
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = origSubmitText;
        }
      }

      atualizarSiteAposEdicaoCms();
      voltarParaListaProdutosCms();
      if (resProd && resProd.nuvem && (!resCores || resCores.nuvem !== false)) {
        const alvoSalvo = corSalvaNome
          ? `<strong>Cor "${escaparHtml(corSalvaNome)}"</strong> (${escaparHtml(nome)}) salva`
          : `<strong>Produto "${escaparHtml(nome)}"</strong> salvo`;
        mostrarToast(`✅ ${alvoSalvo} no catálogo e no site.`, "success");
      } else {
        const erroMsg = resProd?.erro || resCores?.erro || "verifique se as migrations do Supabase foram executadas.";
        mostrarToast(`⚠️ Salvo localmente, mas não sincronizou na nuvem: ${escaparHtml(erroMsg)}`, "warning");
      }
    });

    // Upload de imagem de fundo para o Banner de Promoções
    document.getElementById("input-cms-ban-file")?.addEventListener("change", async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const dataUrl = await comprimirImagemUpload(file, 1500, 0.84);
        const inp = document.getElementById("cms-ban-imagem");
        const prev = document.getElementById("cms-ban-img-preview");
        if (inp) inp.value = dataUrl;
        if (prev) prev.src = dataUrl;
      } catch (err) {
        mostrarToast(err.message || "Erro ao processar imagem.", "warning");
        e.target.value = "";
      }
    });

    document.getElementById("cms-ban-imagem")?.addEventListener("input", (e) => {
      const prev = document.getElementById("cms-ban-img-preview");
      if (prev && e.target.value.trim()) {
        prev.src = e.target.value.trim();
      }
    });

    document.getElementById("btn-cms-ban-default-img")?.addEventListener("click", () => {
      const padraoUrl = "assets/produtos/banner-sorteio-natal-wide.jpg";
      const inp = document.getElementById("cms-ban-imagem");
      const prev = document.getElementById("cms-ban-img-preview");
      if (inp) inp.value = padraoUrl;
      if (prev) prev.src = padraoUrl;
    });

    // Salvar Banner de Promoções da Capa
    document.getElementById("form-cms-banner")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const getVal = (id) => document.getElementById(id)?.value.trim() || "";
      const getCheck = (id) => Boolean(document.getElementById(id)?.checked);

      const novoBanner = {
        ativo: getCheck("cms-ban-ativo"),
        exibirBannerSecaoImpressoras: getCheck("cms-ban-secao-imp"),
        exibirCuponsCarrinho: getCheck("cms-ban-cupons-carrinho"),
        estilo: getVal("cms-ban-estilo") || "sorteio",
        imagemFundo: getVal("cms-ban-imagem") || "assets/produtos/banner-sorteio-natal-wide.jpg",
        badge: getVal("cms-ban-badge"),
        dataSorteio: getVal("cms-ban-data"),
        tituloKicker: getVal("cms-ban-kicker"),
        tituloPrincipal: getVal("cms-ban-titulo"),
        subtituloPremio: getVal("cms-ban-subtitulo"),
        precoDestaque: getVal("cms-ban-preco-destaque"),
        btn1Texto: getVal("cms-ban-btn1-txt"),
        btn1Url: getVal("cms-ban-btn1-url"),
        btn2Texto: getVal("cms-ban-btn2-txt"),
        btn2Url: getVal("cms-ban-btn2-url"),
        vipBannerAtivo: getCheck("cms-ban-vip-ativo"),
        vipBannerDesktopImg: getVal("cms-ban-vip-desktop-img") || "assets/banners/desktop/comunidade-vip.png",
        vipBannerDesktopWebp: (getVal("cms-ban-vip-desktop-img") || "").endsWith("comunidade-vip.png") ? "assets/banners/desktop/comunidade-vip.webp" : "",
        vipBannerMobileImg: getVal("cms-ban-vip-mobile-img") || "assets/banners/mobile/comunidade-vip.png",
        vipBannerMobileWebp: (getVal("cms-ban-vip-mobile-img") || "").endsWith("comunidade-vip.png") ? "assets/banners/mobile/comunidade-vip.webp" : "",
        vipBannerTitulo: getVal("cms-ban-vip-titulo") || "Comunidade Loja SJ — Sua conexão com o universo 3D",
        vipBannerSubtitulo: getVal("cms-ban-vip-subtitulo") || "Tudo em um só lugar: suporte e dúvidas, promoções da loja, novidades e lançamentos",
        regrasCards: [
          {
            tag: getVal("cms-rule1-tag"),
            titulo: getVal("cms-rule1-title"),
            texto: getVal("cms-rule1-text")
          },
          {
            tag: getVal("cms-rule2-tag"),
            titulo: getVal("cms-rule2-title"),
            texto: getVal("cms-rule2-text")
          },
          {
            tag: getVal("cms-rule3-tag"),
            titulo: getVal("cms-rule3-title"),
            texto: getVal("cms-rule3-text")
          }
        ]
      };

      if (window.SJ_DB && window.SJ_DB.catalogo) {
        await window.SJ_DB.catalogo.salvarBanner(novoBanner);
      } else {
        window.SITE_DATA.bannerPromocao = novoBanner;
      }

      state.heroSlideAtivo = 0;
      atualizarSiteAposEdicaoCms();
      mostrarToast("✅ Banner de Promoções atualizado com sucesso!", "success");
    });

    // Botões de Exportação e Restauração na Aba 3 do CMS
    document.getElementById("btn-cms-download-dados")?.addEventListener("click", () => {
      if (window.SJ_DB && window.SJ_DB.catalogo) {
        window.SJ_DB.catalogo.baixarArquivoDadosJs();
        mostrarToast("📥 Arquivo dados.js atualizado baixado com sucesso!", "success");
      }
    });

    document.getElementById("btn-cms-export-json")?.addEventListener("click", () => {
      if (window.SJ_DB && window.SJ_DB.backup) {
        window.SJ_DB.backup.baixarBackupArquivo();
        mostrarToast("📦 Backup completo (.json) baixado com sucesso!", "success");
      }
    });

    document.getElementById("btn-cms-reset-factory")?.addEventListener("click", async () => {
      if (
        confirm(
          "Deseja restaurar todos os produtos, fotos, preços e o banner para o padrão original de fábrica?"
        )
      ) {
        if (window.SJ_DB && window.SJ_DB.catalogo) {
          await window.SJ_DB.catalogo.restaurarPadraoFabrica();
        }
        renderizarListaProdutosCms();
        preencherFormularioBannerCms();
        atualizarSiteAposEdicaoCms();
        mostrarToast("🔄 Catálogo e Banner restaurados para o padrão original de fábrica!", "success");
      }
    });

    // Configurações do Supabase no CMS (Aba 4)
    document.getElementById("btn-cms-save-supabase")?.addEventListener("click", () => {
      const url = document.getElementById("cms-supabase-url")?.value?.trim();
      const key = document.getElementById("cms-supabase-key")?.value?.trim();
      if (!url || !key) {
        mostrarToast("⚠️ Preencha a URL do Projeto e a Anon Key do Supabase.", "warning");
        return;
      }
      if (window.SJ_SUPABASE) {
        const salvou = window.SJ_SUPABASE.salvarConfig(url, key);
        if (salvou) {
          atualizarStatusSupabaseNoCms();
          mostrarToast("⚡ Credenciais do Supabase salvas com sucesso!", "success");
        } else {
          mostrarToast("❌ Erro ao salvar credenciais.", "error");
        }
      }
    });

    document.getElementById("btn-cms-test-supabase")?.addEventListener("click", async () => {
      if (!window.SJ_SUPABASE || !window.SJ_SUPABASE.isConfigured()) {
        mostrarToast("⚠️ Salve as credenciais primeiro para testar.", "warning");
        return;
      }
      const client = window.SJ_SUPABASE.getClient();
      if (!client) {
        mostrarToast("❌ Falha ao inicializar o cliente Supabase.", "error");
        return;
      }
      try {
        const { error } = await client.from("configuracoes_site").select("chave").limit(1);
        if (error) {
          mostrarToast(`⚠️ Supabase respondeu: ${error.message}`, "warning");
        } else {
          mostrarToast("✅ Conexão com o Supabase testada e funcionando com sucesso!", "success");
        }
      } catch (err) {
        mostrarToast(`❌ Erro ao conectar com o Supabase: ${err.message}`, "error");
      }
    });

    // Link de Acesso Restrito (/admin) no Rodapé
    document.getElementById("footer-admin-link")?.addEventListener("click", (e) => {
      e.preventDefault();
      abrirPainelAdminCms("produtos");
    });

    // Botão "Fazer Orçamento Timbrado" na Caixa Lateral
    document.getElementById("btn-cart-to-quote")?.addEventListener("click", () => {
      importarCarrinhoParaOrcamento();
    });

    // Verifica se acessou via /admin, ?admin ou #admin para abrir Login & Senha ou Painel Admin
    function verificarRotaAdminOuHash() {
      // Se já estiver no painel administrativo (/admin ou admin.html), NUNCA executa redirecionamento
      if (document.getElementById("admin-standalone-app") || document.getElementById("admin-standalone-auth-gate")) {
        return false;
      }

      const path = (window.location.pathname || "").toLowerCase();
      const hash = (window.location.hash || "").toLowerCase();

      // Se a URL já contiver "admin", já está na página de gestão
      if (path.includes("admin")) {
        return false;
      }

      // Se estiver no site público (index.html) e acessar via hash #admin ou #painel
      const ehHashAdmin = hash === "#admin" || hash === "#painel";
      if (ehHashAdmin) {
        window.location.href = "admin.html";
        return true;
      }
      return false;
    }

    // Leitura do endereço inicial na URL (suporta ?q=, ?material=, ?produto=, ?categoria=, ?busca= e #hashes legados)
    const initialParams = new URLSearchParams(window.location.search || "");
    const paramProduto = initialParams.get("produto");
    const paramCat = initialParams.get("categoria");
    const paramBusca = initialParams.get("busca");
    const paramFilQ = initialParams.get("q");
    const initialHash = window.location.hash || "";

    if (!verificarRotaAdminOuHash()) {
      if (paramProduto) {
        abrirPaginaProduto(paramProduto, null, false);
      } else if (paramCat === "filamentos" || paramFilQ !== null || initialParams.has("material") || initialParams.has("linha") || initialHash === "#filamentos") {
        aplicarLinhaFilamentoDaUrl(initialParams);
        aplicarFiltrosFilamentoDaUrl(initialParams);
        navegarParaCategoria("filamentos", false);
      } else if (paramCat && ["home", "impressoras", "pecas", "manutencao", "catalogo", "todos"].includes(paramCat)) {
        navegarParaCategoria(paramCat, false);
      } else if (paramBusca && paramBusca.trim()) {
        state.busca = paramBusca.trim();
        const searchTop = document.getElementById("global-search-input");
        const searchInline = document.getElementById("inline-search-input");
        if (searchTop) searchTop.value = state.busca;
        if (searchInline) searchInline.value = state.busca;
        navegarParaCategoria("todos", false);
      } else if (initialHash === "#orcamento") {
        abrirEmissorOuPedirLogin();
      } else if (initialHash.startsWith("#produto-")) {
        const id = initialHash.replace("#produto-", "");
        abrirPaginaProduto(id, null, false);
      } else if (initialHash.startsWith("#cat-")) {
        const cat = initialHash.replace("#cat-", "");
        navegarParaCategoria(cat, false);
      } else if (["#home", "#filamentos", "#impressoras", "#pecas", "#manutencao", "#catalogo", "#todos"].includes(initialHash)) {
        const cat = initialHash.replace("#", "");
        navegarParaCategoria(cat, false);
      } else if (initialHash === "#cadastro" || initialHash === "#signup") {
        abrirModalAuthCliente("signup");
      } else if (initialHash === "#login" || initialHash === "#entrar") {
        abrirModalAuthCliente("login");
      } else if (
        initialHash === "#minha-conta" ||
        initialHash === "#conta" ||
        initialHash === "#dados"
      ) {
        navegarParaCategoria("minha-conta", false);
        if (initialHash === "#dados") {
          renderizarAreaCliente("dados");
        }
      }
    }

    window.addEventListener("hashchange", () => {
      verificarRotaAdminOuHash();
    });

    // Suporte ao botão "Voltar" do navegador / celular
    window.addEventListener("popstate", (e) => {
      const hash = window.location.hash || "";
      const paramsNow = new URLSearchParams(window.location.search || "");
      const qProd = paramsNow.get("produto");
      const qCat = paramsNow.get("categoria");
      if (hash === "#orcamento") {
        abrirEmissorOuPedirLogin();
        return;
      }
      if (state.emissorAberto) {
        fecharEmissorOrcamento();
        return;
      }

      if (hash === "#cadastro" || hash === "#signup") {
        abrirModalAuthCliente("signup");
        return;
      } else if (hash === "#login" || hash === "#entrar") {
        abrirModalAuthCliente("login");
        return;
      } else {
        const modalAuth = document.getElementById("modal-client-auth");
        if (modalAuth && modalAuth.style.display !== "none") {
          fecharModalAuthCliente();
        }
      }

      const stateObj = e.state;
      if (stateObj && stateObj.view === "pdp" && stateObj.itemId) {
        abrirPaginaProduto(stateObj.itemId, null, false);
      } else if (qCat === "filamentos" || paramsNow.has("q") || paramsNow.has("material") || paramsNow.has("linha") || hash === "#filamentos") {
        fecharPaginaProduto(false, false);
        aplicarLinhaFilamentoDaUrl(paramsNow);
        if (!aplicarFiltrosFilamentoDaUrl(paramsNow)) {
          state.busca = "";
          state.hubFilamentoBuscaMarca = "todas";
          state.hubFilamentoBuscaMaterial = "todos";
        }
        navegarParaCategoria("filamentos", false);
      } else if (stateObj && stateObj.view === "cat" && stateObj.cat) {
        fecharPaginaProduto(false, false);
        navegarParaCategoria(stateObj.cat, false);
      } else if (qProd) {
        abrirPaginaProduto(qProd, null, false);
      } else if (qCat && ["home", "filamentos", "impressoras", "pecas", "manutencao", "catalogo", "todos"].includes(qCat)) {
        fecharPaginaProduto(false, false);
        navegarParaCategoria(qCat, false);
      } else {
        if (hash.startsWith("#produto-")) {
          const id = hash.replace("#produto-", "");
          abrirPaginaProduto(id, null, false);
        } else if (hash.startsWith("#cat-")) {
          const cat = hash.replace("#cat-", "");
          fecharPaginaProduto(false, false);
          navegarParaCategoria(cat, false);
        } else if (["#home", "#filamentos", "#impressoras", "#pecas", "#manutencao", "#catalogo", "#todos"].includes(hash)) {
          const cat = hash.replace("#", "");
          fecharPaginaProduto(false, false);
          navegarParaCategoria(cat, false);
        } else if (
          hash === "#minha-conta" ||
          hash === "#conta" ||
          hash === "#dados"
        ) {
          fecharPaginaProduto(false, false);
          navegarParaCategoria("minha-conta", false);
          if (hash === "#dados") {
            renderizarAreaCliente("dados");
          }
        } else {
          fecharPaginaProduto(false, false);
          navegarParaCategoria("home", false);
        }
      }
    });

    // Barra de Avisos Discreta (1 aviso por vez, rotação suave, pausa no hover, botão fechar)
    const promoBar = document.getElementById("top-promo-marquee-bar");
    const promoRotatorBtn = document.getElementById("top-promo-rotator-btn");
    const promoRotatorText = document.getElementById("top-promo-rotator-text");
    const promoCloseBtn = document.getElementById("top-promo-close-btn");

    if (promoBar && sessionStorage.getItem("sj_promo_bar_closed") === "1") {
      promoBar.style.display = "none";
    } else if (promoBar && promoRotatorBtn && promoRotatorText) {
      const construirAvisosTopo = () => {
        const minPla = typeof window._sjObterMenorPrecoFilamento === "function"
          ? window._sjObterMenorPrecoFilamento("pla")
          : "";
        const minPetg = typeof window._sjObterMenorPrecoFilamento === "function"
          ? window._sjObterMenorPrecoFilamento("petg")
          : "";
        const lista = [];
        if (minPla) {
          lista.push({ html: `PLA a partir de <strong>${escaparHtml(minPla)}</strong>`, cat: "filamentos" });
        }
        if (minPetg) {
          lista.push({ html: `PETG a partir de <strong>${escaparHtml(minPetg)}</strong>`, cat: "filamentos" });
        }
        if (!lista.length) {
          lista.push({ html: 'Filamentos PLA e PETG com <strong>pronta entrega</strong>', cat: "filamentos" });
        }
        lista.push({ html: 'Frete grátis em Umuarama a partir de <strong>5 filamentos</strong>', cat: "filamentos" });
        lista.push({ html: 'Impressoras Bambu Lab a pronta entrega em <strong>até 10x</strong>', cat: "impressoras" });
        lista.push({ html: 'Revenda autorizada oficial <strong>Bambu Lab &amp; Masterprint</strong>', cat: "home" });
        return lista;
      };

      let avisosTopo = construirAvisosTopo();
      let idxAviso = 0;
      let timerAviso = null;
      let pausado = false;

      const aplicarAviso = (novoIdx, imediato = false) => {
        avisosTopo = construirAvisosTopo();
        idxAviso = (novoIdx + avisosTopo.length) % avisosTopo.length;
        const av = avisosTopo[idxAviso];
        if (imediato) {
          promoRotatorText.innerHTML = av.html;
          promoRotatorBtn.dataset.navCat = av.cat;
          return;
        }
        promoRotatorText.classList.add("is-fading");
        setTimeout(() => {
          promoRotatorText.innerHTML = av.html;
          promoRotatorBtn.dataset.navCat = av.cat;
          promoRotatorText.classList.remove("is-fading");
        }, 160);
      };

      // Atualiza imediatamente ao carregar o catálogo e em qualquer mudança via Realtime
      window._sjAtualizarAvisosTopo = () => aplicarAviso(idxAviso, true);
      aplicarAviso(0, true);

      const iniciarRotacaoAvisos = () => {
        if (timerAviso) clearInterval(timerAviso);
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        timerAviso = setInterval(() => {
          if (!pausado) aplicarAviso(idxAviso + 1);
        }, 4500);
      };

      promoBar.addEventListener("mouseenter", () => { pausado = true; });
      promoBar.addEventListener("mouseleave", () => { pausado = false; });
      promoBar.addEventListener("focusin", () => { pausado = true; });
      promoBar.addEventListener("focusout", () => { pausado = false; });
      iniciarRotacaoAvisos();

      promoCloseBtn?.addEventListener("click", (e) => {
        e.stopPropagation();
        if (timerAviso) clearInterval(timerAviso);
        promoBar.style.display = "none";
        try { sessionStorage.setItem("sj_promo_bar_closed", "1"); } catch (_) { }
      });
    }

    // Atalhos da Barra Fixa Inferior Mobile
    document.querySelectorAll("#sj-mobile-bottom-nav [data-mbnav]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const acao = btn.dataset.mbnav;
        if (acao === "home") {
          e.preventDefault();
          navegarParaCategoria("home");
        } else if (acao === "search") {
          e.preventDefault();
          const drop = document.getElementById("search-bar-drop");
          const inp = document.getElementById("global-search-input");
          if (drop) drop.classList.add("open");
          window.scrollTo({ top: 0, behavior: "smooth" });
          setTimeout(() => inp?.focus(), 140);
        }
      });
    });

    // Navegação do Menu do Topo
    document.querySelectorAll("[data-nav-cat]").forEach((link) => {
      link.addEventListener("click", (e) => {
        e.preventDefault();
        const cat = link.dataset.navCat;
        navegarParaCategoria(cat);
      });
    });

    // Botões de escolher Marca de Filamento (Todos | Somente Bambu Lab | Somente MaxPrint)
    document.querySelectorAll("[data-filament-brand]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const marcaClicada = btn.dataset.filamentBrand;
        state.marcaFilamentoFiltro = marcaClicada;
        if (marcaClicada === "Bambu Lab" || marcaClicada === "MaxPrint") {
          state.hubFilamentoMarcaAtiva = marcaClicada;
        }
        document.querySelectorAll("[data-filament-brand]").forEach((b) => {
          b.classList.toggle("active", b === btn);
        });
        renderizarCatalogoCompleto();
      });
    });

    // Busca na Lupa com Autocomplete Visual ao Vivo e Busca Rápida Inline na Barra do Catálogo
    const toggleSearchBtn = document.getElementById("toggle-search-btn");
    const searchDrop = document.getElementById("search-bar-drop");
    const searchInput = document.getElementById("global-search-input");
    const globalSearchClearBtn = document.getElementById("global-search-clear-btn");
    const searchLiveDropdown = document.getElementById("search-live-dropdown");
    const inlineSearchInput = document.getElementById("inline-search-input");
    const inlineSearchClearBtn = document.getElementById("inline-search-clear-btn");

    function sincronizarBotaoLimpar() {
      if (inlineSearchClearBtn) {
        const temTextoInline = Boolean(inlineSearchInput && inlineSearchInput.value.trim().length > 0);
        inlineSearchClearBtn.style.display = temTextoInline ? "inline-flex" : "none";
      }
      if (globalSearchClearBtn) {
        const temTextoGlobal = Boolean(searchInput && searchInput.value.trim().length > 0);
        globalSearchClearBtn.style.display = temTextoGlobal ? "inline-flex" : "none";
      }
    }

    function renderizarSugestoesBuscaAoVivo(termoRaw) {
      if (!searchLiveDropdown) return;
      const termo = String(termoRaw || "").trim().toLowerCase();
      if (!termo) {
        searchLiveDropdown.style.display = "none";
        searchLiveDropdown.innerHTML = "";
        return;
      }

      const resultados = [];
      const parsedBusca = analisarBuscaFilamento(termoRaw);
      const tokensBusca = normFilTexto(termoRaw).split(/\s+/).filter(Boolean);
      const termoNorm = normFilTexto(termoRaw);

      // 1. Produtos (impressoras, peças, serviços e linhas de filamento): todas as palavras, sem diferenciar acento
      if (parsedBusca.ativa && !parsedBusca.isNumericQuery) {
        (window.SITE_DATA.catalogo || []).forEach((item) => {
          if (!item || item.oculto || item.arquivado) return;
          const nomeMarcaExibicao = item.marca === "MaxPrint" ? "Masterprint" : (item.marca || "");
          const alvoProd = normFilTexto(`${item.nome} ${item.subtitulo || ""} ${nomeMarcaExibicao} ${item.marca || ""} ${item.grupoCatalogo || ""}`);
          if (!tokensBusca.every((t) => alvoProd.includes(t))) return;
          resultados.push({
            tipo: "produto",
            score: normFilTexto(item.nome).startsWith(termoNorm) ? 1 : 3,
            itemId: item.id,
            corIdx: null,
            titulo: item.nome,
            sub: [nomeMarcaExibicao, item.subtitulo].filter(Boolean).join(" • "),
            preco: item.precoVista || "Sob consulta",
            img: item.imagem,
            hex: null,
            cod: "",
            esgotado: item.estoqueStatus === "esgotado"
          });
        });
      }

      // 2. Cores de filamento: mesmo índice da página de filamentos (código exato primeiro, sem acento,
      //    tolera 1 letra errada e ignora cores ocultas/arquivadas)
      if (parsedBusca.ativa) {
        obterIndiceFilamentosGlobal().forEach((entry) => {
          const m = avaliarMatchFilamento(entry, parsedBusca);
          if (!m.ok) return;
          // Sobe quem tem a palavra buscada no próprio nome da cor (ex.: "preto" antes de cores da mesma família)
          const palavrasNome = entry.normNome.split(/[^a-z0-9]+/).filter(Boolean);
          const acertaNome = parsedBusca.isNumericQuery || parsedBusca.tokens.some((t) => !/^\d+$/.test(t) && (
            entry.normNome.includes(t) ||
            (t.length >= 4 && palavrasNome.some((w) => Math.abs(w.length - t.length) <= 1 && distanciaEdicaoMax1(w, t)))
          ));
          const nomeLinha = String(entry.item?.nome || entry.materialLabel || "").replace(" — 1.75mm (1 kg)", "");
          resultados.push({
            tipo: "cor",
            score: m.score + (acertaNome ? 0 : 5),
            itemId: entry.itemId,
            corIdx: entry.originalIdx,
            corObj: entry.cor,
            marca: entry.marcaKey,
            titulo: `${nomeLinha} — ${entry.nomeLimpo}`,
            sub: [entry.codDigits ? `CÓD. ${entry.codDigits}` : "", entry.marcaLabel, entry.stCor === "esgotado" ? "Esgotado" : ""].filter(Boolean).join(" • "),
            preco: entry.precoExibir,
            img: entry.imgUrl,
            hex: entry.cor?.hex || null,
            cod: entry.codDigits,
            esgotado: entry.stCor === "esgotado"
          });
        });
      }

      resultados.sort((a, b) => (a.score - b.score) || (Number(a.esgotado) - Number(b.esgotado)));
      const topResultados = resultados.slice(0, 7);

      if (topResultados.length === 0) {
        const termoEscapado = escaparHtml(termoRaw);
        const waUrl = `https://wa.me/5544991351318?text=${encodeURIComponent(
          `Olá Loja SJ 3D! Procurei por "${termoRaw}" no site e gostaria de saber se vocês têm disponível!`
        )}`;
        searchLiveDropdown.innerHTML = `
          <div class="search-live-empty">
            <span>Nenhum item encontrado para <strong>"${termoEscapado}"</strong>.</span>
            <a href="${waUrl}" target="_blank" rel="noopener" class="search-live-wa-link">💬 Consultar no WhatsApp →</a>
          </div>
        `;
        searchLiveDropdown.style.display = "block";
        return;
      }

      searchLiveDropdown.innerHTML = `
        <div class="search-live-header">
          <span>Sugestões rápidas (${resultados.length} ${resultados.length === 1 ? "resultado" : "resultados"})</span>
          <button type="button" class="search-live-see-all" id="btn-search-live-all">
            Ver todos no catálogo (Enter) →
          </button>
        </div>
        <div class="search-live-list">
          ${topResultados
          .map(
            (r, i) => `
              <div class="search-live-item" data-live-idx="${i}">
                <div class="search-live-item-main" data-live-open="${i}">
                  <div class="search-live-thumb-wrap">
                    <img src="${escaparHtml(r.img || "")}" alt="${escaparHtml(r.titulo)}" loading="lazy" />
                    ${r.hex && /^#[0-9a-f]{3,8}$/i.test(r.hex)
                ? `<span class="search-live-color-dot" style="background:${r.hex};"></span>`
                : ""
              }
                  </div>
                  <div class="search-live-info">
                    <strong>${destacarTrechoBuscaSeguro(r.titulo, termoRaw)}</strong>
                    <span>${escaparHtml(r.sub)}</span>
                  </div>
                </div>
                <div class="search-live-right">
                  <strong class="search-live-price">${escaparHtml(r.preco)}</strong>
                  ${r.esgotado
                ? `<span class="search-live-add-btn" aria-disabled="true" style="opacity:.55; cursor:default;">Esgotado</span>`
                : `<button type="button" class="search-live-add-btn" data-live-add="${i}" title="Adicionar direto ao pedido">
                    + Adicionar
                  </button>`
              }
                </div>
              </div>
            `
          )
          .join("")}
        </div>
      `;

      searchLiveDropdown.style.display = "block";

      searchLiveDropdown.querySelector("#btn-search-live-all")?.addEventListener("click", () => {
        state.busca = termoRaw;
        if (inlineSearchInput) inlineSearchInput.value = termoRaw;
        sincronizarBotaoLimpar();
        searchLiveDropdown.style.display = "none";
        searchDrop?.classList.remove("open");
        if (state.categoriaMenu === "home") {
          state.categoriaMenu = "todos";
        }
        fecharPaginaProduto(false);
        atualizarVisaoPrincipal();
      });

      searchLiveDropdown.querySelectorAll("[data-live-open]").forEach((el) => {
        el.addEventListener("click", () => {
          const r = topResultados[Number(el.dataset.liveOpen)];
          if (!r) return;
          searchLiveDropdown.style.display = "none";
          searchDrop?.classList.remove("open");
          abrirPaginaProduto(r.itemId, r.corIdx !== null ? { corIdxInicial: r.corIdx } : null);
        });
      });

      searchLiveDropdown.querySelectorAll("[data-live-add]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const r = topResultados[Number(btn.dataset.liveAdd)];
          if (!r) return;
          if (r.tipo === "cor" && r.corObj) {
            adicionarItemNaCaixa(r.itemId, btn, {
              marca: r.marca,
              detalhe1: r.corObj.tipo || "1KG",
              corObj: r.corObj,
              qtd: 1
            });
          } else {
            adicionarItemNaCaixa(r.itemId, btn);
          }
        });
      });
    }

    if (toggleSearchBtn && searchDrop) {
      toggleSearchBtn.addEventListener("click", () => {
        searchDrop.classList.toggle("open");
        if (searchDrop.classList.contains("open")) {
          searchInput?.focus();
          if (searchInput && searchInput.value.trim()) {
            renderizarSugestoesBuscaAoVivo(searchInput.value);
          }
        } else if (searchLiveDropdown) {
          searchLiveDropdown.style.display = "none";
        }
      });
    }

    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        const valor = e.target.value;
        sincronizarBotaoLimpar();
        renderizarSugestoesBuscaAoVivo(valor);

        // Se o usuário já estiver na visão de catálogo, filtra a grade ao vivo também
        if (state.categoriaMenu !== "home" && !state.produtoDetalheAtivo) {
          state.busca = valor;
          if (inlineSearchInput && inlineSearchInput.value !== state.busca) {
            inlineSearchInput.value = state.busca;
          }
          renderizarCatalogoCompleto();
        }
      });

      searchInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          state.busca = searchInput.value;
          if (inlineSearchInput) inlineSearchInput.value = state.busca;
          sincronizarBotaoLimpar();
          if (searchLiveDropdown) searchLiveDropdown.style.display = "none";
          searchDrop?.classList.remove("open");
          if (state.categoriaMenu === "home" && state.busca.trim() !== "") {
            state.categoriaMenu = "todos";
          }
          fecharPaginaProduto(false);
          atualizarVisaoPrincipal();
        }
      });
    }

    if (globalSearchClearBtn) {
      globalSearchClearBtn.addEventListener("click", () => {
        if (searchInput) searchInput.value = "";
        if (inlineSearchInput) inlineSearchInput.value = "";
        state.busca = "";
        sincronizarBotaoLimpar();
        if (searchLiveDropdown) searchLiveDropdown.style.display = "none";
        if (state.categoriaMenu !== "home") {
          renderizarCatalogoCompleto();
        }
        searchInput?.focus();
      });
    }

    if (inlineSearchInput) {
      inlineSearchInput.addEventListener("input", (e) => {
        state.busca = e.target.value;
        if (searchInput && searchInput.value !== state.busca) {
          searchInput.value = state.busca;
        }
        sincronizarBotaoLimpar();
        renderizarCatalogoCompleto();
      });
    }

    if (inlineSearchClearBtn) {
      inlineSearchClearBtn.addEventListener("click", () => {
        if (inlineSearchInput) inlineSearchInput.value = "";
        if (searchInput) searchInput.value = "";
        state.busca = "";
        sincronizarBotaoLimpar();
        renderizarCatalogoCompleto();
        inlineSearchInput?.focus();
      });
    }

    // Inicializa o Sistema do Cliente e sincroniza Favoritos + Carrinho com o Supabase
    configurarModalAuthCliente();
    atualizarBotaoHeaderConta();
    atualizarBadgeFavoritos();
    sincronizarStatusNotaFiscalCarrinho();
    sincronizarClienteLojaSupabase();
    window.addEventListener("sj-auth-state-changed", () => {
      sincronizarClienteLojaSupabase();
    });

    // Tecla ESC Global para fechar qualquer modal, gaveta ou busca aberta (UX Pro Max)
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      fecharModalRegrasSorteio();
      fecharModalCompararImpressoras();
      fecharModalAuthCliente();
      fecharModalPoliticaPrivacidade();
      fecharModalLgpdSolicitacao();
      fecharGavetaPedido();
      if (searchLiveDropdown) searchLiveDropdown.style.display = "none";
      if (searchDrop && searchDrop.classList.contains("open")) {
        searchDrop.classList.remove("open");
      }
    });

    // Limpar pedido (Coluna Lateral e Gaveta Deslizante)
    const limparTodoPedido = () => {
      state.itensCaixa = [];
      atualizarCaixaLateral();
      atualizarMiniResumoNaPaginaProduto();
      mostrarToast("Pedido limpo.", "warning");
    };
    document.getElementById("btn-clear-box")?.addEventListener("click", limparTodoPedido);
    document.getElementById("drawer-btn-clear-box")?.addEventListener("click", limparTodoPedido);

    // Ícone do Carrinho no Topo e Barra Flutuante -> abrem a aba Carrinho em /conta
    document.getElementById("header-bag-btn")?.addEventListener("click", () => {
      if (!ehPaginaAdminAtual()) {
        window.location.href = "/conta?aba=carrinho";
      } else {
        abrirGavetaPedido();
      }
    });

    document.getElementById("mobile-cart-jump-btn")?.addEventListener("click", (e) => {
      e.stopPropagation();
      abrirGavetaPedido();
    });

    // Fechar a caixinha flutuante do carrinho ao clicar no X
    document.getElementById("mobile-cart-close-btn")?.addEventListener("click", (e) => {
      e.stopPropagation();
      state.barraCarrinhoDispensada = true;
      const mobileBar = document.getElementById("mobile-floating-cart");
      if (mobileBar) {
        mobileBar.classList.remove("visible");
        mobileBar.style.display = "none";
      }
    });

    document.getElementById("mobile-floating-cart")?.addEventListener("click", () => {
      abrirGavetaPedido();
    });

    // Fechar Gaveta Deslizante do Pedido
    document.getElementById("close-cart-drawer-btn")?.addEventListener("click", () => {
      fecharGavetaPedido();
    });
    document.getElementById("drawer-btn-continue")?.addEventListener("click", () => {
      fecharGavetaPedido();
    });
    document.getElementById("cart-drawer-overlay")?.addEventListener("click", (e) => {
      if (e.target && e.target.id === "cart-drawer-overlay") {
        fecharGavetaPedido();
      }
    });

    // Botão Vendedor "Fazer Orçamento Timbrado" dentro da Gaveta Deslizante
    document.getElementById("drawer-btn-cart-to-quote")?.addEventListener("click", () => {
      fecharGavetaPedido();
      importarCarrinhoParaOrcamento();
    });

    // Finalizar Pedido -> Envia para o WhatsApp da Loja SJ 3D (44) 99135-1318 (Sem Cadastro ou Logado)
    document.getElementById("btn-submit-box")?.addEventListener("click", () => {
      enviarPedidoParaWhatsApp();
    });
    document.getElementById("drawer-btn-submit-box")?.addEventListener("click", () => {
      enviarPedidoParaWhatsApp();
    });

    // Fazer Cadastro Completo / Completar Dados a partir do Carrinho (Opção Explícita do Cliente)
    function abrirCadastroOuCompletarDoCarrinho() {
      fecharGavetaPedido();
      if (state.clienteLogado) {
        abrirModalAuthCliente("complete", {
          preMarcarNf: Boolean(state.precisaNotaFiscalPedido || state.clienteLogado.precisaNotaFiscal),
          mensagemTopo: "📝 Complete ou atualize seus dados cadastrais para aprovação fiscal e envio do pedido."
        });
      } else {
        abrirModalAuthCliente("signup");
      }
    }

    document.getElementById("btn-cart-signup")?.addEventListener("click", abrirCadastroOuCompletarDoCarrinho);
    document.getElementById("drawer-btn-cart-signup")?.addEventListener("click", abrirCadastroOuCompletarDoCarrinho);

    // Guardar Pedido / Salvar Orçamento na Conta do Cliente
    document.getElementById("btn-save-box-order")?.addEventListener("click", () => {
      salvarPedidoOuOrcamentoCliente();
    });
    document.getElementById("drawer-btn-save-order")?.addEventListener("click", () => {
      salvarPedidoOuOrcamentoCliente();
    });

    // Inicialização do Menu Sanduíche Mobile (Drawer)
    const mobileMenuToggleBtn = document.getElementById("mobile-menu-toggle-btn");
    const mobileDrawerCloseBtn = document.getElementById("mobile-drawer-close-btn");
    const mobileNavOverlay = document.getElementById("mobile-nav-overlay");

    mobileMenuToggleBtn?.addEventListener("click", () => {
      const drawer = document.getElementById("mobile-nav-drawer");
      if (drawer && drawer.classList.contains("is-open")) {
        fecharMobileDrawer();
      } else {
        abrirMobileDrawer();
      }
    });

    mobileDrawerCloseBtn?.addEventListener("click", () => {
      fecharMobileDrawer();
    });

    mobileNavOverlay?.addEventListener("click", () => {
      fecharMobileDrawer();
    });

    // Tecla Escape fecha o menu mobile
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        const drawer = document.getElementById("mobile-nav-drawer");
        if (drawer && drawer.classList.contains("is-open")) {
          fecharMobileDrawer();
        }
      }
    });

    // Clicar em links ou botões de categoria dentro do drawer fecha o menu automaticamente
    document.querySelectorAll(".mobile-nav-drawer a").forEach((a) => {
      a.addEventListener("click", () => {
        fecharMobileDrawer();
      });
    });

    // Suporte a rolagem horizontal fluida (roda do mouse e arrasto) no dock do menu
    const navDock = document.querySelector(".header-nav.sj-nav-dock");
    if (navDock) {
      navDock.addEventListener(
        "wheel",
        (e) => {
          if (navDock.scrollWidth > navDock.clientWidth) {
            if (e.deltaY !== 0) {
              e.preventDefault();
              navDock.scrollLeft += e.deltaY * 0.9;
            }
          }
        },
        { passive: false }
      );

      let isDown = false;
      let startX = 0;
      let scrollLeft = 0;
      let dragged = false;

      navDock.addEventListener("mousedown", (e) => {
        if (navDock.scrollWidth <= navDock.clientWidth) return;
        isDown = true;
        dragged = false;
        startX = e.pageX - navDock.offsetLeft;
        scrollLeft = navDock.scrollLeft;
      });

      window.addEventListener("mouseup", () => {
        isDown = false;
      });

      navDock.addEventListener("mousemove", (e) => {
        if (!isDown) return;
        const x = e.pageX - navDock.offsetLeft;
        const walk = x - startX;
        if (Math.abs(walk) > 4) {
          dragged = true;
          navDock.scrollLeft = scrollLeft - walk;
        }
      });

      navDock.querySelectorAll("button, a").forEach((btn) => {
        btn.addEventListener(
          "click",
          (e) => {
            if (dragged) {
              e.preventDefault();
              e.stopPropagation();
            }
          },
          true
        );
      });
    }
  });
})();