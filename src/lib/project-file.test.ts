import { describe, expect, it } from "vitest";
import { PROJECT_KEYS, buildProjectFile, parseOpenedFile, projectFileName, writeProjectParts } from "./project-file";

const memory = (init: Record<string, string> = {}) => {
  const data = { ...init };
  return {
    data,
    getItem: (k: string) => (k in data ? data[k] : null),
    setItem: (k: string, v: string) => { data[k] = v; },
    removeItem: (k: string) => { delete data[k]; },
  };
};

describe("arquivo único do projeto", () => {
  it("joins the app, MFV and Gantt data and opens it back", () => {
    const store = memory({ [PROJECT_KEYS.mfv]: JSON.stringify({ current: { elements: [1] } }), [PROJECT_KEYS.gantt]: JSON.stringify({ projectName: "Estudo", scenarios: {} }) });
    const app = { resumo: { nomeEmpresa: "Empresa X" }, planoAcao: { acoes: [{ what: "a" }] }, gbo: { operacoes: [] } };
    const file = buildProjectFile(app, store);
    expect(file).toMatchObject({ format: "central-indicadores-projeto", app, mfv: { current: { elements: [1] } }, gantt: { projectName: "Estudo" } });

    const opened = parseOpenedFile(JSON.stringify(file));
    expect(opened.kind).toBe("projeto");
    const target = memory({ [PROJECT_KEYS.mfv]: "old" });
    if (opened.kind === "projeto") writeProjectParts({ ...opened.parts, mfv: null }, target);
    expect(JSON.parse(target.data[PROJECT_KEYS.app])).toEqual(app);
    expect(target.data[PROJECT_KEYS.mfv]).toBeUndefined(); // o MFV do projeto anterior não fica
  });

  it("still opens the old files of each tab", () => {
    expect(parseOpenedFile(JSON.stringify({ resumo: { nomeEmpresa: "A" } })).kind).toBe("central");
    expect(parseOpenedFile(JSON.stringify({ format: "mfv-simulation-project", workspace: { current: {} } })).kind).toBe("mfv");
    expect(parseOpenedFile(JSON.stringify({ projectName: "G", scenarios: { current: {} } })).kind).toBe("gantt");
    expect(() => parseOpenedFile("não é json")).toThrow();
  });

  it("names the file after the company", () => {
    expect(projectFileName("MOVEIS SANDER LTDA")).toBe("MOVEIS_SANDER_LTDA.lean");
    expect(projectFileName("")).toBe("Projeto.lean");
  });
});
