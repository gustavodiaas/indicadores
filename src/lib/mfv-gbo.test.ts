import { describe, expect, it } from "vitest";
import { gboDoMfv } from "./mfv-gbo";

const proc = (id: string, x: number, label: string, tc: number) => ({ id, kind: "process", x, y: 0, label, data: { tc } }) as any;

describe("GBO a partir do MFV", () => {
  it("takes the processes in flow order with their cycle times, daily demand and shift time", () => {
    const r = gboDoMfv({
      elements: [proc("b", 400, "Montagem", 197), proc("a", 100, "Corte\nCNC", 336), proc("c", 700, "Embalagem", 0)],
      arrows: [],
      assumptions: { monthlyDemand: 0, workdaysPerMonth: 21, availableMinutesPerDay: 528, productMix: [{ id: "p", name: "P", monthlyDemand: 3150, packSize: 1 }] },
    } as any)!;
    expect(r.dados.operacoes.map(o => [o.name, o.time, o.unit])).toEqual([["Corte CNC", 336, "seconds"], ["Montagem", 197, "seconds"]]);
    expect(r.dados).toMatchObject({ tempoUnidade: "seconds", turnoTempo: 528, turnoUnidade: "minutes", demanda: 150 });
    expect(r.semTempo).toEqual(["Embalagem"]);
  });

  it("returns nothing for an empty map", () => {
    expect(gboDoMfv(null)).toBeNull();
    expect(gboDoMfv({ elements: [], arrows: [], assumptions: { monthlyDemand: 0, workdaysPerMonth: 21, availableMinutesPerDay: 0, productMix: [] } } as any)).toBeNull();
  });
});
