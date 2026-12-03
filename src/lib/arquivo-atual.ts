// Lembra o arquivo .lean em uso (aberto ou salvo por último) para o botão "Salvar"
// gravar por cima dele, sem perguntar a pasta nem pedir para substituir.
// Usa a API de arquivos do Chrome/Edge; o "atalho" para o arquivo fica guardado no IndexedDB
// e continua valendo depois de fechar e abrir o app.

export const DB_ARQUIVO_ATUAL = "central-arquivo-atual";
const STORE = "arquivo";
const CHAVE = "atual";
export const EVENTO_ARQUIVO_ATUAL = "arquivo-atual-mudou";

export interface ArquivoAtual {
  handle: FileSystemFileHandle;
  nome: string;
}

export const TIPOS_LEAN = [{ description: "Projeto da Central de Indicadores", accept: { "application/json": [".lean"] } }];

export function podeLembrarArquivo(): boolean {
  return typeof (window as any).showSaveFilePicker === "function" && typeof indexedDB !== "undefined";
}

function abrirBanco(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_ARQUIVO_ATUAL, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function operar<T>(modo: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await abrirBanco();
  try {
    return await new Promise<T>((resolve, reject) => {
      const req = fn(db.transaction(STORE, modo).objectStore(STORE));
      req.onsuccess = () => resolve(req.result as T);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

function avisar() {
  window.dispatchEvent(new CustomEvent(EVENTO_ARQUIVO_ATUAL));
}

// O atalho entregue pela janela do navegador já vem com permissão de gravar; enquanto o app está aberto
// ele é usado direto. A cópia do IndexedDB serve para lembrar o arquivo depois de fechar e abrir.
let emMemoria: ArquivoAtual | null = null;

export async function lembrarArquivo(handle: FileSystemFileHandle) {
  emMemoria = { handle, nome: handle.name };
  try {
    await operar("readwrite", (s) => s.put({ handle, nome: handle.name } satisfies ArquivoAtual, CHAVE));
  } catch { /* sem IndexedDB: vale até fechar o app */ }
  avisar();
}

export async function esquecerArquivo() {
  emMemoria = null;
  try { await operar("readwrite", (s) => s.delete(CHAVE)); } catch { /* ignora */ }
  avisar();
}

export async function arquivoAtual(): Promise<ArquivoAtual | null> {
  if (!podeLembrarArquivo()) return null;
  if (emMemoria) return emMemoria;
  try {
    const salvo = await operar<ArquivoAtual | undefined>("readonly", (s) => s.get(CHAVE));
    if (salvo?.handle) emMemoria = salvo;
    return emMemoria;
  } catch {
    return null;
  }
}

async function gravar(handle: FileSystemFileHandle, conteudo: string) {
  const writable = await handle.createWritable();
  await writable.write(new Blob([conteudo], { type: "application/json" }));
  await writable.close();
}

export type ResultadoSalvar =
  | { resultado: "salvo"; nome: string }
  | { resultado: "sem-arquivo" }
  | { resultado: "sem-permissao" | "sumiu"; nome: string; handle: FileSystemFileHandle; detalhe?: string };

/**
 * Grava por cima do arquivo em uso. Se o navegador ainda não deu permissão
 * (primeira vez depois de abrir o app), ele pergunta uma vez se pode salvar no arquivo.
 */
export async function salvarNoArquivoAtual(conteudo: string): Promise<ResultadoSalvar> {
  const atual = await arquivoAtual();
  if (!atual) return { resultado: "sem-arquivo" };
  const h: any = atual.handle;
  const nome = atual.nome;
  try {
    // Pede permissão antes de gravar, ainda dentro do clique (o navegador só mostra o aviso assim).
    const permissao = typeof h.queryPermission === "function" ? await h.queryPermission({ mode: "readwrite" }) : "granted";
    if (permissao !== "granted" && typeof h.requestPermission === "function") {
      const pedido = await h.requestPermission({ mode: "readwrite" });
      if (pedido !== "granted") return { resultado: "sem-permissao", nome, handle: atual.handle, detalhe: `permissão: ${pedido}` };
    }
    await gravar(atual.handle, conteudo);
    return { resultado: "salvo", nome };
  } catch (erro: any) {
    // Arquivo apagado, movido ou renomeado fora do app.
    if (erro?.name === "NotFoundError") {
      await esquecerArquivo();
      return { resultado: "sumiu", nome, handle: atual.handle };
    }
    return { resultado: "sem-permissao", nome, handle: atual.handle, detalhe: `${erro?.name || "erro"}: ${erro?.message || ""}`.trim() };
  }
}

/** Janela "Abrir" do Chrome/Edge, que devolve o atalho do arquivo. null = navegador sem suporte. */
export async function escolherArquivoParaAbrir(): Promise<{ file: File; handle: FileSystemFileHandle } | "cancelado" | null> {
  const picker = (window as any).showOpenFilePicker;
  if (typeof picker !== "function") return null;
  try {
    const [handle] = await picker({ multiple: false, types: TIPOS_LEAN, excludeAcceptAllOption: false });
    return { file: await handle.getFile(), handle };
  } catch (erro: any) {
    if (erro?.name === "AbortError") return "cancelado";
    return null; // sem permissão para a janela: usa o seletor comum
  }
}
