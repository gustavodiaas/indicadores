// Sublinha palavras erradas nos campos de texto e mostra sugestões ao clicar nelas.
// Funciona em qualquer documento (o app, o MFV e o Gantt), sem mexer em cada tela:
// um "espelho" transparente fica por cima do campo e só o sublinhado aparece.
import {
  adicionarAoDicionario, carregarMotor, errosDoTexto, ignorarPalavra, motorPronto, sugestoes, type Trecho,
} from "./motor";

const CHAVE_ATIVO = "corretor-ativo";
const EVENTO_MUDOU = "corretor-mudou";

export function corretorAtivo(): boolean {
  try { return localStorage.getItem(CHAVE_ATIVO) !== "0"; } catch { return true; }
}

export function definirCorretorAtivo(ativo: boolean) {
  try { localStorage.setItem(CHAVE_ATIVO, ativo ? "1" : "0"); } catch { /* ignora */ }
  for (const doc of documentos) doc.dispatchEvent(new CustomEvent(EVENTO_MUDOU));
}

type Campo = HTMLTextAreaElement | HTMLInputElement;

interface Estado {
  espelho: HTMLDivElement;
  texto: string;
  largura: number;
  excluir: number; // posição do cursor enquanto a palavra está sendo digitada (-1 = nenhuma)
  erros: Trecho[];
  spans: HTMLSpanElement[];
}

const documentos = new Set<Document>();
const TIPOS_TEXTO = new Set(["", "text", "search"]);

const ESTILO = `
.cx-espelho{position:absolute;pointer-events:none;overflow:hidden;color:transparent!important;background:transparent!important;
  z-index:2147483000;margin:0;box-sizing:border-box;border-style:solid!important;border-color:transparent!important;
  -webkit-text-fill-color:transparent;box-shadow:none!important;outline:none!important}
.cx-espelho .cx-erro{text-decoration:underline wavy #e11d48;text-decoration-skip-ink:none;text-underline-offset:3px;
  text-decoration-thickness:1.5px}
.cx-pop{position:absolute;z-index:2147483600;min-width:190px;max-width:300px;padding:4px;border-radius:10px;
  background:#fff;color:#0f172a;border:1px solid rgba(15,23,42,.12);box-shadow:0 12px 32px rgba(15,23,42,.18);
  font:13px/1.35 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;text-align:left}
.cx-pop .cx-titulo{padding:5px 10px 3px;font-size:11px;color:#64748b}
.cx-pop button{display:block;width:100%;padding:6px 10px;border:0;border-radius:7px;background:none;color:inherit;
  font:inherit;text-align:left;cursor:pointer}
.cx-pop button:hover,.cx-pop button:focus-visible{background:rgba(29,78,216,.09);outline:none}
.cx-pop button.cx-sug{font-weight:600;color:#1d4ed8}
.cx-pop .cx-vazio{padding:6px 10px;color:#64748b}
.cx-pop hr{border:0;border-top:1px solid rgba(15,23,42,.1);margin:4px 2px}
.dark .cx-pop{background:#1c1c1e;color:#f1f5f9;border-color:rgba(255,255,255,.12);box-shadow:0 12px 32px rgba(0,0,0,.5)}
.dark .cx-pop .cx-titulo,.dark .cx-pop .cx-vazio{color:#94a3b8}
.dark .cx-pop button.cx-sug{color:#60a5fa}
.dark .cx-pop hr{border-top-color:rgba(255,255,255,.12)}
`;

function ehCampoDeTexto(el: Element | null): el is Campo {
  if (!el) return false;
  if (el.tagName === "TEXTAREA") return true;
  if (el.tagName !== "INPUT") return false;
  return TIPOS_TEXTO.has(((el as HTMLInputElement).getAttribute("type") || "").toLowerCase());
}

