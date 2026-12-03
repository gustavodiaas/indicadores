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

export async function lembrarArquivo(handle: FileSystemFileHandle) {
  try {
    await operar("readwrite", (s) => s.put({ handle, nome: handle.name } satisfies ArquivoAtual, CHAVE));
  } catch { /* sem IndexedDB: o próximo Salvar pergunta a pasta de novo */ }
  avisar();
}

export async function esquecerArquivo() {
  try { await operar("readwrite", (s) => s.delete(CHAVE)); } catch { /* ignora */ }
  avisar();
}

export async function arquivoAtual(): Promise<ArquivoAtual | null> {
  if (!podeLembrarArquivo()) return null;
  try {
    const salvo = await operar<ArquivoAtual | undefined>("readonly", (s) => s.get(CHAVE));
    return salvo?.handle ? salvo : null;
  } catch {
    return null;
  }
}

async function gravar(handle: FileSystemFileHandle, conteudo: string) {
  const writable = await handle.createWritable();
  await writable.write(new Blob([conteudo], { type: "application/json" }));
  await writable.close();
}

/**
 * Grava por cima do arquivo em uso. Na primeira vez depois de abrir o app,
 * o navegador pergunta uma vez se pode salvar as alterações nele.
 */
export async function salvarNoArquivoAtual(conteudo: string): Promise<{ resultado: "salvo"; nome: string } | { resultado: "sem-arquivo" | "sem-permissao" | "sumiu" }> {
  const atual = await arquivoAtual();
  if (!atual) return { resultado: "sem-arquivo" };
  const h: any = atual.handle;
  try {
    let permissao = typeof h.queryPermission === "function" ? await h.queryPermission({ mode: "readwrite" }) : "granted";
    if (permissao !== "granted" && typeof h.requestPermission === "function") permissao = await h.requestPermission({ mode: "readwrite" });
    if (permissao !== "granted") return { resultado: "sem-permissao" };
    await gravar(atual.handle, conteudo);
    return { resultado: "salvo", nome: atual.nome };
  } catch (erro: any) {
    // Arquivo apagado, movido ou renomeado fora do app.
    if (erro?.name === "NotFoundError" || erro?.name === "NotReadableError") {
      await esquecerArquivo();
      return { resultado: "sumiu" };
    }
    throw erro;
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
