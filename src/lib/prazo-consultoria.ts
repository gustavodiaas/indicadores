// Prazo da consultoria (dias corridos contados a partir da data de execução), conforme o porte da empresa.
export type Porte = "micro" | "pequena" | "";

export const PRAZO_DIAS: Record<Exclude<Porte, "">, { min: number; max: number; label: string }> = {
  micro: { min: 75, max: 90, label: "Microempresa" },
  pequena: { min: 90, max: 112, label: "Pequena e média empresa" },
};

/** Soma dias corridos a uma data "aaaa-mm-dd" (sem efeito de fuso/horário de verão). */
export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/** Dias corridos entre duas datas "aaaa-mm-dd". */
export function daysBetween(fromIso: string, toIso: string): number {
  const ms = (iso: string) => { const [y, m, d] = iso.split("-").map(Number); return Date.UTC(y, m - 1, d); };
  return Math.round((ms(toIso) - ms(fromIso)) / 86_400_000);
}

const isIso = (v: string | undefined): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);

export interface JanelaEncerramento {
  min: string;
  max: string;
  diasMin: number;
  diasMax: number;
  porteLabel: string;
  /** Dias corridos até o encerramento já informado (se houver). */
  dias?: number;
  status?: "ok" | "cedo" | "tarde";
}

/** Data mínima e máxima de encerramento técnico; null sem data de execução ou sem porte. */
export function janelaEncerramento(porte: Porte, dataExecucao?: string, dataEncerramento?: string): JanelaEncerramento | null {
  if (!porte || !isIso(dataExecucao)) return null;
  const p = PRAZO_DIAS[porte];
  const janela: JanelaEncerramento = {
    min: addDays(dataExecucao, p.min),
    max: addDays(dataExecucao, p.max),
    diasMin: p.min,
    diasMax: p.max,
    porteLabel: p.label,
  };
  if (isIso(dataEncerramento)) {
    janela.dias = daysBetween(dataExecucao, dataEncerramento);
    janela.status = janela.dias < p.min ? "cedo" : janela.dias > p.max ? "tarde" : "ok";
  }
  return janela;
}

/** "aaaa-mm-dd" → "dd/mm/aaaa". */
export const brDate = (iso: string) => iso.split("-").reverse().join("/");
