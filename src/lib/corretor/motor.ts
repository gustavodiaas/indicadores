// Motor do corretor ortográfico: Hunspell (WebAssembly) com o dicionário VERO de português do Brasil.
// Tudo fica dentro do app: não depende do navegador nem de internet.
import { loadModule } from "hunspell-asm";

type Hunspell = ReturnType<Awaited<ReturnType<typeof loadModule>>["create"]>;

const CHAVE_USUARIO = "corretor-palavras-usuario";

/** Termos de consultoria e Lean que o dicionário geral não conhece. */
export const GLOSSARIO = [
  "Lean", "kaizen", "kaizens", "kanban", "kanbans", "takt", "heijunka", "jidoka", "andon", "gemba", "genba",
  "muda", "mura", "muri", "poka-yoke", "pokayoke", "setup", "setups", "lead", "time", "leadtime", "payback",
  "checklist", "checklists", "layout", "layouts", "workshop", "workshops", "feedback", "feedbacks", "dashboard",
  "dashboards", "workflow", "benchmark", "benchmarking", "brainstorming", "stakeholder", "stakeholders",
  "coaching", "follow-up", "kick-off", "startup", "software", "softwares", "hardware", "online", "offline",
  "e-mail", "e-mails", "email", "emails", "site", "sites", "link", "links", "upload", "download", "Gantt",
  "Pareto", "Ishikawa", "just-in-time", "milk-run", "milkrun", "supermercado", "FIFO", "kpi", "kpis",
  "Hoshin", "Kanri", "Toyota", "Ohno", "shitsuke", "seiri", "seiton", "seiso", "seiketsu", "jishu", "hozen",
  "Excel", "Word", "PowerPoint", "WhatsApp", "Teams", "cronoanálise", "cronoanálises", "retrabalho",
  "retrabalhos", "subconjunto", "subconjuntos", "multifuncional", "multifuncionais", "multiprocesso",
  "pré-montagem", "pós-venda", "on-line", "standard", "work", "kit", "kits", "mizusumashi", "spaghetti",
];

export function palavrasDoUsuario(): string[] {
  try {
    const lista = JSON.parse(localStorage.getItem(CHAVE_USUARIO) || "[]");
    return Array.isArray(lista) ? lista.filter((p) => typeof p === "string") : [];
  } catch {
    return [];
  }
}

function guardarPalavraDoUsuario(palavra: string) {
  try {
    const lista = palavrasDoUsuario();
    if (!lista.includes(palavra)) localStorage.setItem(CHAVE_USUARIO, JSON.stringify([...lista, palavra]));
  } catch { /* sem armazenamento: vale só nesta sessão */ }
}

let carregando: Promise<Hunspell | null> | null = null;
let motor: Hunspell | null = null;
const cache = new Map<string, boolean>();
const ignoradas = new Set<string>();

/** Carrega o dicionário uma única vez (cerca de meio segundo). */
export function carregarMotor(): Promise<Hunspell | null> {
  if (!carregando) {
    carregando = (async () => {
      const [aff, dic, factory] = await Promise.all([
        import("../../../node_modules/dictionary-pt/index.aff?raw").then((m) => m.default),
        import("../../../node_modules/dictionary-pt/index.dic?raw").then((m) => m.default),
        loadModule(),
      ]);
      const enc = new TextEncoder();
      const h = factory.create(factory.mountBuffer(enc.encode(aff), "pt-BR.aff"), factory.mountBuffer(enc.encode(dic), "pt-BR.dic"));
      for (const p of [...GLOSSARIO, ...palavrasDoUsuario()]) h.addWord(p);
      motor = h;
      return h;
    })().catch((erro) => {
      console.warn("Corretor ortográfico indisponível:", erro);
      return null;
    });
  }
  return carregando;
}

export function motorPronto() {
  return motor !== null;
}

/** Palavras que não fazem sentido corrigir: siglas, códigos, letras soltas. */
export function deveIgnorar(palavra: string): boolean {
  if (palavra.length < 2) return true;
  if (/\d/.test(palavra)) return true;
  const letras = palavra.replace(/[-'’]/g, "");
  if (letras === letras.toUpperCase() && letras !== letras.toLowerCase()) return true; // sigla (GBO, MFV, OEE)
  return false;
}

/** true quando a palavra está certa (ou o motor ainda não carregou). */
export function palavraCorreta(palavra: string): boolean {
  if (!motor || deveIgnorar(palavra)) return true;
  const chave = palavra.normalize("NFC");
  if (ignoradas.has(chave.toLowerCase())) return true;
  const salvo = cache.get(chave);
  if (salvo !== undefined) return salvo;
  let ok = motor.spell(chave);
  // Palavras com hífen: aceitas quando cada parte existe (ex.: pré-implementação).
  if (!ok && /[-]/.test(chave)) ok = chave.split("-").every((parte) => !parte || deveIgnorar(parte) || motor!.spell(parte));
  cache.set(chave, ok);
  return ok;
}

export function sugestoes(palavra: string, max = 5): string[] {
  if (!motor) return [];
  return motor.suggest(palavra.normalize("NFC")).slice(0, max);
}

export function ignorarPalavra(palavra: string) {
  ignoradas.add(palavra.normalize("NFC").toLowerCase());
}

export function adicionarAoDicionario(palavra: string) {
  const p = palavra.normalize("NFC");
  guardarPalavraDoUsuario(p);
  motor?.addWord(p);
  cache.clear();
}

export interface Trecho {
  palavra: string;
  inicio: number;
  fim: number;
}

/** Separa as palavras de um texto, pulando endereços de site e de e-mail. */
export function separarPalavras(texto: string): Trecho[] {
  const trechos: Trecho[] = [];
  const re = /[\p{L}\p{M}]+(?:[-'’][\p{L}\p{M}]+)*/gu;
  for (const m of texto.matchAll(re)) {
    const inicio = m.index!;
    const fim = inicio + m[0].length;
    const antes = texto[inicio - 1] || "";
    const depois = texto[fim] || "";
    if (/[@/\\._:]/.test(antes) || /[@/\\_]/.test(depois) || (depois === "." && /[\p{L}\d]/u.test(texto[fim + 1] || ""))) continue;
    trechos.push({ palavra: m[0], inicio, fim });
  }
  return trechos;
}

export function errosDoTexto(texto: string): Trecho[] {
  return separarPalavras(texto).filter((t) => !palavraCorreta(t.palavra));
}
