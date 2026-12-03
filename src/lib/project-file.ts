// Arquivo único do projeto (.lean): junta os dados de todas as abas — Central (Proposta, Resumo,
// indicadores, 5W2H, A3, GBO, Relatório), MFV e Gantt — num só JSON.
// Abre também os arquivos antigos: o .lean só da Central, o projeto do MFV e o backup do Gantt.

import { lembrarArquivo, TIPOS_LEAN } from "./arquivo-atual";

export const PROJECT_FORMAT = "central-indicadores-projeto";

/** Onde cada parte fica guardada no navegador. */
export const PROJECT_KEYS = {
  app: "consultoria-lean-state",
  mfv: "mfv-canvas:v5",
  gantt: "exata.trabalhoPadronizado.v1",
} as const;

type Part = keyof typeof PROJECT_KEYS;

export interface ProjectFile {
  format: typeof PROJECT_FORMAT;
  version: 1;
  savedAt: string;
  app: unknown;
  mfv: unknown | null;
  gantt: unknown | null;
}

/** Como o arquivo aberto deve ser aplicado. */
export type OpenedFile =
  | { kind: "projeto"; parts: Record<Part, unknown | null> }
  | { kind: "central"; app: Record<string, unknown> }
  | { kind: "mfv"; mfv: unknown }
  | { kind: "gantt"; gantt: unknown };

const readJson = (storage: Pick<Storage, "getItem">, key: string) => {
  try {
    const raw = storage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

/** Monta o arquivo com o estado atual da Central e o que o MFV e o Gantt guardaram no navegador. */
export function buildProjectFile(app: unknown, storage: Pick<Storage, "getItem"> = localStorage): ProjectFile {
  return {
    format: PROJECT_FORMAT,
    version: 1,
    savedAt: new Date().toISOString(),
    app,
    mfv: readJson(storage, PROJECT_KEYS.mfv),
    gantt: readJson(storage, PROJECT_KEYS.gantt),
  };
}

/** Reconhece o arquivo aberto: projeto completo ou um dos arquivos antigos de cada aba. */
export function parseOpenedFile(text: string): OpenedFile {
  let data: any;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("O arquivo não é um projeto válido.");
  }
  if (!data || typeof data !== "object") throw new Error("O arquivo não é um projeto válido.");
  if (data.format === PROJECT_FORMAT) {
    if (!data.app || typeof data.app !== "object") throw new Error("O arquivo do projeto está incompleto.");
    return { kind: "projeto", parts: { app: data.app, mfv: data.mfv ?? null, gantt: data.gantt ?? null } };
  }
  if (data.format === "mfv-simulation-project" && data.workspace && typeof data.workspace === "object") {
    return { kind: "mfv", mfv: data.workspace };
  }
  if (data.scenarios && typeof data.scenarios === "object" && "projectName" in data) {
    return { kind: "gantt", gantt: data };
  }
  return { kind: "central", app: data };
}

/** Grava as partes no navegador; uma parte vazia apaga a do projeto anterior. */
export function writeProjectParts(parts: Partial<Record<Part, unknown | null>>, storage: Pick<Storage, "setItem" | "removeItem"> = localStorage) {
  for (const part of Object.keys(parts) as Part[]) {
    const value = parts[part];
    if (value === null || value === undefined) storage.removeItem(PROJECT_KEYS[part]);
    else storage.setItem(PROJECT_KEYS[part], JSON.stringify(value));
  }
}

export const projectFileName = (empresa?: string) =>
  `${(empresa || "").trim().replace(/[\\/:*?"<>|]+/g, "").replace(/\s+/g, "_") || "Projeto"}.lean`;

/**
 * Salva o arquivo perguntando a pasta e o nome (Chrome e Edge).
 * Nos navegadores sem essa janela, baixa o arquivo na pasta de downloads.
 * O arquivo escolhido passa a ser o "arquivo em uso": o próximo Salvar grava direto nele.
 * Retorna "salvo", "baixado" ou "cancelado".
 */
export async function saveWithPicker(contents: string, suggestedName: string, startIn?: FileSystemHandle): Promise<"salvo" | "baixado" | "cancelado"> {
  const picker = (window as any).showSaveFilePicker;
  if (typeof picker === "function") {
    try {
      const handle = await picker({ suggestedName, types: TIPOS_LEAN, ...(startIn ? { startIn } : {}) });
      const writable = await handle.createWritable();
      await writable.write(new Blob([contents], { type: "application/json" }));
      await writable.close();
      await lembrarArquivo(handle);
      return "salvo";
    } catch (error: any) {
      if (error?.name === "AbortError") return "cancelado";
      // Sem permissão para a janela (ex.: dentro de outro site): cai para o download comum.
    }
  }
  const url = URL.createObjectURL(new Blob([contents], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = suggestedName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return "baixado";
}
