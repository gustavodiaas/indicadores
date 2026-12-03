import { describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { resetSharedStateForTests, useAppStore } from "./useAppStore";

describe("estado compartilhado", () => {
  it("one part saving never erases what another part typed", () => {
    localStorage.clear();
    resetSharedStateForTests();
    const pagina = renderHook(() => useAppStore()); // Resumo e demais abas
    const gbo = renderHook(() => useAppStore());    // GBO, montado ao mesmo tempo

    act(() => pagina.result.current.updateModule("resumo", { especialista: "Móveis de madeira", problemas: "Retrabalho" }));
    act(() => gbo.result.current.updateModule("gbo", { demanda: 150 }));

    const salvo = JSON.parse(localStorage.getItem("consultoria-lean-state")!);
    expect(salvo.resumo).toMatchObject({ especialista: "Móveis de madeira", problemas: "Retrabalho" });
    expect(salvo.gbo.demanda).toBe(150);
    expect(gbo.result.current.state.resumo.especialista).toBe("Móveis de madeira");
    expect(pagina.result.current.state.gbo.demanda).toBe(150);
  });
});
