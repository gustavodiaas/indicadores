// Leva para o GBO o que já foi preenchido no MFV (estado atual): operações com o tempo de ciclo,
// demanda diária e tempo do turno.
import { materialFlowOrder } from "@/mfv/flow-order";
import type { CanvasState } from "@/mfv/canvas-types";
import type { GboData } from "@/store/useAppStore";

export const MFV_STORAGE_KEY = "mfv-canvas:v5";

export interface GboDoMfv {
  dados: Pick<GboData, "tempoUnidade" | "turnoTempo" | "turnoUnidade" | "demanda"> & { operacoes: { id: string; name: string; time: number; unit: "seconds" }[] };
  /** Processos do mapa sem tempo de ciclo (ficam fora do GBO). */
  semTempo: string[];
}

/** Monta os dados do GBO a partir do mapa do estado atual; null quando o mapa não tem processos nem demanda. */
export function gboDoMfv(canvas: Partial<CanvasState> | null | undefined): GboDoMfv | null {
  if (!canvas || !Array.isArray(canvas.elements)) return null;
  const { processes } = materialFlowOrder(canvas.elements, canvas.arrows ?? []);
  const nome = (label: string, i: number) => (label || "").replace(/\s+/g, " ").trim() || `Processo ${i + 1}`;

  const semTempo: string[] = [];
  const operacoes = processes.flatMap((p, i) => {
    const tc = Number(p.data?.tc) || 0;
    if (tc <= 0) { semTempo.push(nome(p.label, i)); return []; }
    return [{ id: `mfv-${p.id}`, name: nome(p.label, i), time: tc, unit: "seconds" as const }];
  });

  const a = canvas.assumptions;
  const mix = Array.isArray(a?.productMix) ? a!.productMix : [];
  const mensal = mix.length ? mix.reduce((s, item) => s + (Number(item.monthlyDemand) || 0), 0) : Number(a?.monthlyDemand) || 0;
  const dias = Number(a?.workdaysPerMonth) || 0;
  const demanda = mensal > 0 && dias > 0 ? mensal / dias : 0;
  const turno = Number(a?.availableMinutesPerDay) || 0;

  if (!operacoes.length && !semTempo.length && !demanda && !turno) return null;
  return {
    dados: { operacoes, tempoUnidade: "seconds", turnoTempo: turno, turnoUnidade: "minutes", demanda },
    semTempo,
  };
}

/** Lê o mapa do estado atual que o MFV guardou neste navegador. */
export function lerMfvAtual(storage: Pick<Storage, "getItem"> = localStorage): Partial<CanvasState> | null {
  try {
    const raw = storage.getItem(MFV_STORAGE_KEY);
    return raw ? JSON.parse(raw)?.current ?? null : null;
  } catch {
    return null;
  }
}