/** Campos marcados pelo próprio app como "não corrigir" (horários, chaves, códigos) ficam de fora. */
function campoAceito(el: Campo): boolean {
  if (el.dataset.cx === "off") return false;
  if (el.dataset.cx !== "on") {
    if (el.getAttribute("spellcheck") === "false" || el.closest("[data-corretor='off']")) { el.dataset.cx = "off"; return false; }
    el.dataset.cx = "on";
    el.spellcheck = false; // evita o sublinhado duplicado do navegador
  }
  return !el.readOnly && !el.disabled;
}

export function instalarCorretor(doc: Document | null | undefined) {
  if (!doc || documentos.has(doc) || !doc.body) return;
  const win = doc.defaultView;
  if (!win) return;
  documentos.add(doc);

  const estilo = doc.createElement("style");
  estilo.textContent = ESTILO;
  doc.head.appendChild(estilo);

  const estados = new Map<Campo, Estado>();
  let pop: HTMLDivElement | null = null;
  let agendado = 0;

  const agendar = () => {
    if (!agendado) agendado = win.requestAnimationFrame(atualizar);
  };

  function remover(el: Campo) {
    estados.get(el)?.espelho.remove();
    estados.delete(el);
  }

  function copiarEstilo(el: Campo, espelho: HTMLDivElement) {
    const cs = win!.getComputedStyle(el);
    const s = espelho.style;
    for (const p of ["fontFamily", "fontSize", "fontWeight", "fontStyle", "fontStretch", "letterSpacing", "wordSpacing",
      "textTransform", "textIndent", "textAlign", "direction", "tabSize", "paddingTop", "paddingLeft", "paddingBottom",
      "borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth", "borderRadius", "fontVariant"] as const) {
      (s as any)[p] = (cs as any)[p];
    }
    const bordas = parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth);
    const barra = Math.max(0, el.offsetWidth - el.clientWidth - bordas);
    s.paddingRight = `${parseFloat(cs.paddingRight) + barra}px`;
    if (el.tagName === "TEXTAREA") {
      s.whiteSpace = "pre-wrap";
      s.overflowWrap = cs.overflowWrap === "normal" ? "break-word" : cs.overflowWrap;
      s.wordBreak = cs.wordBreak;
      s.lineHeight = cs.lineHeight;
    } else {
      // Input: o texto fica centrado na vertical, numa linha só.
      s.whiteSpace = "pre";
      const interno = el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      s.lineHeight = `${Math.max(interno, 0)}px`;
    }
  }

  function montarTexto(est: Estado) {
    const { espelho, texto, erros, excluir } = est;
    espelho.textContent = "";
    est.spans = [];
    let pos = 0;
    for (const e of erros) {
      if (excluir >= e.inicio && excluir <= e.fim) continue;
      if (e.inicio > pos) espelho.appendChild(doc!.createTextNode(texto.slice(pos, e.inicio)));
      const span = doc!.createElement("span");
      span.className = "cx-erro";
      span.textContent = texto.slice(e.inicio, e.fim);
      span.dataset.inicio = String(e.inicio);
      span.dataset.fim = String(e.fim);
      espelho.appendChild(span);
      est.spans.push(span);
      pos = e.fim;
    }
    espelho.appendChild(doc!.createTextNode(texto.slice(pos) + "​"));
  }

  /** O campo está visível e não está coberto por outra coisa (janela, menu, outra aba)? */
  function visivel(el: Campo, r: DOMRect): boolean {
    if (r.width < 8 || r.height < 8) return false;
    if (r.bottom < 0 || r.top > win!.innerHeight || r.right < 0 || r.left > win!.innerWidth) return false;
    const x = Math.min(Math.max(r.left + 6, 0), win!.innerWidth - 1);
    const y = Math.min(Math.max(r.top + r.height / 2, 0), win!.innerHeight - 1);
    const topo = doc!.elementFromPoint(x, y);
    return !!topo && (topo === el || el.contains(topo) || (topo as Element).closest?.(".cx-pop") != null);
  }

  function atualizar() {
    agendado = 0;
    const ligado = corretorAtivo();
    if (!ligado || !motorPronto()) {
      for (const el of [...estados.keys()]) remover(el);
      if (!ligado) fecharPop();
      return;
    }
    const campos = new Set<Campo>();
    doc!.querySelectorAll("textarea, input").forEach((el) => {
      if (ehCampoDeTexto(el) && campoAceito(el)) campos.add(el);
    });
    for (const el of [...estados.keys()]) if (!campos.has(el)) remover(el);

    // Primeiro mede tudo, depois escreve (evita recálculos de layout repetidos).
    const medidas: Array<[Campo, DOMRect]> = [];
    for (const el of campos) {
      const r = el.getBoundingClientRect();
      if (el.value && visivel(el, r)) medidas.push([el, r]);
      else remover(el);
    }
    for (const [el, r] of medidas) {
      let est = estados.get(el);
      const ativo = doc!.activeElement === el;
      const excluir = ativo && el.dataset.cxDigitando === "1" ? el.selectionEnd ?? -1 : -1;
      if (!est) {
        const espelho = doc!.createElement("div");
        espelho.className = "cx-espelho";
        espelho.setAttribute("aria-hidden", "true");
        doc!.body.appendChild(espelho);
        est = { espelho, texto: "", largura: -1, excluir: -2, erros: [], spans: [] };
        estados.set(el, est);
      }
      const s = est.espelho.style;
      s.left = `${r.left + win!.scrollX}px`;
      s.top = `${r.top + win!.scrollY}px`;
      s.width = `${r.width}px`;
      s.height = `${r.height}px`;
      if (est.texto !== el.value || est.largura !== r.width || est.excluir !== excluir) {
        if (est.largura !== r.width) copiarEstilo(el, est.espelho);
        est.texto = el.value;
        est.largura = r.width;
        est.excluir = excluir;
        est.erros = errosDoTexto(el.value);
        montarTexto(est);
      }
      est.espelho.scrollTop = el.scrollTop;
      est.espelho.scrollLeft = el.scrollLeft;
    }
  }

  // ---------- Janelinha de sugestões ----------

  function fecharPop() {
    pop?.remove();
    pop = null;
  }

  function trocarTexto(el: Campo, inicio: number, fim: number, novo: string) {
    const proto = el.tagName === "TEXTAREA" ? win!.HTMLTextAreaElement.prototype : win!.HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, "value")!.set!;
    setter.call(el, el.value.slice(0, inicio) + novo + el.value.slice(fim));
    el.dispatchEvent(new win!.Event("input", { bubbles: true }));
    el.dispatchEvent(new win!.Event("change", { bubbles: true }));
    const cursor = inicio + novo.length;
    try { el.setSelectionRange(cursor, cursor); } catch { /* ignora */ }
    delete el.dataset.cxDigitando;
    agendar();
  }

  function botao(texto: string, classe: string, acao: () => void) {
    const b = doc!.createElement("button");
    b.type = "button";
    b.textContent = texto;
    if (classe) b.className = classe;
    b.addEventListener("mousedown", (e) => e.preventDefault()); // mantém o foco no campo
    b.addEventListener("click", (e) => { e.preventDefault(); acao(); });
    return b;
  }

  function abrirPop(el: Campo) {
    fecharPop();
    if (!corretorAtivo() || !motorPronto()) return;
    const est = estados.get(el);
    if (!est || el.selectionStart !== el.selectionEnd) return;
    const cursor = el.selectionStart ?? -1;
    const span = est.spans.find((sp) => cursor >= Number(sp.dataset.inicio) && cursor <= Number(sp.dataset.fim));
    if (!span) return;
    const inicio = Number(span.dataset.inicio);
    const fim = Number(span.dataset.fim);
    const palavra = el.value.slice(inicio, fim);
    const r = span.getBoundingClientRect();

    pop = doc!.createElement("div");
    pop.className = "cx-pop";
    pop.setAttribute("role", "menu");
    const titulo = doc!.createElement("div");
    titulo.className = "cx-titulo";
    titulo.textContent = `Sugestões para "${palavra}"`;
    pop.appendChild(titulo);
    const lista = sugestoes(palavra);
    if (lista.length === 0) {
      const vazio = doc!.createElement("div");
      vazio.className = "cx-vazio";
      vazio.textContent = "Nenhuma sugestão";
      pop.appendChild(vazio);
    }
    for (const sug of lista) pop.appendChild(botao(sug, "cx-sug", () => { fecharPop(); trocarTexto(el, inicio, fim, sug); }));
    pop.appendChild(doc!.createElement("hr"));
    pop.appendChild(botao("Ignorar", "", () => { ignorarPalavra(palavra); fecharPop(); refazerTudo(); }));
    pop.appendChild(botao("Adicionar ao dicionário", "", () => { adicionarAoDicionario(palavra); fecharPop(); refazerTudo(); }));
    doc!.body.appendChild(pop);

    const largura = pop.offsetWidth;
    const altura = pop.offsetHeight;
    let left = r.left;
    let top = r.bottom + 4;
    if (left + largura > win!.innerWidth - 8) left = win!.innerWidth - largura - 8;
    if (top + altura > win!.innerHeight - 8) top = r.top - altura - 4;
    pop.style.left = `${Math.max(8, left) + win!.scrollX}px`;
    pop.style.top = `${Math.max(8, top) + win!.scrollY}px`;
  }

  /** Depois de ignorar ou adicionar uma palavra, refaz os sublinhados em todos os documentos. */
  function refazerTudo() {
    for (const d of documentos) d.dispatchEvent(new CustomEvent(EVENTO_MUDOU));
  }

  // ---------- Eventos ----------

  doc.addEventListener("input", (e) => {
    const el = e.target as Element;
    if (ehCampoDeTexto(el)) {
      if (e.isTrusted) el.dataset.cxDigitando = "1";
      fecharPop();
    }
    agendar();
  }, true);

  const aoMoverCursor = (e: Event) => {
    const el = e.target as Element;
    if (!ehCampoDeTexto(el) || el.dataset.cx !== "on") return;
    if (e instanceof win.KeyboardEvent) {
      if (e.key === "Escape") { fecharPop(); return; }
      if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown"].includes(e.key)) return;
    }
    delete el.dataset.cxDigitando;
    atualizar();
    abrirPop(el);
  };
  doc.addEventListener("mouseup", aoMoverCursor, true);
  doc.addEventListener("keyup", aoMoverCursor, true);

  doc.addEventListener("focusout", (e) => {
    const el = e.target as Element;
    if (ehCampoDeTexto(el)) delete el.dataset.cxDigitando;
    // Clique na janelinha não tira o foco (mousedown cancelado); qualquer outra saída fecha.
    fecharPop();
    agendar();
  }, true);

  doc.addEventListener("mousedown", (e) => {
    if (pop && !pop.contains(e.target as Node)) fecharPop();
  }, true);

  doc.addEventListener("focusin", agendar, true);
  doc.addEventListener("scroll", () => { fecharPop(); agendar(); }, true);
  doc.addEventListener("transitionend", agendar, true);
  doc.addEventListener(EVENTO_MUDOU, () => {
    for (const est of estados.values()) est.texto = "\u0000"; // força refazer
    agendar();
  });
  win.addEventListener("resize", agendar);

  new win.MutationObserver((mudancas) => {
    // Ignora as mudanças feitas pelo próprio corretor.
    if (mudancas.every((m) => (m.target as Element).closest?.(".cx-espelho, .cx-pop") || [...m.addedNodes, ...m.removedNodes].every((n) => (n as Element).classList?.contains("cx-espelho") || (n as Element).classList?.contains("cx-pop")))) return;
    agendar();
  }).observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style", "hidden", "open"] });

  // Valores trocados pelo app sem digitação (abrir projeto, buscar do MFV) também são conferidos.
  win.setInterval(agendar, 1500);

  void carregarMotor().then(agendar);
}
