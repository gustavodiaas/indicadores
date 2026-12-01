import { describe, expect, it } from "vitest";
import { addDays, brDate, daysBetween, janelaEncerramento } from "./prazo-consultoria";

describe("prazo da consultoria", () => {
  it("adds calendar days across months and years", () => {
    expect(addDays("2026-08-14", 75)).toBe("2026-10-28");
    expect(addDays("2026-08-14", 90)).toBe("2026-11-12");
    expect(addDays("2026-11-20", 112)).toBe("2027-03-12");
    expect(daysBetween("2026-08-14", "2026-10-19")).toBe(66);
  });

  it("micro: 75 to 90 days after the execution date", () => {
    const j = janelaEncerramento("micro", "2026-08-14");
    expect(j).toMatchObject({ min: "2026-10-28", max: "2026-11-12", diasMin: 75, diasMax: 90 });
    expect(j?.status).toBeUndefined();
  });

  it("pequena: 90 to 112 days, and flags a closing date outside the window", () => {
    expect(janelaEncerramento("pequena", "2026-08-14")).toMatchObject({ min: "2026-11-12", max: "2026-12-04" });
    expect(janelaEncerramento("pequena", "2026-08-14", "2026-10-19")).toMatchObject({ dias: 66, status: "cedo" });
    expect(janelaEncerramento("pequena", "2026-08-14", "2026-11-20")).toMatchObject({ status: "ok" });
    expect(janelaEncerramento("pequena", "2026-08-14", "2026-12-05")).toMatchObject({ status: "tarde" });
  });

  it("needs the execution date and the company size", () => {
    expect(janelaEncerramento("", "2026-08-14")).toBeNull();
    expect(janelaEncerramento("micro", "")).toBeNull();
    expect(brDate("2026-10-28")).toBe("28/10/2026");
  });
});
