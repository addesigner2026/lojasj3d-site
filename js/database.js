/**
 * SISTEMA DE DADOS E AUTENTICAÇÃO — LOJA SJ 3D (UMUARAMA - PR)
 * =====================================================================
 * Módulo de Banco de Dados e Autenticação (SJ_DB):
 * - Suporte Híbrido: Sincroniza com API local (Node.js/server.js) e persiste
 *   no armazenamento local (localStorage / IndexedDB) para funcionar
 *   perfeitamente tanto em desenvolvimento local quanto no GitHub Pages.
 * - Gerenciamento de Usuários e Vendedores (Google OAuth e E-mail/Senha).
 * - Gerenciamento de Clientes (com autocompletar automático).
 * - Gerenciamento de Orçamentos com status comercial (Pendente, Aprovado, Faturado, Cancelado).
 * - Backup em 1 clique (Exportação e Importação de JSON).
 */

(function (root, factory) {
  if (typeof define === "function" && define.amd) {
    define([], factory);
  } else if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.SJ_DB = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const STORAGE_KEYS = {
    USUARIO_ATIVO: "sj_db_auth_user_v1",
    USUARIOS_TABELA: "sj_db_usuarios_v1",
    CLIENTES_TABELA: "sj_db_clientes_v1",
    ORCAMENTOS_TABELA: "sj_db_orcamentos_v1",
    CONFIG_TABELA: "sj_db_config_v1",
    CATALOGO_CUSTOM: "sj_db_catalogo_custom_v2"
  };

  // Snapshot original do SITE_DATA para permitir restaurar padrão de fábrica
  const SITE_DATA_FACTORY =
    typeof window !== "undefined" && window.SITE_DATA
      ? JSON.parse(JSON.stringify(window.SITE_DATA))
      : null;

  const ADMIN_MASTER_EMAIL = "jt.designer21@gmail.com";

  // Função utilitária de hashing SHA-256 no navegador para proteger senhas contra exposição em texto plano
  async function hashSenha(senha) {
    if (!senha) return "";
    try {
      if (typeof window !== "undefined" && window.crypto && window.crypto.subtle && typeof TextEncoder !== "undefined") {
        const buffer = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(senha));
        return Array.from(new Uint8Array(buffer))
          .map((b) => b.toString(16).padStart(2, "0"))
          .join("");
      }
    } catch (_) {}
    let hash = 0;
    for (let i = 0; i < senha.length; i++) {
      hash = (hash << 5) - hash + senha.charCodeAt(i);
      hash |= 0;
    }
    return "legacy_" + Math.abs(hash).toString(16);
  }

  // Administrador Oficial Master da Loja SJ 3D (senha protegida com hash criptográfico SHA-256)
  const USUARIO_PADRAO = {
    id: "usr-admin-master",
    nome: "Thiago Novais (Admin Oficial)",
    email: ADMIN_MASTER_EMAIL,
    senhaHash: "84f42efb145bdfb59d0a60ae69cbc65356e0dd74b505b3ede2392acf541693ba",
    cargo: "Administrador Oficial",
    tipo: "operador",
    status: "aprovado",
    isMaster: true,
    foto: null,
    ativo: true,
    criadoEm: "2026-11-06T00:00:00.000Z"
  };

  const CLIENTES_PADRAO = [
    {
      id: "cli-1",
      nome: "Cliente Balcão - Loja SJ 3D",
      cnpjCpf: "66.275.129/0001-10",
      endereco: "Avenida Portugal, 6759",
      bairroCidadeUf: "Zona 1A - Umuarama/PR",
      cepTelefone: "(44) 99135-1318",
      email: "jt.designer21@gmail.com"
    }
  ];

  // Estado interno do Banco
  const state = {
    usuarioAtual: null,
    conectadoComServidor: false,
    authListeners: []
  };

  // Utilitários de Armazenamento Local Seguro
  function lerLocal(key, valorPadrao) {
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        const item = window.localStorage.getItem(key);
        if (item) return JSON.parse(item);
      }
    } catch (e) {
      console.warn(`[SJ_DB] Erro ao ler ${key}:`, e);
    }
    return valorPadrao;
  }

  function gravarLocal(key, valor) {
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem(key, JSON.stringify(valor));
        return true;
      }
    } catch (e) {
      console.warn(`[SJ_DB] Erro ao gravar ${key}:`, e);
    }
    return false;
  }

  function normalizarListaUsuarios(lista) {
    let usuarios = Array.isArray(lista) ? lista : [];
    // Remove o antigo usuário padrão de demonstração (contato@gruposj.com.br / 123456)
    usuarios = usuarios.filter(
      (u) => u && u.id !== "usr-admin-1" && String(u.email || "").toLowerCase() !== "contato@gruposj.com.br"
    );

    const idxMaster = usuarios.findIndex(
      (u) => String(u.email || "").toLowerCase() === ADMIN_MASTER_EMAIL
    );

    if (idxMaster === -1) {
      usuarios.unshift({ ...USUARIO_PADRAO });
    } else {
      usuarios[idxMaster] = {
        ...USUARIO_PADRAO,
        ...usuarios[idxMaster],
        email: ADMIN_MASTER_EMAIL,
        senhaHash: usuarios[idxMaster].senhaHash || USUARIO_PADRAO.senhaHash,
        status: "aprovado",
        isMaster: true,
        ativo: true
      };
    }

    return usuarios.map((u) => {
      const ehMaster = String(u.email || "").toLowerCase() === ADMIN_MASTER_EMAIL;
      const status = ehMaster ? "aprovado" : (u.status || (u.ativo ? "aprovado" : "pendente"));
      return {
        ...u,
        status,
        isMaster: ehMaster,
        ativo: status === "aprovado"
      };
    });
  }

  // Inicializa tabelas locais se estiverem vazias
  function inicializarTabelas() {
    const usuariosBrutos = lerLocal(STORAGE_KEYS.USUARIOS_TABELA, null);
    const usuariosNormalizados = normalizarListaUsuarios(usuariosBrutos);
    gravarLocal(STORAGE_KEYS.USUARIOS_TABELA, usuariosNormalizados);

    const clientes = lerLocal(STORAGE_KEYS.CLIENTES_TABELA, null);
    if (!clientes || !Array.isArray(clientes)) {
      gravarLocal(STORAGE_KEYS.CLIENTES_TABELA, CLIENTES_PADRAO);
    }

    const orcamentos = lerLocal(STORAGE_KEYS.ORCAMENTOS_TABELA, null);
    if (!orcamentos || !Array.isArray(orcamentos)) {
      gravarLocal(STORAGE_KEYS.ORCAMENTOS_TABELA, []);
    }

    // Carrega sessão ativa e valida se ainda é um administrador aprovado
    const sessaoSalva = lerLocal(STORAGE_KEYS.USUARIO_ATIVO, null);
    if (sessaoSalva && sessaoSalva.email) {
      const emailSessao = String(sessaoSalva.email).toLowerCase();
      const encontrado = usuariosNormalizados.find(
        (u) => String(u.email || "").toLowerCase() === emailSessao
      );
      if (encontrado && encontrado.status === "aprovado" && encontrado.ativo) {
        state.usuarioAtual = {
          ...sessaoSalva,
          status: "aprovado",
          isMaster: encontrado.isMaster,
          ehEquipe: true
        };
      } else {
        state.usuarioAtual = null;
        if (typeof window !== "undefined" && window.localStorage) {
          window.localStorage.removeItem(STORAGE_KEYS.USUARIO_ATIVO);
        }
      }
    } else {
      state.usuarioAtual = null;
    }
  }

  // Notifica ouvintes de mudança na autenticação
  function notificarAuth() {
    state.authListeners.forEach((cb) => {
      try {
        cb(state.usuarioAtual);
      } catch (err) {
        console.error("[SJ_DB] Erro no listener de auth:", err);
      }
    });
  }

  // Tentativa assíncrona de sincronização com o servidor local (server.js)
  async function testarConexaoServidor() {
    if (typeof window === "undefined" || !window.fetch) return false;
    try {
      const res = await fetch("/api/status", { method: "GET", headers: { Accept: "application/json" } });
      if (res.ok) {
        state.conectadoComServidor = true;
        return true;
      }
    } catch (_) {
      state.conectadoComServidor = false;
    }
    return false;
  }

  // Chamada de API com fallback para o armazenamento local
  async function chamarApiOuLocal(endpoint, options = {}, fallbackFn) {
    if (state.conectadoComServidor && typeof window !== "undefined" && window.fetch) {
      try {
        const token = state.usuarioAtual?.supabaseSession?.access_token || state.usuarioAtual?.id || "";
        const headers = {
          "Content-Type": "application/json",
          Accept: "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(options.headers || {})
        };
        const res = await fetch(endpoint, {
          ...options,
          headers
        });
        if (res.ok) {
          const dados = await res.json();
          return dados;
        }
      } catch (e) {
        console.warn(`[SJ_DB] Falha na API ${endpoint}, usando fallback local:`, e);
      }
    }
    return fallbackFn();
  }

  // =========================================================================
  // 1. MÓDULO DE AUTENTICAÇÃO (AUTH)
  // =========================================================================

  const auth = {
    // Retorna usuário da sessão atual
    getUsuarioAtual: function () {
      if (!state.usuarioAtual) {
        state.usuarioAtual = lerLocal(STORAGE_KEYS.USUARIO_ATIVO, null);
      }
      return state.usuarioAtual;
    },

    // Permite que o cliente Supabase atualize diretamente o usuário ativo
    definirUsuarioAtivo: function (usuario) {
      state.usuarioAtual = usuario;
      if (usuario) {
        gravarLocal(STORAGE_KEYS.USUARIO_ATIVO, usuario);
      } else if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.removeItem(STORAGE_KEYS.USUARIO_ATIVO);
      }
      notificarAuth();
    },

    // Registra listener para reagir a login/logout
    onAuthStateChanged: function (callback) {
      if (typeof callback === "function") {
        state.authListeners.push(callback);
        callback(auth.getUsuarioAtual());
      }
    },

    // Login com Google (integração Supabase Auth com fallback local)
    loginGoogle: async function (dadosGoogle) {
      if (typeof window !== "undefined" && window.SJ_SUPABASE && window.SJ_SUPABASE.isConfigured()) {
        const resSupa = await window.SJ_SUPABASE.auth.loginGoogle();
        if (resSupa && resSupa.sucesso) {
          return resSupa;
        }
      }

      const email = (dadosGoogle?.email || "").toLowerCase().trim();
      const nome = dadosGoogle?.nome || dadosGoogle?.name || "Vendedor Google";
      const foto = dadosGoogle?.foto || dadosGoogle?.picture || null;

      const usuario = {
        id: "usr-google-" + Date.now(),
        nome: nome,
        email: email,
        cargo: "Vendedor (Google)",
        tipo: "google",
        foto: foto,
        ativo: true,
        ultimoLogin: new Date().toISOString()
      };

      // Salva na lista de usuários locais se ainda não existir
      const usuarios = lerLocal(STORAGE_KEYS.USUARIOS_TABELA, []);
      const existente = usuarios.find((u) => u.email.toLowerCase() === email);
      if (existente) {
        existente.ultimoLogin = new Date().toISOString();
        if (foto) existente.foto = foto;
        gravarLocal(STORAGE_KEYS.USUARIOS_TABELA, usuarios);
        state.usuarioAtual = existente;
      } else {
        usuarios.push(usuario);
        gravarLocal(STORAGE_KEYS.USUARIOS_TABELA, usuarios);
        state.usuarioAtual = usuario;
      }

      gravarLocal(STORAGE_KEYS.USUARIO_ATIVO, state.usuarioAtual);
      notificarAuth();

      // Envia assíncrono para o server se conectado
      chamarApiOuLocal("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ tipo: "google", usuario: state.usuarioAtual })
      }, () => state.usuarioAtual);

      return { sucesso: true, usuario: state.usuarioAtual };
    },

    // Último status real de sincronização da equipe na nuvem
    ultimoStatusNuvem: {
      nuvemOk: false,
      erro: null
    },

    // Sincronização em nuvem da lista de administradores/solicitações via Supabase (quando conectado)
    sincronizarEquipeNuvem: async function (listaSalvar = null, emailRemovido = null) {
      try {
        const removidosLocal = lerLocal("sj_equipe_removidos_v1", []);
        if (emailRemovido) {
          const emRem = String(emailRemovido).toLowerCase().trim();
          if (emRem && !removidosLocal.includes(emRem)) {
            removidosLocal.push(emRem);
            gravarLocal("sj_equipe_removidos_v1", removidosLocal);
          }
        }

        if (Array.isArray(listaSalvar)) {
          const norm = normalizarListaUsuarios(listaSalvar);
          gravarLocal(STORAGE_KEYS.USUARIOS_TABELA, norm);

          let salvouNuvem = false;
          let erroNuvem = null;

          // 1) Tenta gravar diretamente no Supabase Cloud (quando há sessão Supabase Auth Admin)
          try {
            if (typeof window !== "undefined" && window.SJ_SUPABASE && window.SJ_SUPABASE.isConfigured()) {
              const supa = window.SJ_SUPABASE.getClient();
              if (supa) {
                const { error } = await supa.from("configuracoes_site").upsert(
                  {
                    chave: "equipe_admin_v1",
                    valor: { usuarios: norm, removidos: removidosLocal },
                    atualizado_em: new Date().toISOString()
                  },
                  { onConflict: "chave" }
                );
                if (!error) {
                  salvouNuvem = true;
                } else {
                  erroNuvem = error.message || "Permissão negada no Supabase (RLS).";
                }
              }
            }
          } catch (e) {
            erroNuvem = e && e.message ? e.message : "Erro ao conectar ao Supabase.";
          }

          // 2) Fallback via /api/equipe (usa JWT do usuário ou Service Role na Vercel com validação do Admin Master)
          if (!salvouNuvem && typeof window !== "undefined" && window.fetch) {
            try {
              const headers = { "Content-Type": "application/json" };
              try {
                if (window.SJ_SUPABASE && window.SJ_SUPABASE.auth) {
                  const sessao = await window.SJ_SUPABASE.auth.obterSessao();
                  if (sessao && sessao.access_token) {
                    headers.Authorization = `Bearer ${sessao.access_token}`;
                  }
                }
              } catch (_) {}
              try {
                const adminAtivo =
                  auth.getUsuarioAtual() ||
                  JSON.parse(window.localStorage.getItem("loja_sj_sessao_admin_v1") || "null");
                if (adminAtivo && adminAtivo.email) {
                  const reg = norm.find(
                    (u) => String(u.email || "").toLowerCase() === String(adminAtivo.email).toLowerCase()
                  );
                  if (reg && reg.senhaHash) {
                    headers["X-SJ-Admin-Email"] = reg.email;
                    headers["X-SJ-Admin-Hash"] = reg.senhaHash;
                  }
                }
              } catch (_) {}

              const resApi = await fetch("/api/equipe", {
                method: "POST",
                headers,
                cache: "no-store",
                body: JSON.stringify({ usuarios: norm, removidos: removidosLocal })
              });
              if (resApi && resApi.ok) {
                salvouNuvem = true;
                erroNuvem = null;
              } else if (resApi) {
                const errJson = await resApi.json().catch(() => null);
                if (errJson && errJson.mensagem) erroNuvem = errJson.mensagem;
              }
            } catch (_) {}
          }

          auth.ultimoStatusNuvem = {
            nuvemOk: salvouNuvem,
            erro: salvouNuvem ? null : (erroNuvem || "Conecte sua conta Google Admin para sincronizar a equipe.")
          };
          if (typeof window !== "undefined") {
            window.dispatchEvent(new CustomEvent("sj-catalogo-sync-status", { detail: auth.ultimoStatusNuvem }));
          }
          return norm;
        } else {
          const local = normalizarListaUsuarios(lerLocal(STORAGE_KEYS.USUARIOS_TABELA, [USUARIO_PADRAO]));
          let removidos = [...removidosLocal];
          const mapa = new Map();
          local.forEach((u) => {
            const em = String(u.email || "").toLowerCase().trim();
            if (em) mapa.set(em, u);
          });

          let carregouDaNuvem = false;

          // 1) Lista oficial em configuracoes_site (Supabase direto)
          try {
            if (typeof window !== "undefined" && window.SJ_SUPABASE && window.SJ_SUPABASE.isConfigured()) {
              const supa = window.SJ_SUPABASE.getClient();
              if (supa) {
                const { data, error } = await supa
                  .from("configuracoes_site")
                  .select("valor")
                  .eq("chave", "equipe_admin_v1")
                  .maybeSingle();

                if (!error && data && data.valor) {
                  carregouDaNuvem = true;
                  if (Array.isArray(data.valor.removidos)) {
                    removidos = [...new Set([...removidos, ...data.valor.removidos.map((e) => String(e).toLowerCase().trim())])];
                    gravarLocal("sj_equipe_removidos_v1", removidos);
                  }
                  if (Array.isArray(data.valor.usuarios)) {
                    data.valor.usuarios.forEach((u) => {
                      const em = String(u.email || "").toLowerCase().trim();
                      if (em && !removidos.includes(em)) {
                        mapa.set(em, { ...(mapa.get(em) || {}), ...u });
                      }
                    });
                  }
                }

                // 2) Solicitações enviadas de outros aparelhos via termos_consentimento (permitido para anon)
                const { data: reqRows } = await supa
                  .from("termos_consentimento")
                  .select("id, titular_identificador, motivo_revogacao, concedido_em")
                  .eq("finalidade", "solicitacao_acesso_admin")
                  .order("concedido_em", { ascending: false });

                if (Array.isArray(reqRows)) {
                  reqRows.forEach((r) => {
                    try {
                      const parsed = r.motivo_revogacao ? JSON.parse(r.motivo_revogacao) : null;
                      const em = String(parsed?.email || r.titular_identificador || "").toLowerCase().trim();
                      if (em && !removidos.includes(em) && !mapa.has(em)) {
                        mapa.set(em, {
                          id: parsed?.id || "usr-req-" + r.id,
                          nome: parsed?.nome || em.split("@")[0],
                          email: em,
                          senhaHash: parsed?.senhaHash || "",
                          cargo: parsed?.cargo || "Vendedor Autorizado",
                          motivo: parsed?.motivo || "Solicitação via /admin",
                          tipo: "operador",
                          status: "pendente",
                          isMaster: false,
                          foto: null,
                          ativo: false,
                          criadoEm: parsed?.criadoEm || r.concedido_em,
                          ultimoLogin: null
                        });
                      }
                    } catch (_) {}
                  });
                }
              }
            }
          } catch (_) {}

          // 3) Fallback GET /api/equipe se Supabase direto não respondeu
          if (!carregouDaNuvem && typeof window !== "undefined" && window.fetch) {
            try {
              const r = await fetch(`/api/equipe?_t=${Date.now()}`, { cache: "no-store" });
              if (r.ok) {
                const json = await r.json();
                if (json && Array.isArray(json.usuarios)) {
                  json.usuarios.forEach((u) => {
                    const em = String(u.email || "").toLowerCase().trim();
                    if (em && !removidos.includes(em)) {
                      mapa.set(em, { ...(mapa.get(em) || {}), ...u });
                    }
                  });
                }
              }
            } catch (_) {}
          }

          const mesclado = normalizarListaUsuarios(Array.from(mapa.values()));
          gravarLocal(STORAGE_KEYS.USUARIOS_TABELA, mesclado);
          return mesclado;
        }
      } catch (_) {
        return normalizarListaUsuarios(lerLocal(STORAGE_KEYS.USUARIOS_TABELA, [USUARIO_PADRAO]));
      }
    },

    // Login Administrativo Exclusivo na Área Restrita (E-mail e Senha)
    loginEmail: async function (email, senha) {
      const emailLimpo = (email || "").toLowerCase().trim();
      const senhaLimpa = (senha || "").trim();

      if (!emailLimpo || !senhaLimpa) {
        return { sucesso: false, mensagem: "Informe o e-mail e a senha de acesso administrativo." };
      }

      const usuarios = await auth.sincronizarEquipeNuvem();
      const user = usuarios.find((u) => String(u.email || "").toLowerCase() === emailLimpo);

      if (!user) {
        return {
          sucesso: false,
          mensagem: "Este e-mail não possui acesso à Área Restrita. Use a aba 'Solicitar Autorização' para enviar um pedido ao Administrador Oficial."
        };
      }

      if (user.status === "pendente") {
        return {
          sucesso: false,
          mensagem: `⏳ Solicitação em análise! O e-mail ${emailLimpo} aguarda liberação do Administrador Oficial.`
        };
      }

      if (user.status === "bloqueado" || user.ativo === false) {
        return {
          sucesso: false,
          mensagem: "🚫 Acesso bloqueado pelo Administrador Oficial da Loja SJ 3D."
        };
      }

      const hashCalc = await hashSenha(senhaLimpa);
      const confere = user.senhaHash === hashCalc || user.senhaHash === senhaLimpa;
      if (!confere) {
        return { sucesso: false, mensagem: "Senha administrativa incorreta." };
      }
      if (user.senhaHash === senhaLimpa) {
        user.senhaHash = hashCalc;
      }

      user.ultimoLogin = new Date().toISOString();
      await auth.sincronizarEquipeNuvem(usuarios);

      const ehMaster = emailLimpo === ADMIN_MASTER_EMAIL;
      state.usuarioAtual = {
        id: user.id,
        nome: user.nome,
        email: user.email,
        cargo: ehMaster ? "Administrador Oficial" : (user.cargo || "Administrador Autorizado"),
        tipo: "operador",
        status: "aprovado",
        isMaster: ehMaster,
        ehEquipe: true,
        foto: user.foto || null,
        ultimoLogin: user.ultimoLogin
      };

      gravarLocal(STORAGE_KEYS.USUARIO_ATIVO, state.usuarioAtual);
      notificarAuth();

      return { sucesso: true, usuario: state.usuarioAtual };
    },

    // Solicitação de Autorização para ser Administrador (Fica PENDENTE até o Admin Master liberar)
    registrar: async function ({ nome, email, senha, cargo = "Administrador Autorizado", motivo = "" }) {
      const nomeLimpo = (nome || "").trim();
      const emailLimpo = (email || "").toLowerCase().trim();
      const senhaLimpa = (senha || "").trim();

      if (!nomeLimpo || !emailLimpo || !senhaLimpa) {
        return { sucesso: false, mensagem: "Preencha nome, e-mail e a senha desejada." };
      }

      if (senhaLimpa.length < 4) {
        return { sucesso: false, mensagem: "A senha deve ter no mínimo 4 caracteres." };
      }

      const usuarios = await auth.sincronizarEquipeNuvem();
      const existente = usuarios.find((u) => String(u.email || "").toLowerCase() === emailLimpo);

      if (existente) {
        if (existente.status === "pendente") {
          return {
            sucesso: false,
            mensagem: "Já existe uma solicitação pendente para este e-mail. Aguarde a liberação do Administrador Oficial."
          };
        }
        if (existente.status === "bloqueado") {
          return {
            sucesso: false,
            mensagem: "Este e-mail foi bloqueado pelo Administrador Oficial."
          };
        }
        return {
          sucesso: false,
          mensagem: "Este e-mail já está autorizado! Utilize a aba 'Login Administrador' para entrar."
        };
      }

      const senhaCriptografada = await hashSenha(senhaLimpa);
      const novaSolicitacao = {
        id: "usr-req-" + Date.now(),
        nome: nomeLimpo,
        email: emailLimpo,
        senhaHash: senhaCriptografada,
        cargo: cargo || "Administrador Autorizado",
        motivo: (motivo || "").trim(),
        tipo: "operador",
        status: "pendente",
        isMaster: false,
        foto: null,
        ativo: false,
        criadoEm: new Date().toISOString(),
        ultimoLogin: null
      };

      // Remove da lista de removidos caso o e-mail esteja solicitando novamente
      const remAtual = lerLocal("sj_equipe_removidos_v1", []).filter((e) => String(e).toLowerCase() !== emailLimpo);
      gravarLocal("sj_equipe_removidos_v1", remAtual);

      usuarios.push(novaSolicitacao);
      await auth.sincronizarEquipeNuvem(usuarios);

      // Envia também via tabela termos_consentimento (aceita anon via RLS) para garantir entrega entre dispositivos
      try {
        const supa = typeof window !== "undefined" && window.SJ_SUPABASE && window.SJ_SUPABASE.isConfigured()
          ? window.SJ_SUPABASE.getClient()
          : null;
        if (supa) {
          await supa.from("termos_consentimento").insert({
            titular_identificador: emailLimpo,
            titular_tipo: "operador",
            canal: "admin",
            finalidade: "solicitacao_acesso_admin",
            consentimento_concedido: true,
            motivo_revogacao: JSON.stringify(novaSolicitacao)
          });
        }
      } catch (_) {}

      return {
        sucesso: true,
        pendente: true,
        usuario: {
          id: novaSolicitacao.id,
          nome: novaSolicitacao.nome,
          email: novaSolicitacao.email,
          cargo: novaSolicitacao.cargo,
          status: "pendente"
        },
        mensagem: "✅ Solicitação enviada com sucesso! O Administrador Oficial receberá o aviso no painel da Área Restrita para liberar seu acesso."
      };
    },

    // Aprovar (Liberar) ou Bloquear um usuário no painel do Administrador
    alterarStatusUsuario: async function (idOuEmail, novoStatus) {
      const alvo = String(idOuEmail || "").toLowerCase().trim();
      const usuarios = await auth.sincronizarEquipeNuvem();
      const idx = usuarios.findIndex(
        (u) => String(u.id || "").toLowerCase() === alvo || String(u.email || "").toLowerCase() === alvo
      );

      if (idx === -1) {
        return { sucesso: false, mensagem: "Usuário não encontrado." };
      }

      if (String(usuarios[idx].email || "").toLowerCase() === ADMIN_MASTER_EMAIL) {
        return { sucesso: false, mensagem: "O Administrador Oficial Master não pode ser bloqueado." };
      }

      usuarios[idx].status = novoStatus;
      usuarios[idx].ativo = novoStatus === "aprovado";
      usuarios[idx].atualizadoEm = new Date().toISOString();

      await auth.sincronizarEquipeNuvem(usuarios);
      return {
        sucesso: true,
        usuario: usuarios[idx],
        mensagem:
          novoStatus === "aprovado"
            ? `✅ Acesso administrativo LIBERADO para ${usuarios[idx].email}!`
            : `🚫 Acesso administrativo BLOQUEADO para ${usuarios[idx].email}.`
      };
    },

    // Excluir solicitação ou usuário (exceto Admin Master)
    removerUsuario: async function (idOuEmail) {
      const alvo = String(idOuEmail || "").toLowerCase().trim();
      const usuarios = await auth.sincronizarEquipeNuvem();
      const user = usuarios.find(
        (u) => String(u.id || "").toLowerCase() === alvo || String(u.email || "").toLowerCase() === alvo
      );

      if (!user) {
        return { sucesso: false, mensagem: "Registro não encontrado." };
      }

      if (String(user.email || "").toLowerCase() === ADMIN_MASTER_EMAIL) {
        return { sucesso: false, mensagem: "O Administrador Oficial Master não pode ser removido." };
      }

      const filtrados = usuarios.filter(
        (u) => String(u.id || "").toLowerCase() !== alvo && String(u.email || "").toLowerCase() !== alvo
      );
      await auth.sincronizarEquipeNuvem(filtrados, user.email);
      return { sucesso: true, mensagem: `Registro de ${user.email} removido com sucesso.` };
    },

    // Alterar senha do Administrador logado
    alterarSenhaAdmin: async function (email, senhaAtual, novaSenha) {
      const emailLimpo = String(email || "").toLowerCase().trim();
      const sAtual = String(senhaAtual || "").trim();
      const sNova = String(novaSenha || "").trim();

      if (!sAtual || !sNova) {
        return { sucesso: false, mensagem: "Preencha a senha atual e a nova senha." };
      }
      if (sNova.length < 4) {
        return { sucesso: false, mensagem: "A nova senha deve ter pelo menos 4 caracteres." };
      }

      const usuarios = await auth.sincronizarEquipeNuvem();
      const idx = usuarios.findIndex((u) => String(u.email || "").toLowerCase() === emailLimpo);

      if (idx === -1) {
        return { sucesso: false, mensagem: "Administrador não localizado." };
      }

      if (usuarios[idx].senhaHash !== sAtual) {
        return { sucesso: false, mensagem: "A senha atual informada está incorreta." };
      }

      usuarios[idx].senhaHash = sNova;
      usuarios[idx].atualizadoEm = new Date().toISOString();
      await auth.sincronizarEquipeNuvem(usuarios);

      return { sucesso: true, mensagem: "✅ Senha administrativa alterada com sucesso!" };
    },

    // Encerra a sessão administrativa
    logout: async function () {
      state.usuarioAtual = null;
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.removeItem(STORAGE_KEYS.USUARIO_ATIVO);
      }
      notificarAuth();
      return true;
    },

    // Lista todos os usuários e solicitações (sem expor senhaHash)
    listarUsuarios: function () {
      const usuarios = normalizarListaUsuarios(lerLocal(STORAGE_KEYS.USUARIOS_TABELA, [USUARIO_PADRAO]));
      return usuarios.map((u) => ({
        id: u.id,
        nome: u.nome,
        email: u.email,
        cargo: u.cargo,
        motivo: u.motivo || "",
        tipo: u.tipo,
        status: u.status || (u.ativo ? "aprovado" : "pendente"),
        isMaster: Boolean(u.isMaster || String(u.email || "").toLowerCase() === ADMIN_MASTER_EMAIL),
        foto: u.foto,
        ativo: u.status === "aprovado",
        criadoEm: u.criadoEm,
        ultimoLogin: u.ultimoLogin
      }));
    }
  };

  // =========================================================================
  // 2. MÓDULO DE CLIENTES & LEADS (CRM BANCO DE DADOS DE CLIENTES)
  // =========================================================================

  const clientes = {
    // Retorna todos os clientes e leads salvos
    listar: function () {
      const lista = lerLocal(STORAGE_KEYS.CLIENTES_TABELA, CLIENTES_PADRAO);
      return Array.isArray(lista) ? lista : CLIENTES_PADRAO;
    },

    // Sincroniza a base de clientes/leads com o Supabase (configuracoes_site -> clientes_leads_v1)
    sincronizarNuvem: async function (listaParaSalvar = null) {
      try {
        if (typeof window === "undefined" || !window.SJ_SUPABASE || !window.SJ_SUPABASE.isConfigured()) {
          return clientes.listar();
        }
        const supa = window.SJ_SUPABASE.getClient();
        if (!supa) return clientes.listar();

        if (Array.isArray(listaParaSalvar)) {
          gravarLocal(STORAGE_KEYS.CLIENTES_TABELA, listaParaSalvar);
          await supa.from("configuracoes_site").upsert(
            {
              chave: "clientes_leads_v1",
              valor: { clientes: listaParaSalvar },
              atualizado_em: new Date().toISOString()
            },
            { onConflict: "chave" }
          );
          return listaParaSalvar;
        } else {
          const { data, error } = await supa
            .from("configuracoes_site")
            .select("valor")
            .eq("chave", "clientes_leads_v1")
            .maybeSingle();

          const local = clientes.listar();
          if (!error && data && data.valor && Array.isArray(data.valor.clientes)) {
            const nuvem = data.valor.clientes;
            const mapa = new Map();
            const gerarChave = (c) =>
              String(c.id || c.email || c.cnpjCpf || c.cpf || c.nome || "").trim().toLowerCase();
            local.forEach((c) => {
              const k = gerarChave(c);
              if (k) mapa.set(k, c);
            });
            nuvem.forEach((c) => {
              const k = gerarChave(c);
              if (k) mapa.set(k, { ...(mapa.get(k) || {}), ...c });
            });
            const mesclado = Array.from(mapa.values());
            gravarLocal(STORAGE_KEYS.CLIENTES_TABELA, mesclado);
            return mesclado;
          }
          return local;
        }
      } catch (_) {
        return clientes.listar();
      }
    },

    // Salva ou atualiza os dados de um cliente/lead (incluindo dados fiscais e origem do lead)
    salvar: function (dadosCliente) {
      if (!dadosCliente || !dadosCliente.nome) return null;

      const lista = clientes.listar();
      const nomeLimpo = dadosCliente.nome.trim();
      const cnpjCpfLimpo = (dadosCliente.cnpjCpf || dadosCliente.cpf || "").trim();
      const emailLimpo = (dadosCliente.email || "").trim().toLowerCase();
      const idAlvo = (dadosCliente.id || "").trim();

      // Busca por ID, E-mail, CPF/CNPJ se preenchido, ou por Nome
      const idx = lista.findIndex((c) => {
        if (idAlvo && c.id && c.id === idAlvo) return true;
        if (emailLimpo && c.email && c.email.trim().toLowerCase() === emailLimpo) return true;
        if (cnpjCpfLimpo && (c.cnpjCpf || c.cpf) && (c.cnpjCpf || c.cpf).trim() === cnpjCpfLimpo) return true;
        return c.nome && c.nome.toLowerCase() === nomeLimpo.toLowerCase();
      });

      const existente = idx >= 0 ? lista[idx] : {};

      const logradouro = (dadosCliente.logradouro ?? existente.logradouro ?? "").trim();
      const numero = (dadosCliente.numero ?? existente.numero ?? "").trim();
      const complemento = (dadosCliente.complemento ?? existente.complemento ?? "").trim();
      const bairro = (dadosCliente.bairro ?? existente.bairro ?? "").trim();
      const cidade = (dadosCliente.cidade ?? existente.cidade ?? "").trim();
      const uf = (dadosCliente.uf ?? existente.uf ?? "").trim().toUpperCase();
      const cep = (dadosCliente.cep ?? existente.cep ?? "").trim();
      const whatsapp = (dadosCliente.whatsapp || dadosCliente.cepTelefone || existente.whatsapp || existente.cepTelefone || "").trim();

      const enderecoMontado = (dadosCliente.endereco || "").trim() ||
        [logradouro, numero ? `nº ${numero}` : "", complemento].filter(Boolean).join(", ") ||
        (existente.endereco || "");
      const bairroCidadeMontado = (dadosCliente.bairroCidadeUf || "").trim() ||
        [bairro, [cidade, uf].filter(Boolean).join("/")].filter(Boolean).join(" - ") ||
        (existente.bairroCidadeUf || "");

      const clientePronto = {
        ...existente,
        id: idAlvo || existente.id || ("cli-" + Date.now()),
        nome: nomeLimpo,
        cnpjCpf: cnpjCpfLimpo || existente.cnpjCpf || "",
        cpf: cnpjCpfLimpo || existente.cpf || "",
        inscricaoEstadual: (dadosCliente.inscricaoEstadual ?? existente.inscricaoEstadual ?? "").trim(),
        precisaNotaFiscal: dadosCliente.precisaNotaFiscal !== undefined ? Boolean(dadosCliente.precisaNotaFiscal) : Boolean(existente.precisaNotaFiscal),
        cep,
        logradouro,
        numero,
        complemento,
        bairro,
        cidade,
        uf,
        whatsapp,
        endereco: enderecoMontado,
        bairroCidadeUf: bairroCidadeMontado,
        cepTelefone: [cep ? `CEP ${cep}` : "", whatsapp].filter(Boolean).join(" • ") || whatsapp,
        email: emailLimpo || existente.email || "",
        origem: dadosCliente.origem || existente.origem || "Cadastro no Site",
        observacoes: (dadosCliente.observacoes ?? existente.observacoes ?? "").trim(),
        cadastroAprovado: dadosCliente.cadastroAprovado !== undefined ? Boolean(dadosCliente.cadastroAprovado) : Boolean(existente.cadastroAprovado),
        criadoEm: existente.criadoEm || dadosCliente.criadoEm || new Date().toISOString(),
        atualizadoEm: new Date().toISOString()
      };

      if (idx >= 0) {
        lista[idx] = clientePronto;
      } else {
        lista.unshift(clientePronto);
      }

      gravarLocal(STORAGE_KEYS.CLIENTES_TABELA, lista);
      clientes.sincronizarNuvem(lista).catch(() => {});

      chamarApiOuLocal("/api/clientes", {
        method: "POST",
        body: JSON.stringify(clientePronto)
      }, () => clientePronto);

      return clientePronto;
    },

    // Exclui um cliente/lead pelo ID
    excluir: function (id) {
      if (!id) return false;
      const lista = clientes.listar();
      const novaLista = lista.filter((c) => String(c.id) !== String(id));
      if (novaLista.length === lista.length) return false;
      gravarLocal(STORAGE_KEYS.CLIENTES_TABELA, novaLista);
      clientes.sincronizarNuvem(novaLista).catch(() => {});
      return true;
    },

    // Busca clientes por termo (para sugestões, autocompletar e filtro de leads)
    buscar: function (termo) {
      if (!termo || termo.trim().length === 0) return clientes.listar();
      const q = termo.toLowerCase().trim();
      const lista = clientes.listar();
      return lista.filter((c) => {
        return (
          (c.nome && c.nome.toLowerCase().includes(q)) ||
          (c.cnpjCpf && c.cnpjCpf.toLowerCase().includes(q)) ||
          (c.cpf && c.cpf.toLowerCase().includes(q)) ||
          (c.whatsapp && c.whatsapp.toLowerCase().includes(q)) ||
          (c.cepTelefone && c.cepTelefone.toLowerCase().includes(q)) ||
          (c.email && c.email.toLowerCase().includes(q)) ||
          (c.bairroCidadeUf && c.bairroCidadeUf.toLowerCase().includes(q)) ||
          (c.cidade && c.cidade.toLowerCase().includes(q))
        );
      });
    }
  };

  // =========================================================================
  // 3. MÓDULO DE ORÇAMENTOS (ORCAMENTOS & STATUS)
  // =========================================================================

  const orcamentos = {
    // Lista orçamentos com filtro opcional por status ou texto
    listar: function (filtro = {}) {
      let lista = lerLocal(STORAGE_KEYS.ORCAMENTOS_TABELA, []);
      if (!Array.isArray(lista)) lista = [];

      if (filtro.status && filtro.status !== "todos") {
        lista = lista.filter((o) => (o.status || "pendente").toLowerCase() === filtro.status.toLowerCase());
      }

      if (filtro.busca && filtro.busca.trim().length > 0) {
        const q = filtro.busca.toLowerCase().trim();
        lista = lista.filter((o) => {
          return (
            (o.id && o.id.toLowerCase().includes(q)) ||
            (o.clienteNome && o.clienteNome.toLowerCase().includes(q)) ||
            (o.vendedor && o.vendedor.toLowerCase().includes(q))
          );
        });
      }

      return lista;
    },

    // Obtém orçamento específico por ID / Número
    obter: function (id) {
      const lista = orcamentos.listar();
      return lista.find((o) => o.id === id) || null;
    },

    // Salva ou atualiza um orçamento
    salvar: function (dadosOrcamento) {
      if (!dadosOrcamento || !dadosOrcamento.metadados) {
        throw new Error("Metadados do orçamento são obrigatórios");
      }

      const meta = dadosOrcamento.metadados;
      const clienteNome = (meta.cliente && meta.cliente.nome) ? meta.cliente.nome.trim() : "Cliente Balcão";
      const itens = Array.isArray(dadosOrcamento.itens) ? dadosOrcamento.itens : [];

      const subtotal = itens.reduce(
        (acc, it) => acc + (Number(it.qtd) || 0) * (Number(it.precoUnitario) || 0),
        0
      );
      const frete = Number(meta.frete) || 0;
      const desconto = Number(meta.desconto) || 0;
      const total = Math.max(0, subtotal + frete - desconto);

      // Auto-cadastra/atualiza o cliente na base de clientes
      if (meta.cliente && meta.cliente.nome) {
        clientes.salvar(meta.cliente);
      }

      const registro = {
        id: meta.numero,
        dataHoraSalvo: new Date().toISOString(),
        vendedor: dadosOrcamento.vendedor || (state.usuarioAtual ? state.usuarioAtual.nome : "Operador"),
        clienteNome: clienteNome,
        status: dadosOrcamento.status || meta.status || "pendente", // pendente | aprovado | faturado | cancelado
        total: total,
        itensQtd: itens.length,
        metadados: JSON.parse(JSON.stringify(meta)),
        itens: JSON.parse(JSON.stringify(itens))
      };

      const lista = lerLocal(STORAGE_KEYS.ORCAMENTOS_TABELA, []);
      const idx = lista.findIndex((o) => o.id === registro.id);

      if (idx >= 0) {
        lista[idx] = { ...lista[idx], ...registro };
      } else {
        lista.unshift(registro);
      }

      // Mantém até 100 propostas locais
      if (lista.length > 100) lista.length = 100;

      gravarLocal(STORAGE_KEYS.ORCAMENTOS_TABELA, lista);

      chamarApiOuLocal("/api/orcamentos", {
        method: "POST",
        body: JSON.stringify(registro)
      }, () => registro);

      return registro;
    },

    // Atualiza apenas o status comercial do orçamento
    atualizarStatus: function (id, novoStatus) {
      const lista = lerLocal(STORAGE_KEYS.ORCAMENTOS_TABELA, []);
      const idx = lista.findIndex((o) => o.id === id);
      if (idx >= 0) {
        lista[idx].status = novoStatus;
        lista[idx].statusAtualizadoEm = new Date().toISOString();
        gravarLocal(STORAGE_KEYS.ORCAMENTOS_TABELA, lista);

        chamarApiOuLocal(`/api/orcamentos/${encodeURIComponent(id)}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status: novoStatus })
        }, () => lista[idx]);

        return lista[idx];
      }
      return null;
    },

    // Exclui um orçamento
    excluir: function (id) {
      let lista = lerLocal(STORAGE_KEYS.ORCAMENTOS_TABELA, []);
      const antes = lista.length;
      lista = lista.filter((o) => o.id !== id);
      const excluiu = lista.length < antes;

      if (excluiu) {
        gravarLocal(STORAGE_KEYS.ORCAMENTOS_TABELA, lista);
        chamarApiOuLocal(`/api/orcamentos/${encodeURIComponent(id)}`, {
          method: "DELETE"
        }, () => true);
      }
      return excluiu;
    }
  };

  // =========================================================================
  // 4. MÓDULO DE GESTÃO DO CATÁLOGO, PRODUTOS E BANNER (CMS ADMIN)
  // =========================================================================

  const CHAVES_PALETAS = [
    "coresBambuLab",
    "coresMaxPrint",
    "coresPlaSilk",
    "coresPetg",
    "coresTpu",
    "coresAbsEspeciais"
  ];

  const CHAVE_NUVEM_CATALOGO = "catalogo_oficial_v1";
  let ultimoCatalogoSyncTs = "";
  let ultimoFetchNuvemMs = 0;
  let realtimeCatalogoIniciado = false;

  function obterListaRemovidosProdutos() {
    const custom = lerLocal(STORAGE_KEYS.CATALOGO_CUSTOM, null);
    return Array.isArray(custom && custom.produtosRemovidos) ? [...custom.produtosRemovidos] : [];
  }

  function normalizarChaveCor(cor) {
    if (!cor) return "";
    if (cor.cod !== undefined && cor.cod !== null && String(cor.cod).trim() !== "") {
      return "cod:" + String(cor.cod).trim().toLowerCase();
    }
    return "nome:" + String(cor.nome || "").trim().toLowerCase();
  }

  const PRECOS_LEGADOS_IMPRESSORAS = {
    "imp-bambu-a1-mini": [1961, 2100],
    "imp-bambu-a1-mini-combo": [3199, 3599],
    "imp-bambu-a1-normal": [2699, 3099],
    "imp-bambu-a1-combo": [4049, 4449],
    "imp-bambu-p2s": [8849],
    "imp-snapmaker": [9991]
  };

  function ehPrecoLegadoImpressora(id, valor) {
    const lista = PRECOS_LEGADOS_IMPRESSORAS[id];
    if (!lista) return false;
    const num = Math.round(Number(valor || 0));
    return lista.includes(num);
  }

  const catalogo = {
    // Cópia limpa do SITE_DATA de fábrica (js/dados.js), usada para mesclar com a tabela public.products.
    // Sem esta função, aplicarLinhasTabelaProducts falhava e o site ignorava o banco.
    obterBaseFabrica: function () {
      return SITE_DATA_FACTORY ? JSON.parse(JSON.stringify(SITE_DATA_FACTORY)) : null;
    },

    // Obtém customizações salvas localmente
    obterCustomizacoes: function () {
      return lerLocal(STORAGE_KEYS.CATALOGO_CUSTOM, null);
    },

    // Aplica customizações salvas (da nuvem ou locais) sobre uma base limpa de SITE_DATA_FACTORY
    aplicarCustomizacoes: function (customObj) {
      if (typeof window === "undefined" || !window.SITE_DATA) return false;
      const custom = customObj || catalogo.obterCustomizacoes();
      if (!custom || typeof custom !== "object") return false;

      // Parte sempre da cópia limpa de fábrica para evitar propriedades antigas presas
      const baseFabrica = SITE_DATA_FACTORY ? JSON.parse(JSON.stringify(SITE_DATA_FACTORY)) : window.SITE_DATA;

      if (custom.bannerPromocao && typeof custom.bannerPromocao === "object") {
        window.SITE_DATA.bannerPromocao = {
          ...(baseFabrica.bannerPromocao || {}),
          ...JSON.parse(JSON.stringify(custom.bannerPromocao))
        };
      } else if (baseFabrica.bannerPromocao) {
        window.SITE_DATA.bannerPromocao = JSON.parse(JSON.stringify(baseFabrica.bannerPromocao));
      }

      const removidosSet = new Set(Array.isArray(custom.produtosRemovidos) ? custom.produtosRemovidos : []);

      if (Array.isArray(custom.catalogo) && custom.catalogo.length > 0) {
        // Smart merge: preserva novos itens de dados.js e aplica todas as edições de preço/nome/estoque
        const customMap = new Map();
        custom.catalogo.forEach((c) => {
          if (c && c.id && !removidosSet.has(c.id)) customMap.set(c.id, c);
        });

        const legadosRemovidos = ["peca-hotend-a1", "peca-placa-pei", "peca-extrusora-ams"];
        legadosRemovidos.forEach((legId) => customMap.delete(legId));

        window.SITE_DATA.catalogo = (baseFabrica.catalogo || [])
          .filter((prod) => prod && !removidosSet.has(prod.id))
          .map((prod) => {
            if (prod && prod.imagem === "assets/produtos/filamentos/cod_41.jpg") {
              prod.imagem = "assets/produtos/filamentos/cod_69.jpg";
            }
            if (customMap.has(prod.id)) {
              const editado = customMap.get(prod.id);
              customMap.delete(prod.id);
              if (editado && editado.imagem === "assets/produtos/filamentos/cod_41.jpg") {
                editado.imagem = "assets/produtos/filamentos/cod_69.jpg";
              }
              const mesclado = { ...prod, ...editado };
              if (prod.categoria === "impressoras") {
                if (ehPrecoLegadoImpressora(prod.id, editado?.precoVistaValor)) {
                  mesclado.precoVista = prod.precoVista;
                  mesclado.precoVistaValor = prod.precoVistaValor;
                  mesclado.precoParcelado = prod.precoParcelado;
                  mesclado.select1Opcoes = prod.select1Opcoes;
                }
                if (typeof prod.imagem === "string" && prod.imagem.includes("assets/produtos/galeria/") &&
                  (!editado?.imagem || /^assets\/produtos\/impressora-/.test(editado.imagem) || /-01\.(jpg|png)$/.test(editado.imagem))) {
                  mesclado.imagem = prod.imagem;
                }
                if ((!Array.isArray(editado?.galeria) || editado.galeria.length === 0) && Array.isArray(prod.galeria)) {
                  mesclado.galeria = prod.galeria;
                }
              }
              return mesclado;
            }
            return prod;
          });

        // Adiciona itens novos criados pelo usuário no painel admin
        customMap.forEach((itemCustom) => {
          if (itemCustom && itemCustom.id && !removidosSet.has(itemCustom.id)) {
            window.SITE_DATA.catalogo.push(itemCustom);
          }
        });
      }

      // Smart merge de cada paleta de cores (preserva novas cores de dados.js + aplica estoque/preço/nome editados)
      CHAVES_PALETAS.forEach((chave) => {
        const listaCustom = custom[chave];
        const listaFabrica = Array.isArray(baseFabrica[chave]) ? baseFabrica[chave] : [];
        if (Array.isArray(listaCustom) && listaCustom.length > 0) {
          const mapaCustom = new Map();
          listaCustom.forEach((c) => {
            const k = normalizarChaveCor(c);
            if (k) mapaCustom.set(k, c);
          });

          const removidasPaleta = new Set(
            custom.coresRemovidas && Array.isArray(custom.coresRemovidas[chave])
              ? custom.coresRemovidas[chave]
              : []
          );

          const mesclada = [];
          listaFabrica.forEach((corFab) => {
            const k = normalizarChaveCor(corFab);
            if (k && removidasPaleta.has(k)) return;
            if (k && mapaCustom.has(k)) {
              mesclada.push({ ...corFab, ...JSON.parse(JSON.stringify(mapaCustom.get(k))) });
              mapaCustom.delete(k);
            } else {
              mesclada.push(JSON.parse(JSON.stringify(corFab)));
            }
          });

          // Adiciona cores novas cadastradas manualmente no painel admin
          mapaCustom.forEach((corNova, k) => {
            if (!removidasPaleta.has(k)) {
              mesclada.push(JSON.parse(JSON.stringify(corNova)));
            }
          });

          window.SITE_DATA[chave] = mesclada;
        }
      });

      if (custom.atualizadoEm) {
        ultimoCatalogoSyncTs = String(custom.atualizadoEm);
      }

      return true;
    },

    // Último status real de sincronização em nuvem (para exibir no painel /admin)
    ultimoStatusNuvem: {
      nuvemOk: false,
      erro: null,
      atualizadoEm: null
    },

    // Verifica se o navegador possui sessão Supabase Auth ativa (necessária para RLS em configuracoes_site)
    verificarSessaoNuvem: async function () {
      try {
        if (typeof window !== "undefined" && window.SJ_SUPABASE && window.SJ_SUPABASE.auth) {
          const sessao = await window.SJ_SUPABASE.auth.obterSessao();
          if (sessao && sessao.access_token && sessao.user) {
            return {
              conectado: true,
              email: sessao.user.email || "",
              accessToken: sessao.access_token
            };
          }
        }
      } catch (_) {}
      return { conectado: false, email: "", accessToken: "" };
    },

    // Persiste o estado atual do window.SITE_DATA no localStorage, Supabase Cloud e /api/catalogo
    persistirEstadoAtual: async function (extraMeta = null) {
      if (typeof window === "undefined" || !window.SITE_DATA) return { ok: false, nuvemOk: false };

      const anterior = lerLocal(STORAGE_KEYS.CATALOGO_CUSTOM, {}) || {};
      const produtosRemovidos = Array.isArray(extraMeta && extraMeta.produtosRemovidos)
        ? extraMeta.produtosRemovidos
        : (Array.isArray(anterior.produtosRemovidos) ? anterior.produtosRemovidos : []);
      const coresRemovidas = (extraMeta && extraMeta.coresRemovidas) || anterior.coresRemovidas || {};

      const payload = {
        atualizadoEm: new Date().toISOString(),
        bannerPromocao: window.SITE_DATA.bannerPromocao || {},
        catalogo: window.SITE_DATA.catalogo || [],
        produtosRemovidos,
        coresRemovidas
      };

      CHAVES_PALETAS.forEach((chave) => {
        if (Array.isArray(window.SITE_DATA[chave])) {
          payload[chave] = window.SITE_DATA[chave];
        }
      });

      ultimoCatalogoSyncTs = payload.atualizadoEm;
      gravarLocal(STORAGE_KEYS.CATALOGO_CUSTOM, payload);

      let salvouNuvem = false;
      let erroNuvem = null;

      // 1) Gravação direta no Supabase Cloud (configuracoes_site -> catalogo_oficial_v1)
      try {
        if (window.SJ_SUPABASE && window.SJ_SUPABASE.isConfigured()) {
          const supa = window.SJ_SUPABASE.getClient();
          if (supa) {
            const { error } = await supa.from("configuracoes_site").upsert(
              {
                chave: CHAVE_NUVEM_CATALOGO,
                valor: payload,
                atualizado_em: payload.atualizadoEm
              },
              { onConflict: "chave" }
            );
            if (!error) {
              salvouNuvem = true;
            } else {
              erroNuvem = error.message || "Permissão negada no Supabase (RLS).";
              console.warn("[SJ_DB] Supabase RLS bloqueou escrita direta de catálogo:", error);
            }
          }
        }
      } catch (e) {
        erroNuvem = e && e.message ? e.message : "Erro ao conectar ao Supabase.";
      }

      // 2) Gravação via API (/api/catalogo — envia JWT do usuário ou credenciais do admin para Vercel/Local)
      if (!salvouNuvem) {
        try {
          const sessaoInfo = await catalogo.verificarSessaoNuvem();
          const headers = { "Content-Type": "application/json" };
          if (sessaoInfo.accessToken) {
            headers.Authorization = `Bearer ${sessaoInfo.accessToken}`;
          }
          // Envia credenciais hash do admin logado para validação server-side quando Service Role estiver ativa
          try {
            const adminAtivo = auth.getUsuarioAtual() || JSON.parse(window.localStorage.getItem("loja_sj_sessao_admin_v1") || "null");
            if (adminAtivo && adminAtivo.email) {
              const listaUsr = lerLocal(STORAGE_KEYS.USUARIOS_TABELA, []);
              const reg = listaUsr.find((u) => String(u.email || "").toLowerCase() === String(adminAtivo.email).toLowerCase());
              if (reg && reg.senhaHash) {
                headers["X-SJ-Admin-Email"] = reg.email;
                headers["X-SJ-Admin-Hash"] = reg.senhaHash;
              }
            }
          } catch (_) {}

          const resApi = await fetch("/api/catalogo", {
            method: "POST",
            headers,
            cache: "no-store",
            body: JSON.stringify(payload)
          });
          if (resApi && resApi.ok) {
            salvouNuvem = true;
            erroNuvem = null;
          } else if (resApi) {
            const errJson = await resApi.json().catch(() => null);
            if (errJson && errJson.mensagem) {
              erroNuvem = errJson.mensagem;
            }
          }
        } catch (_) {}
      }

      catalogo.ultimoStatusNuvem = {
        nuvemOk: salvouNuvem,
        erro: salvouNuvem ? null : (erroNuvem || "Conecte sua conta Google Admin para sincronizar em todos os navegadores."),
        atualizadoEm: payload.atualizadoEm
      };

      window.dispatchEvent(
        new CustomEvent("sj-catalogo-sync-status", { detail: catalogo.ultimoStatusNuvem })
      );

      return { ok: true, nuvemOk: salvouNuvem, erro: catalogo.ultimoStatusNuvem.erro };
    },

    // Converte uma linha da tabela public.products para o formato do catálogo em window.SITE_DATA
    aplicarLinhasTabelaProducts: function (rows) {
      if (typeof window === "undefined" || !window.SITE_DATA || !Array.isArray(rows) || rows.length === 0) {
        return false;
      }

      const produtosRows = rows.filter((r) => (r.item_type || "product") === "product");
      const coresRows = rows.filter((r) => r.item_type === "filament_color");

      if (produtosRows.length > 0) {
        const baseFabrica = catalogo.obterBaseFabrica();
        const baseCatalogo = Array.isArray(baseFabrica?.catalogo) ? baseFabrica.catalogo : [];
        const basePorId = new Map(baseCatalogo.map((item) => [item.id, item]));
        const idsNoBanco = new Set();

        const mesclados = produtosRows
          .sort((a, b) => (a.ordem || 0) - (b.ordem || 0))
          .map((r) => {
            idsNoBanco.add(r.id);
            const baseItem = basePorId.get(r.id) || {};
            const meta = r.metadata && typeof r.metadata === "object" ? r.metadata : {};
            const galeriaMesclada =
              Array.isArray(meta.galeria) && meta.galeria.length > 0
                ? meta.galeria
                : (Array.isArray(baseItem.galeria) ? baseItem.galeria : undefined);
            const destaquesMesclados =
              Array.isArray(meta.destaques) && meta.destaques.length > 0
                ? meta.destaques
                : (Array.isArray(baseItem.destaques) ? baseItem.destaques : undefined);
            const naCaixaMesclado =
              Array.isArray(meta.naCaixa) && meta.naCaixa.length > 0
                ? meta.naCaixa
                : (Array.isArray(baseItem.naCaixa) ? baseItem.naCaixa : undefined);
            const fichaMesclada =
              baseItem.fichaTecnica || meta.fichaTecnica
                ? { ...(baseItem.fichaTecnica || {}), ...(meta.fichaTecnica || {}) }
                : undefined;

            const imgBanco = r.imagem || meta.imagem || "";
            const usarCapaHdFabrica =
              baseItem.categoria === "impressoras" &&
              typeof baseItem.imagem === "string" &&
              baseItem.imagem.includes("assets/produtos/galeria/") &&
              (/^assets\/produtos\/impressora-/.test(imgBanco) || /-01\.(jpg|png)$/.test(imgBanco));

            const valorBanco = Number(r.preco_valor ?? meta.precoVistaValor ?? baseItem.precoVistaValor ?? 0);
            const updatedTs = r.updated_at ? Date.parse(r.updated_at) : 0;
            const corteTabelaImpressoras = Date.parse("2026-12-11T17:20:00Z");
            const usarPrecoNovoFabrica =
              baseItem.categoria === "impressoras" &&
              Number(baseItem.precoVistaValor || 0) > 0 &&
              (ehPrecoLegadoImpressora(r.id, valorBanco) ||
                !Number.isFinite(updatedTs) ||
                updatedTs < corteTabelaImpressoras);

            return {
              ...baseItem,
              ...meta,
              id: r.id,
              nome: r.nome || baseItem.nome,
              subtitulo: r.descricao || meta.subtitulo || baseItem.subtitulo || "",
              precoVista: usarPrecoNovoFabrica
                ? baseItem.precoVista
                : (r.preco || meta.precoVista || baseItem.precoVista || "Sob consulta"),
              precoVistaValor: usarPrecoNovoFabrica
                ? Number(baseItem.precoVistaValor || 0)
                : Number(r.preco_valor ?? meta.precoVistaValor ?? baseItem.precoVistaValor ?? 0),
              ...(usarPrecoNovoFabrica
                ? {
                  precoParcelado: baseItem.precoParcelado || "",
                  select1Opcoes: baseItem.select1Opcoes || meta.select1Opcoes
                }
                : {}),
              imagem: usarCapaHdFabrica ? baseItem.imagem : (imgBanco || baseItem.imagem || ""),
              categoria: r.categoria || meta.categoria || baseItem.categoria || "pecas",
              marca: r.marca || meta.marca || baseItem.marca || "Loja SJ 3D",
              estoqueStatus: r.stock_status || baseItem.estoqueStatus || "disponivel",
              ...(galeriaMesclada ? { galeria: galeriaMesclada } : {}),
              ...(meta.descricao || baseItem.descricao ? { descricao: meta.descricao || baseItem.descricao } : {}),
              ...(destaquesMesclados ? { destaques: destaquesMesclados } : {}),
              ...(naCaixaMesclado ? { naCaixa: naCaixaMesclado } : {}),
              ...(fichaMesclada ? { fichaTecnica: fichaMesclada } : {}),
              updated_at: r.updated_at || null
            };
          });

        // Cards das linhas de filamento (PLA, PETG, TPU...): nome, subtítulo e textos de preço vêm de js/dados.js.
        // As linhas no banco ficaram com valores antigos; o preço real de cada cor vem das cores (filament_color).
        mesclados.forEach((item, i) => {
          const baseItem = basePorId.get(item.id);
          if (!baseItem || !baseItem.tipoFilamento) return;
          mesclados[i] = {
            ...item,
            nome: baseItem.nome,
            subtitulo: baseItem.subtitulo,
            precoVista: baseItem.precoVista,
            precoVistaValor: baseItem.precoVistaValor,
            precoParcelado: baseItem.precoParcelado
          };
        });

        // Garante que novos itens adicionados em js/dados.js (como novas impressoras) também apareçam
        // imediatamente mesmo antes de serem salvos na tabela public.products
        baseCatalogo.forEach((itemBase) => {
          if (itemBase && itemBase.id && !idsNoBanco.has(itemBase.id)) {
            mesclados.push({ ...itemBase });
          }
        });

        window.SITE_DATA.catalogo = mesclados;
      }

      if (coresRows.length > 0) {
        const porPaleta = {};
        coresRows
          .sort((a, b) => (a.ordem || 0) - (b.ordem || 0))
          .forEach((r) => {
            const chave = r.paleta_chave;
            if (!chave || !CHAVES_PALETAS.includes(chave)) return;
            if (!porPaleta[chave]) porPaleta[chave] = [];
            const meta = r.metadata && typeof r.metadata === "object" ? r.metadata : {};
            porPaleta[chave].push({
              _dbId: r.id,
              cod: r.cod || "",
              nome: r.nome,
              hex: r.hex || "#888888",
              preco: r.preco || "R$ 79,90",
              valor: Number(r.preco_valor ?? 0),
              filtro: meta.filtro || "none",
              imgCatalogo: r.imagem || meta.imgCatalogo || "",
              usaFotoCatalogoDireta: Boolean(meta.usaFotoCatalogoDireta),
              tipo: meta.tipo || r.descricao || "",
              acabamento: typeof meta.acabamento === "string" ? meta.acabamento : "",
              galeria: Array.isArray(meta.galeria) ? meta.galeria.filter((u) => typeof u === "string").slice(0, 8) : [],
              estoqueStatus: r.stock_status || "disponivel"
            });
          });

        Object.keys(porPaleta).forEach((chave) => {
          window.SITE_DATA[chave] = porPaleta[chave];
        });
      }

      catalogo.usandoTabelaProducts = true;
      return true;
    },

    // Converte um produto da UI para linha da tabela public.products
    montarRowProduto: function (p, ordem = 0) {
      const meta = { ...p };
      delete meta.id;
      delete meta.nome;
      delete meta.subtitulo;
      delete meta.precoVista;
      delete meta.precoVistaValor;
      delete meta.imagem;
      delete meta.categoria;
      delete meta.marca;
      delete meta.estoqueStatus;
      delete meta.updated_at;

      const catValida = ["filamentos", "impressoras", "pecas", "manutencao"].includes(p.categoria)
        ? p.categoria
        : "pecas";
      const stValido = ["disponivel", "poucas_unidades", "esgotado"].includes(p.estoqueStatus)
        ? p.estoqueStatus
        : "disponivel";

      return {
        id: String(p.id).trim(),
        nome: String(p.nome || "Produto").trim(),
        descricao: String(p.subtitulo || "").trim(),
        preco: String(p.precoVista || "Sob consulta").trim(),
        preco_valor: Number(p.precoVistaValor || 0) || 0,
        imagem: String(p.imagem || "").trim(),
        categoria: catValida,
        marca: String(p.marca || "Loja SJ 3D").trim(),
        stock_status: stValido,
        item_type: "product",
        paleta_chave: null,
        cod: null,
        hex: null,
        ordem: Number(ordem || 0),
        metadata: meta
      };
    },

    // Converte uma cor de filamento para linha da tabela public.products
    montarRowCorFilamento: function (c, chavePaleta, idx = 0) {
      const slug = String(c.cod || c.nome || idx)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      const id = c._dbId || `cor-${chavePaleta}-${slug}-${idx + 1}`;
      const marca = chavePaleta === "coresBambuLab" ? "Bambu Lab" : "Masterprint";
      const stValido = ["disponivel", "poucas_unidades", "esgotado"].includes(c.estoqueStatus)
        ? c.estoqueStatus
        : "disponivel";

      return {
        id,
        nome: String(c.nome || "Cor").trim(),
        descricao: String(c.tipo || ("Filamento " + marca)).trim(),
        preco: String(c.preco || "R$ 79,90").trim(),
        preco_valor: Number(c.valor || 0) || 0,
        imagem: String(c.imgCatalogo || "").trim(),
        categoria: "filamentos",
        marca,
        stock_status: stValido,
        item_type: "filament_color",
        paleta_chave: chavePaleta,
        cod: String(c.cod || ""),
        hex: String(c.hex || "#888888"),
        ordem: idx + 1,
        metadata: {
          filtro: c.filtro || "none",
          imgCatalogo: c.imgCatalogo || "",
          usaFotoCatalogoDireta: Boolean(c.usaFotoCatalogoDireta),
          tipo: c.tipo || "",
          acabamento: String(c.acabamento || ""),
          galeria: Array.isArray(c.galeria) ? c.galeria.filter((u) => typeof u === "string").slice(0, 8) : []
        }
      };
    },

    usandoTabelaProducts: false,

    // Busca catálogo mais recente direto da tabela public.products (com fallback legado) e atualiza a tela
    sincronizarDaNuvem: async function (opcoes = {}) {
      if (typeof window === "undefined" || !window.SITE_DATA) return false;
      const forcar = Boolean(opcoes && opcoes.forcar);
      const agora = Date.now();
      if (!forcar && agora - ultimoFetchNuvemMs < 2500) return false;
      ultimoFetchNuvemMs = agora;

      // 1) FONTE PRINCIPAL OFICIAL: tabela public.products no Supabase (leitura pública em tempo real)
      try {
        if (window.SJ_SUPABASE && window.SJ_SUPABASE.products) {
          const resProd = await window.SJ_SUPABASE.products.listarTodos();
          if (resProd && resProd.sucesso && Array.isArray(resProd.dados) && resProd.dados.length > 0) {
            const aplicou = catalogo.aplicarLinhasTabelaProducts(resProd.dados);
            if (aplicou) {
              const maxTs = resProd.dados.reduce((acc, r) => (r.updated_at && r.updated_at > acc ? r.updated_at : acc), "");
              ultimoCatalogoSyncTs = maxTs || new Date().toISOString();
              window.dispatchEvent(
                new CustomEvent("sj-catalogo-sincronizado", {
                  detail: { atualizadoEm: ultimoCatalogoSyncTs, fonte: "products" }
                })
              );
              return true;
            }
          }
        }
      } catch (_) {}

      // 2) Fallback legado: configuracoes_site -> catalogo_oficial_v1 (caso a migration 002/003 ainda não tenha sido rodada)
      let remoto = null;
      try {
        if (window.SJ_SUPABASE && window.SJ_SUPABASE.isConfigured()) {
          const supa = window.SJ_SUPABASE.getClient();
          if (supa) {
            const { data, error } = await supa
              .from("configuracoes_site")
              .select("valor, atualizado_em")
              .eq("chave", CHAVE_NUVEM_CATALOGO)
              .maybeSingle();

            if (!error && data && data.valor && typeof data.valor === "object") {
              remoto = data.valor;
              if (!remoto.atualizadoEm && data.atualizado_em) {
                remoto.atualizadoEm = data.atualizado_em;
              }
            }
          }
        }
      } catch (_) {}

      if (!remoto && window.fetch) {
        try {
          const r = await fetch(`/api/catalogo?_t=${Date.now()}`, { cache: "no-store" });
          if (r.ok) {
            const json = await r.json();
            if (json && typeof json === "object" && (Array.isArray(json.catalogo) || json.bannerPromocao)) {
              remoto = json;
            }
          }
        } catch (_) {}
      }

      if (!remoto) return false;

      const tsRemoto = String(remoto.atualizadoEm || "");
      const localAtual = catalogo.obterCustomizacoes();
      if (forcar || !tsRemoto || tsRemoto !== ultimoCatalogoSyncTs || !localAtual) {
        gravarLocal(STORAGE_KEYS.CATALOGO_CUSTOM, remoto);
        catalogo.aplicarCustomizacoes(remoto);
        ultimoCatalogoSyncTs = tsRemoto || new Date().toISOString();
        window.dispatchEvent(new CustomEvent("sj-catalogo-sincronizado", { detail: { atualizadoEm: ultimoCatalogoSyncTs } }));
        return true;
      }

      return false;
    },

    // Assina mudanças em tempo real (Supabase Realtime em public.products) + foco de aba
    iniciarSincronizacaoTempoReal: function () {
      if (typeof window === "undefined" || realtimeCatalogoIniciado) return;
      realtimeCatalogoIniciado = true;

      // 1) Atualiza automaticamente ao voltar para a aba ou focar a janela
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden) {
          catalogo.sincronizarDaNuvem({ forcar: true });
        }
      });
      window.addEventListener("focus", () => {
        catalogo.sincronizarDaNuvem();
      });

      // 2) Sincronização instantânea entre abas abertas no mesmo navegador
      window.addEventListener("storage", (e) => {
        if (e.key === STORAGE_KEYS.CATALOGO_CUSTOM && e.newValue && !catalogo.usandoTabelaProducts) {
          try {
            const parsed = JSON.parse(e.newValue);
            if (parsed && typeof parsed === "object") {
              catalogo.aplicarCustomizacoes(parsed);
              window.dispatchEvent(new CustomEvent("sj-catalogo-sincronizado"));
            }
          } catch (_) {}
        }
      });

      // 3) Supabase Realtime oficial na tabela public.products (atualização ao vivo para todos os visitantes!)
      try {
        if (window.SJ_SUPABASE && window.SJ_SUPABASE.products) {
          window.SJ_SUPABASE.products.assinarRealtime(() => {
            catalogo.sincronizarDaNuvem({ forcar: true });
          });
        }
      } catch (_) {}

      // 4) Realtime legado em configuracoes_site (compatibilidade durante transição)
      try {
        if (window.SJ_SUPABASE && window.SJ_SUPABASE.isConfigured()) {
          const supa = window.SJ_SUPABASE.getClient();
          if (supa && typeof supa.channel === "function") {
            supa
              .channel("sj-catalogo-live-sync")
              .on(
                "postgres_changes",
                {
                  event: "*",
                  schema: "public",
                  table: "configuracoes_site",
                  filter: `chave=eq.${CHAVE_NUVEM_CATALOGO}`
                },
                () => {
                  catalogo.sincronizarDaNuvem({ forcar: true });
                }
              )
              .subscribe();
          }
        }
      } catch (_) {}

      // 5) Revalidação periódica leve a cada 25s quando visível (garante consistência mesmo se WebSocket oscilar)
      window.setInterval(() => {
        if (!document.hidden) {
          catalogo.sincronizarDaNuvem();
        }
      }, 25000);
    },

    // Salva alterações no Banner Principal de Promoção
    salvarBanner: async function (novoBanner) {
      if (typeof window === "undefined" || !window.SITE_DATA) return null;
      window.SITE_DATA.bannerPromocao = {
        ...(window.SITE_DATA.bannerPromocao || {}),
        ...novoBanner
      };
      await catalogo.persistirEstadoAtual();
      return window.SITE_DATA.bannerPromocao;
    },

    // Salva ou adiciona um produto diretamente em public.products (RLS: somente admin aprovado)
    salvarProduto: async function (dadosProduto) {
      if (typeof window === "undefined" || !window.SITE_DATA || !dadosProduto) return null;
      const lista = window.SITE_DATA.catalogo || [];
      const id = (dadosProduto.id || ("prod-" + Date.now())).trim();
      dadosProduto.id = id;

      const idx = lista.findIndex((p) => p.id === id);
      const ordem = idx >= 0 ? idx + 1 : lista.length + 1;
      const mesclado = idx >= 0 ? { ...lista[idx], ...dadosProduto } : dadosProduto;

      if (idx >= 0) {
        lista[idx] = mesclado;
      } else {
        lista.push(mesclado);
      }
      window.SITE_DATA.catalogo = lista;

      // Gravação direta na tabela oficial public.products
      let gravouProducts = false;
      let erroProducts = null;
      if (window.SJ_SUPABASE && window.SJ_SUPABASE.products) {
        const row = catalogo.montarRowProduto(mesclado, ordem);
        const res = await window.SJ_SUPABASE.products.salvar(row);
        if (res && res.sucesso) {
          gravouProducts = true;
          catalogo.usandoTabelaProducts = true;
        } else if (res && res.mensagem) {
          erroProducts = res.mensagem;
        }
      }

      if (gravouProducts) {
        catalogo.ultimoStatusNuvem = { nuvemOk: true, erro: null, atualizadoEm: new Date().toISOString() };
        window.dispatchEvent(new CustomEvent("sj-catalogo-sync-status", { detail: catalogo.ultimoStatusNuvem }));
      } else {
        const removidos = obterListaRemovidosProdutos().filter((rid) => rid !== id);
        await catalogo.persistirEstadoAtual({ produtosRemovidos: removidos });
        if (erroProducts && !catalogo.ultimoStatusNuvem.nuvemOk) {
          catalogo.ultimoStatusNuvem.erro = erroProducts;
        }
      }
      return mesclado;
    },

    // Exclui um produto diretamente de public.products (RLS: somente admin aprovado)
    excluirProduto: async function (idProduto) {
      if (typeof window === "undefined" || !window.SITE_DATA) return false;
      const antes = (window.SITE_DATA.catalogo || []).length;
      window.SITE_DATA.catalogo = (window.SITE_DATA.catalogo || []).filter((p) => p.id !== idProduto);
      const excluiu = window.SITE_DATA.catalogo.length < antes;
      if (!excluiu) return false;

      let excluiuProducts = false;
      if (window.SJ_SUPABASE && window.SJ_SUPABASE.products) {
        const res = await window.SJ_SUPABASE.products.excluir(idProduto);
        if (res && res.sucesso) excluiuProducts = true;
      }

      if (excluiuProducts) {
        catalogo.ultimoStatusNuvem = { nuvemOk: true, erro: null, atualizadoEm: new Date().toISOString() };
        window.dispatchEvent(new CustomEvent("sj-catalogo-sync-status", { detail: catalogo.ultimoStatusNuvem }));
      } else {
        const removidos = [...new Set([...obterListaRemovidosProdutos(), idProduto])];
        await catalogo.persistirEstadoAtual({ produtosRemovidos: removidos });
      }
      return true;
    },

    // Atualiza rapidamente o status de estoque de uma única cor de filamento em public.products
    atualizarEstoqueCor: async function (chavePaleta, corIdx, novoStatus) {
      if (typeof window === "undefined" || !window.SITE_DATA) return { ok: false, nuvemOk: false };
      const lista = window.SITE_DATA[chavePaleta];
      if (!Array.isArray(lista) || !lista[corIdx]) return { ok: false, nuvemOk: false };

      lista[corIdx].estoqueStatus = novoStatus;
      const cor = lista[corIdx];

      if (window.SJ_SUPABASE && window.SJ_SUPABASE.products) {
        const row = catalogo.montarRowCorFilamento(cor, chavePaleta, corIdx);
        cor._dbId = row.id;
        const res = await window.SJ_SUPABASE.products.salvar(row);
        if (res && res.sucesso) {
          catalogo.usandoTabelaProducts = true;
          catalogo.ultimoStatusNuvem = { nuvemOk: true, erro: null, atualizadoEm: new Date().toISOString() };
          window.dispatchEvent(new CustomEvent("sj-catalogo-sync-status", { detail: catalogo.ultimoStatusNuvem }));
          return { ok: true, nuvemOk: true };
        }
      }

      // Fallback legado
      return await catalogo.persistirEstadoAtual();
    },

    // Salva alterações na paleta completa de cores diretamente em public.products
    salvarPaletaCores: async function (chavePaleta, novaListaCores) {
      if (typeof window === "undefined" || !window.SITE_DATA) return false;
      if (!CHAVES_PALETAS.includes(chavePaleta) || !Array.isArray(novaListaCores)) return false;

      window.SITE_DATA[chavePaleta] = novaListaCores;

      let gravouProducts = false;
      if (window.SJ_SUPABASE && window.SJ_SUPABASE.products && novaListaCores.length > 0) {
        const rows = novaListaCores.map((c, idx) => {
          const r = catalogo.montarRowCorFilamento(c, chavePaleta, idx);
          c._dbId = r.id;
          return r;
        });
        const res = await window.SJ_SUPABASE.products.salvarLote(rows);
        if (res && res.sucesso) {
          gravouProducts = true;
          catalogo.usandoTabelaProducts = true;
        }
      }

      if (gravouProducts) {
        catalogo.ultimoStatusNuvem = { nuvemOk: true, erro: null, atualizadoEm: new Date().toISOString() };
        window.dispatchEvent(new CustomEvent("sj-catalogo-sync-status", { detail: catalogo.ultimoStatusNuvem }));
      } else {
        const anterior = lerLocal(STORAGE_KEYS.CATALOGO_CUSTOM, {}) || {};
        const coresRemovidas = { ...(anterior.coresRemovidas || {}) };
        const chavesAtuais = new Set(novaListaCores.map((c) => normalizarChaveCor(c)).filter(Boolean));
        const baseFabricaPaleta =
          SITE_DATA_FACTORY && Array.isArray(SITE_DATA_FACTORY[chavePaleta]) ? SITE_DATA_FACTORY[chavePaleta] : [];
        coresRemovidas[chavePaleta] = baseFabricaPaleta
          .map((c) => normalizarChaveCor(c))
          .filter((k) => k && !chavesAtuais.has(k));
        await catalogo.persistirEstadoAtual({ coresRemovidas });
      }
      return true;
    },

    // Restaura todo o catálogo e banner para o padrão original de fábrica
    restaurarPadraoFabrica: async function () {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.removeItem(STORAGE_KEYS.CATALOGO_CUSTOM);
      }
      if (SITE_DATA_FACTORY && typeof window !== "undefined") {
        window.SITE_DATA = JSON.parse(JSON.stringify(SITE_DATA_FACTORY));
      }
      ultimoCatalogoSyncTs = "";

      try {
        if (window.SJ_SUPABASE && window.SJ_SUPABASE.isConfigured()) {
          const supa = window.SJ_SUPABASE.getClient();
          if (supa) {
            await supa.from("configuracoes_site").delete().eq("chave", CHAVE_NUVEM_CATALOGO);
          }
        }
      } catch (_) {}

      try {
        await fetch("/api/catalogo", { method: "DELETE", cache: "no-store" });
      } catch (_) {}

      return true;
    },

    // Gera o conteúdo completo do arquivo js/dados.js pronto para download ou gravação
    gerarConteudoDadosJs: function () {
      const dados = (typeof window !== "undefined" && window.SITE_DATA) ? window.SITE_DATA : {};
      return (
        "/**\n" +
        " * CATÁLOGO COMPLETO — LOJA SJ 3D (UMUARAMA - PR)\n" +
        " * Arquivo atualizado pelo Painel Administrativo (/admin) em " + new Date().toLocaleString("pt-BR") + "\n" +
        " */\n\n" +
        "window.SITE_DATA = " +
        JSON.stringify(dados, null, 2) +
        ";\n"
      );
    },

    // Baixa o arquivo dados.js atualizado no computador do Administrador
    baixarArquivoDadosJs: function () {
      const codigo = catalogo.gerarConteudoDadosJs();
      const blob = new Blob([codigo], { type: "application/javascript;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "dados.js";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
  };

  // =========================================================================
  // 5. MÓDULO DE BACKUP & EXPORTAÇÃO
  // =========================================================================

  const backup = {
    // Exporta base completa em formato JSON
    exportarJson: function () {
      const dump = {
        versao: "1.0.0",
        exportadoEm: new Date().toISOString(),
        loja: window.SITE_DATA ? window.SITE_DATA.loja : {},
        usuarios: auth.listarUsuarios(),
        clientes: clientes.listar(),
        orcamentos: orcamentos.listar(),
        catalogoCustom: catalogo.obterCustomizacoes()
      };
      return JSON.stringify(dump, null, 2);
    },

    // Baixa o arquivo .json diretamente no computador
    baixarBackupArquivo: function () {
      const json = backup.exportarJson();
      const blob = new Blob([json], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const dataStr = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `backup_lojasj3d_dados_${dataStr}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    },

    // Restaura base completa a partir de texto JSON com sanitização e validação de segurança
    importarJson: function (jsonString) {
      try {
        if (!jsonString || typeof jsonString !== "string" || jsonString.length > 5 * 1024 * 1024) {
          return { sucesso: false, mensagem: "Arquivo de backup inválido ou muito grande (máximo 5 MB)." };
        }

        // Prevenção contra Prototype Pollution
        if (jsonString.includes("__proto__") || jsonString.includes("constructor") || jsonString.includes("prototype")) {
          return { sucesso: false, mensagem: "Tentativa de injeção de propriedades maliciosas rejeitada." };
        }

        const dados = JSON.parse(jsonString);
        if (!dados || typeof dados !== "object" || Array.isArray(dados)) {
          return { sucesso: false, mensagem: "Estrutura do arquivo JSON inválida." };
        }

        if (Array.isArray(dados.usuarios) && dados.usuarios.length > 0) {
          // Sanitiza para não aceitar tipos maliciosos
          const usuariosSanitizados = dados.usuarios
            .filter((u) => u && typeof u === "object" && u.email && u.nome)
            .map((u) => ({
              id: String(u.id || "usr-" + Date.now()),
              nome: String(u.nome).slice(0, 100),
              email: String(u.email).slice(0, 150),
              cargo: String(u.cargo || "Vendedor").slice(0, 50),
              tipo: u.tipo === "admin" || u.tipo === "operador" ? u.tipo : "operador",
              foto: u.foto ? String(u.foto) : null,
              ativo: Boolean(u.ativo !== false),
              criadoEm: u.criadoEm || new Date().toISOString()
            }));
          gravarLocal(STORAGE_KEYS.USUARIOS_TABELA, usuariosSanitizados);
        }

        if (Array.isArray(dados.clientes)) {
          const clientesSanitizados = dados.clientes
            .filter((c) => c && typeof c === "object" && c.nome)
            .map((c) => ({
              id: String(c.id || "cli-" + Date.now()),
              nome: String(c.nome).slice(0, 120),
              cnpjCpf: String(c.cnpjCpf || "").slice(0, 30),
              endereco: String(c.endereco || "").slice(0, 200),
              bairroCidadeUf: String(c.bairroCidadeUf || "").slice(0, 100),
              cepTelefone: String(c.cepTelefone || "").slice(0, 50),
              email: String(c.email || "").slice(0, 150)
            }));
          gravarLocal(STORAGE_KEYS.CLIENTES_TABELA, clientesSanitizados);
        }

        if (Array.isArray(dados.orcamentos)) {
          const orcamentosSanitizados = dados.orcamentos
            .filter((o) => o && typeof o === "object" && (o.id || o.metadados?.numero))
            .map((o) => ({
              ...o,
              id: String(o.id || o.metadados?.numero)
            }));
          gravarLocal(STORAGE_KEYS.ORCAMENTOS_TABELA, orcamentosSanitizados);
        }

        if (dados.catalogoCustom && typeof dados.catalogoCustom === "object" && !Array.isArray(dados.catalogoCustom)) {
          gravarLocal(STORAGE_KEYS.CATALOGO_CUSTOM, dados.catalogoCustom);
          catalogo.aplicarCustomizacoes(dados.catalogoCustom);
        }

        return {
          sucesso: true,
          totalUsuarios: (dados.usuarios || []).length,
          totalClientes: (dados.clientes || []).length,
          totalOrcamentos: (dados.orcamentos || []).length
        };
      } catch (e) {
        return { sucesso: false, mensagem: "Erro ao processar JSON: " + e.message };
      }
    }
  };

  // Auto-inicialização + Sincronização em Tempo Real com Supabase Cloud
  inicializarTabelas();
  catalogo.aplicarCustomizacoes();
  testarConexaoServidor();
  if (typeof window !== "undefined") {
    catalogo.sincronizarDaNuvem({ forcar: true });
    catalogo.iniciarSincronizacaoTempoReal();
  }

  return {
    auth,
    clientes,
    orcamentos,
    catalogo,
    backup,
    versao: "1.1.0",
    estaConectadoAoServidor: () => state.conectadoComServidor
  };
});

