import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import fs from "node:fs";
import path from "node:path";
import { dataPlanilha, lerCabecalho, linhasDoTexto, preencherAcoes, preencherCabecalho, textoCelula } from "./plano-acao-excel";

const modelo = async () => {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(fs.readFileSync(path.resolve(__dirname, "../assets/templates/template_5w2h.xlsx")) as any);
  return wb;
};

const cab = { empresa: "EMPRESA TESTE LTDA", responsavelEmpresa: "FULANO DE TAL", consultor: "Consultor Teste" };
const meta = { dataCriacao: "2026-10-01", objetivo: "Aumentar a produtividade no processo objeto da intervenção", meta: "Aumento de 20% de produtividade", indicador: "Produtividade" };
const longo = "Reorganizar as estações de trabalho em sequência, aproximando os operadores e eliminando estoques intermediários entre as estações de montagem e embalagem";

describe("Plano de Ação em Excel", () => {
  it("keeps the blue banner (logo) and writes the header in it", async () => {
    const wb = await modelo();
    const ws = wb.worksheets[0];
    preencherCabecalho(ws, cab, meta);
    expect(ws.getCell("A1").value).toBe("Empresa: EMPRESA TESTE LTDA");
    expect((ws.getCell("A2").fill as any).fgColor.argb).toBe("FF0022CC");
    expect(ws.getCell("B2").value).toBe("Responsável da empresa: FULANO DE TAL");
    expect(ws.getCell("F2").value).toBe("Consultor: Consultor Teste");
    expect(ws.getCell("B3").value).toEqual(new Date(Date.UTC(2026, 9, 1)));
    expect(ws.getCell("B3").numFmt).toBe("dd/mm/yyyy");
    expect(ws.getCell("G3").alignment.wrapText).toBe(true);
    expect(ws.getRow(3).height).toBeGreaterThan(15);
  });

  it("writes actions with real dates and rows tall enough for the text, and reads them back", async () => {
    const wb = await modelo();
    const ws = wb.worksheets[0];
    preencherCabecalho(ws, cab, meta);
    const acoes = Array.from({ length: 70 }, (_, i) => ({ what: `Ação ${i + 1}`, how: i === 0 ? longo : "Como", start: "2026-10-05", end: "2026-10-20", howMuch: "350,50", percent: 50, status: "EM ANDAMENTO" }));
    preencherAcoes(ws, acoes);
    expect(ws.getCell("D8").value).toEqual(new Date(Date.UTC(2026, 9, 5)));
    expect(ws.getCell("H8").value).toBe(350.5);
    expect(ws.getRow(8).height).toBeGreaterThanOrEqual(57.6);
    // linha além das formatadas no modelo recebe o mesmo estilo
    expect(ws.getCell("A77").alignment.wrapText).toBe(true);
    expect(ws.autoFilter).toBe("A6:L77");

    const relido = new ExcelJS.Workbook();
    await relido.xlsx.load(await wb.xlsx.writeBuffer() as any);
    const ws2 = relido.worksheets[0];
    expect(lerCabecalho(ws2)).toEqual(cab);
    expect(textoCelula(ws2.getCell("D8"))).toBe("2026-10-05");
    expect(textoCelula(ws2.getCell("B3"))).toBe("2026-10-01");
  });

  it("follows the consultant's layout: SENAI/Empresa, no 'Quando' and the table ends at the last action", async () => {
    const wb = await modelo();
    const ws = wb.worksheets[0];
    preencherCabecalho(ws, cab, { ...meta, respCriacao: "Consultor Teste", respRevisao: "FULANO" });
    preencherAcoes(ws, [{ what: "Ação 1" }, { what: "Ação 2" }, { what: "Ação 3" }]);
    expect([ws.getCell("C3").value, ws.getCell("D3").value, ws.getCell("C4").value, ws.getCell("D4").value]).toEqual(["SENAI:", "Consultor Teste", "Empresa:", "FULANO"]);
    expect(ws.getCell("D5").value).toBeNull();
    expect(ws.autoFilter).toBe("A6:L10");
    expect(ws.getCell("A11").value).toBeNull();
    expect(ws.getCell("L11").value).toBeNull();
    expect(ws.getCell("A11").fill).toBeUndefined();
    expect(ws.getCell("A10").border.bottom).toBeTruthy();
    expect(((ws as any).conditionalFormattings as { ref: string }[]).map(c => c.ref)).toEqual(["K8:K10", "L8:L10"]);
  });

  it("keeps the empty rows in the blank template", async () => {
    const wb = await modelo();
    const ws = wb.worksheets[0];
    preencherAcoes(ws, []);
    expect(ws.getCell("L12").value).toBe("NÃO INICIADO");
    expect(ws.getCell("A69").fill).toBeTruthy();
  });

  it("still reads the header of plans downloaded before", async () => {
    const wb = await modelo();
    const ws = wb.worksheets[0];
    ws.getCell("A1").value = "Empresa: ANTIGA LTDA";
    ws.getCell("A2").value = "Responsável da empresa:";
    ws.getCell("B2").value = "BELTRANO";
    ws.getCell("D2").value = "Consultor Antigo";
    expect(lerCabecalho(ws)).toEqual({ empresa: "ANTIGA LTDA", responsavelEmpresa: "BELTRANO", consultor: "Consultor Antigo" });
  });

  it("helpers", () => {
    expect(dataPlanilha("texto livre")).toBe("texto livre");
    expect(linhasDoTexto(longo, 46.4)).toBeGreaterThanOrEqual(3);
    expect(linhasDoTexto("a\nb", 10)).toBe(2);
  });
});
