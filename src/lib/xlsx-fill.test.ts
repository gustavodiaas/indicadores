import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { fillWorkbook } from "./xlsx-fill";
import JSZip from "jszip";
import { buildRelatorioTargets, mfvImageTarget, excelDate, missingRequired, pendingTexts, relatorioLinha, reportFileName, splitEndereco, type RelatorioTarget } from "./relatorio-map";
import { defaultState, syncRelatorioResumo } from "@/store/useAppStore";
import { buildConclusao, buildDescricao } from "./resumo-textos";
import { buildLaudoDisponibilidade, buildLaudoMovimentacao, buildLaudoPayback, buildLaudoProdutividade } from "./laudos";

const CREAM = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFF7D6" } } as const;
const GOLD = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEF2CB" } } as const;
const BLUE = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD6DDFF" } } as const;

/** Modelo fictício com o mesmo desenho do relatório (rótulo à esquerda, célula creme à direita). */
async function fakeTemplate() {
  const wb = new ExcelJS.Workbook();
  const dg = wb.addWorksheet("DADOS GERAIS");
  dg.getCell("B5").value = "CNPJ:"; dg.getCell("D5").fill = GOLD;
  dg.getCell("B6").value = "Razão Social:"; dg.getCell("D6").fill = GOLD; dg.getCell("D6").value = "CLIENTE ANTERIOR";
  dg.getCell("B10").value = "Porte da Empresa"; dg.getCell("D10").fill = GOLD;
  dg.getCell("B11").value = "HORAS"; dg.getCell("D11").value = { formula: 'IF(D10="MICRO EMPRESA","76","106")' }; dg.getCell("D11").fill = BLUE;
  dg.getCell("B13").value = "Endereço da empresa";
  dg.getCell("B14").value = "Cidade:"; dg.getCell("D14").fill = GOLD;
  dg.getCell("B23").value = "Cidade e estado do SENAI/DR";
  dg.getCell("B24").value = "Cidade:"; dg.getCell("D24").fill = CREAM;
  dg.getCell("B7").value = "Linha de produção, processo e/ou produto"; dg.getCell("D7").fill = GOLD;
  dg.getCell("B8").value = "Motivo para a seleção da linha:"; dg.getCell("D8").fill = GOLD;
  dg.getCell("B27").value = "Consultor(es) SENAI/DR";
  dg.getCell("B28").value = "Consultor(a) SENAI:"; dg.getCell("D28").fill = CREAM;
  dg.getCell("B29").value = "Consultor(a) SENAI (se aplicável):"; dg.getCell("D29").fill = CREAM;
  // Dados de um atendimento anterior e textos de instrução do modelo.
  dg.getCell("B9").value = "Família de produto:"; dg.getCell("D9").fill = GOLD; dg.getCell("D9").value = "PRODUTO ANTIGO";
  dg.getCell("D28").value = "CONSULTOR ANTIGO";
  dg.getCell("B30").value = "Total"; dg.getCell("D30").fill = CREAM; dg.getCell("D30").value = { formula: "1+1" };

  const rel = wb.addWorksheet("RELATÓRIO");
  rel.getCell("B4").value = "3.1"; rel.getCell("C4").value = "Descrição do processo produtivo";
  rel.getCell("B5").fill = CREAM; rel.getCell("B5").value = "Descreva o processo produtivo visualizado.";
  rel.getCell("B7").value = "3.2"; rel.getCell("C7").value = "MFV Estado Presente";
  rel.getCell("B8").fill = CREAM; rel.getCell("B8").value = "Inserir imagem do MFV Estado Presente.";
  rel.mergeCells("B8:G9");
  rel.getCell("C65").value = "Ferramentas utilizadas";
  rel.getCell("B66").fill = CREAM; rel.getCell("C66").value = "Mapa de Fluxo de Valor";
  rel.getCell("B67").fill = CREAM; rel.getCell("C67").value = "Poka Yoke"; rel.getCell("B67").value = "X";
  rel.getCell("B68").fill = CREAM; rel.getCell("C68").value = "Gerenciamento Diário - Gestão Visual - KPIs";
  rel.getCell("C22").value = "Número de operadores por turno antes da intervenção"; rel.getCell("D22").fill = CREAM; rel.getCell("I22").fill = CREAM;
  rel.getCell("C23").value = "Quantidade de horas por turno"; rel.getCell("D23").fill = CREAM;
  rel.getCell("C24").value = "Quantidade produzida por turno"; rel.getCell("D24").fill = CREAM;
  rel.getCell("C25").value = "Produtividade (medição inicial)"; rel.getCell("D25").value = { formula: "D24/D23/D22" };
  for (const r of [26, 27]) { rel.getCell(`C${r}`).fill = CREAM; rel.getCell(`D${r}`).fill = CREAM; rel.getCell(`I${r}`).fill = CREAM; }
  rel.getCell("C308").value = "Medições Finais";
  rel.getCell("C309").value = "Número de operadores por turno despois da intervenção"; rel.getCell("D309").fill = CREAM;
  rel.getCell("C310").value = "Quantidade de horas por turno"; rel.getCell("D310").fill = CREAM;
  rel.getCell("C311").value = "Quantidade produzida nas horas trabalhadas por turno"; rel.getCell("D311").fill = CREAM;
  rel.getCell("C312").value = "Produtividade (Final)";
  for (const r of [313, 314]) { rel.getCell(`C${r}`).value = { formula: `C${r - 287}` }; rel.getCell(`D${r}`).fill = CREAM; }
  rel.getCell("C329").value = "Ganho Financeiro mensal na empresa"; rel.getCell("E329").fill = CREAM;
  rel.getCell("B334").value = "3.11"; rel.getCell("C334").value = "Análise dos INDICADORES";
  rel.getCell("C335").fill = CREAM; rel.getCell("C335").value = "Descrever os impactos dos indicadores para empresa";
  rel.getCell("B338").value = "3.12"; rel.getCell("C338").value = "Análise do Retorno do Programa";
  rel.getCell("C339").fill = CREAM; rel.getCell("C339").value = "Gastos utilizados (Capex)";
  rel.getCell("C330").value = "Somatório de Investimento em Ações"; rel.getCell("E330").fill = CREAM; rel.getCell("E330").value = 1234;
  // Rótulo sem célula creme ao lado: não pode ser escrito.
  rel.getCell("C331").value = "Valor da consultoria"; rel.getCell("E331").fill = BLUE;
  const res = wb.addWorksheet("RESUMO");
  res.getCell("B4").value = "Data de Aceitação:"; res.getCell("C4").fill = CREAM;
  res.getCell("B5").value = "Data de Execução:"; res.getCell("C5").fill = CREAM;
  res.getCell("B6").value = "Data de Encerramento Técnico:"; res.getCell("C6").fill = CREAM;
  res.getCell("B11").value = "Nome UO"; for (const r of [12, 13, 14]) res.getCell(`B${r}`).fill = CREAM;
  const conc = wb.addWorksheet("CONCLUSÃO");
  conc.getCell("B2").value = "5 - CONCLUSÃO"; conc.getCell("B4").fill = CREAM;
  return new Uint8Array(await wb.xlsx.writeBuffer());
}

async function readBack(bytes: Uint8Array) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(bytes as unknown as ArrayBuffer);
  return wb;
}

const state = () => {
  const s = structuredClone(defaultState);
  s.proposta = { ...s.proposta, cnpj: "00.000.000/0001-00", razaoSocial: "Empresa Fictícia Ltda", porte: "micro", cidade: "Cidade Exemplo", uf: "RS" };
  s.resumo = { ...s.resumo, especialista: "Consultor Exemplo", nomeEmpresa: "Empresa Fictícia Ltda", processos: "corte, dobra e solda" };
  s.produtividade = { ...s.produtividade, volumeT1: 120.5, volumeT3: 150, horasT1: 8, horasT3: 7.5, operadoresT1: 3, operadoresT3: 2 };
  s.qualidade = { quantidadeT1: 1000, perdasT1: 50, quantidadeT3: 1000, perdasT3: 20 };
  s.area = { areaT1: 80, areaT3: 60, valorAluguel: 0 };
  s.payback = { ...s.payback, investimentoExtra: 5000, salarioBaseInicial: 9000, salarioBaseFinal: 6000 };
  return s;
};

describe("Relatório de atendimento", () => {
  it("writes only cream cells found by label and keeps everything else", async () => {
    const targets = buildRelatorioTargets(state());
    const { results, cleared, file } = await fillWorkbook(await fakeTemplate(), targets);
    const wb = await readBack(file!);
    const dg = wb.getWorksheet("DADOS GERAIS")!;
    const rel = wb.getWorksheet("RELATÓRIO")!;

    expect(dg.getCell("D5").value).toBe("00.000.000/0001-00");
    expect(dg.getCell("D6").value).toBe("Empresa Fictícia Ltda");
    expect(dg.getCell("D10").value).toBe("MICRO EMPRESA");
    expect(dg.getCell("D14").value).toBe("Cidade Exemplo"); // cidade da empresa, não a do SENAI
    expect(dg.getCell("D24").value).toBe("Porto Alegre"); // SENAI/DR, sempre Porto Alegre - RS
    expect(wb.getWorksheet("RESUMO")!.getCell("B12").value).toBe("IST - Mecatrônica");
    expect(wb.getWorksheet("RESUMO")!.getCell("B13").value).toBeNull();
    expect(dg.getCell("D28").value).toBeNull(); // "Especialista em" é a especialidade da empresa, não o consultor
    expect(dg.getCell("D29").value).toBeNull();
    expect((dg.getCell("D11").value as ExcelJS.CellFormulaValue).formula).toContain("MICRO EMPRESA");

    expect([rel.getCell("D22").value, rel.getCell("D23").value, rel.getCell("D24").value]).toEqual([3, 8, 120.5]);
    expect(rel.getCell("I22").value).toBeNull();
    expect([rel.getCell("D309").value, rel.getCell("D310").value, rel.getCell("D311").value]).toEqual([2, 7.5, 150]);
    expect((rel.getCell("D25").value as ExcelJS.CellFormulaValue).formula).toBe("D24/D23/D22");

    // Indicadores extras: nome, valor inicial e unidade; valor final na linha correspondente.
    expect([rel.getCell("C26").value, rel.getCell("D26").value, rel.getCell("I26").value]).toEqual(["Índice de peças conformes", 95, "porcentagem"]);
    expect([rel.getCell("C27").value, rel.getCell("D27").value, rel.getCell("I27").value]).toEqual(["Área ocupada", 80, "metros quadrados"]);
    expect([rel.getCell("D313").value, rel.getCell("D314").value]).toEqual([98, 60]);

    expect(rel.getCell("B5").value).toBe(buildDescricao(state().resumo).tela);
    expect(String(rel.getCell("B5").value)).toContain("corte, dobra e solda");
    expect(wb.getWorksheet("CONCLUSÃO")!.getCell("B4").value).toBe(buildConclusao(state()).textoTela.replace(/\n\n+/g, "\n"));

    // Limpeza: dados antigos saem, instruções e fórmulas ficam.
    expect(dg.getCell("D9").value).toBeNull();
    // Ferramentas obrigatórias sempre marcadas; outras marcações antigas são limpas.
    expect([rel.getCell("B66").value, rel.getCell("B67").value, rel.getCell("B68").value]).toEqual(["X", null, "X"]);
    expect(rel.getCell("B8").value).toBe("Inserir imagem do MFV Estado Presente.");
    expect((dg.getCell("D30").value as ExcelJS.CellFormulaValue).formula).toBe("1+1");
    expect(cleared.map(c => `${c.sheet}!${c.ref}`).sort()).toEqual(["DADOS GERAIS!D28", "DADOS GERAIS!D9", "RELATÓRIO!B67"]);

    // Só Produtividade marcada no Resumo (padrão): o 3.11 é o Laudo Operacional da aba.
    expect(rel.getCell("C335").value).toBe(buildLaudoProdutividade(state().produtividade));
    expect(rel.getCell("C339").value).toBe(buildLaudoPayback(state().payback, state().produtividade, state().resumo));

    expect(rel.getCell("E330").value).toBe(0); // investimento sempre R$ 0,00
    expect(results.find(r => r.target.id === "invest")!.cells).toEqual(["E330"]);
    expect(results.find(r => r.target.id === "cidade")!.cells).toEqual(["D14"]);
  });

  it("dry run locates without changing the file", async () => {
    const targets: RelatorioTarget[] = [{ kind: "label", id: "x", sheet: "DADOS GERAIS", label: "CNPJ", value: "1", campo: "CNPJ", origem: "Teste" }];
    const { results, file } = await fillWorkbook(await fakeTemplate(), targets, true);
    expect(file).toBeNull();
    expect(results[0].cells).toEqual(["D5"]);
  });

  it("uses the texts edited on the Resumo screen", () => {
    const s = state();
    s.resumo = { ...s.resumo, descricaoEditada: "Descrição escrita à mão.", conclusaoEditada: "Conclusão escrita à mão." };
    s.produtividade = { ...s.produtividade, laudoEditado: "Laudo operacional à mão." };
    s.payback = { ...s.payback, laudoEditado: "Laudo de payback à mão." };
    const t = buildRelatorioTargets(s);
    expect(t.find(x => x.id === "descricao")).toMatchObject({ value: "Descrição escrita à mão." });
    expect(t.find(x => x.id === "conclusao")).toMatchObject({ value: "Conclusão escrita à mão." });
    expect(t.find(x => x.id === "laudoProd")).toMatchObject({ value: "Laudo operacional à mão." });
    expect(t.find(x => x.id === "laudoPay")).toMatchObject({ value: "Laudo de payback à mão." });
  });

  it("writes the conclusion as running text, without blank lines", () => {
    const s = state();
    s.resumo = { ...s.resumo, nomeEmpresa: "Empresa X", conclusaoEditada: undefined as any };
    const gerada = buildRelatorioTargets(s).find(x => x.id === "conclusao") as any;
    expect(gerada.value).toContain("Empresa X");
    expect(gerada.value).not.toMatch(/\n\s*\n/);
    expect(gerada.value).toContain("\nO resultado geral do projeto");
    s.resumo = { ...s.resumo, conclusaoEditada: "Primeira parte.\r\n\r\n  \nSegunda parte.\n\nTerceira." };
    expect(buildRelatorioTargets(s).find(x => x.id === "conclusao")).toMatchObject({ value: "Primeira parte.\nSegunda parte.\nTerceira." });
  });

  it("3.11 brings, exactly, the laudo of each tool selected in the Resumo indicators", () => {
    const s = state();
    s.resumo = { ...s.resumo, indicadoresConclusao: ["produtividade", "payback", "disponibilidade", "movimentacao"] };
    s.produtividade = { ...s.produtividade, volumeT1: 94.29, volumeT3: 160.81, horasT1: 8.8, horasT3: 8.8, operadoresT1: 3, operadoresT3: 3 };
    s.disponibilidade = { ...s.disponibilidade, tempoTotalT1: 528, tempoTotalT3: 528, paradasNaoPlanT1: 105, paradasNaoPlanT3: 26 };
    s.movimentacao = { ...s.movimentacao, distanciaT1: 12, distanciaT3: 7.5, tempoT1: 0, tempoT3: 0, exibirNoLaudo: "distancia", ferramentaUtilizada: "Diagrama de Espaguete", acaoMelhoria: "o novo layout" };
    const texto = (buildRelatorioTargets(s).find(x => x.id === "laudoProd") as any).value as string;
    // Mesma ordem dos botões (Produtividade, Movimentação, Qualidade, Disponibilidade...), sem nome na frente
    // e sem o laudo de Payback (que vai no 3.12); Qualidade e Área não marcadas não entram.
    expect(texto).toBe([
      buildLaudoProdutividade(s.produtividade),
      buildLaudoMovimentacao(s.movimentacao).replace(/\n\n/g, "\n"),
      buildLaudoDisponibilidade(s.disponibilidade),
    ].join("\n"));
    expect(texto).toContain("Distância: A medição inicial era de 12m, reduzida para 7,5m, representando redução de 37,500000% em distância.");
    expect(texto).toContain("o tempo real de operação era de 423 minutos frente a um tempo disponível de 528 minutos");
    expect(texto).not.toContain("Payback");
  });

  it("3.10 names distance 'Movimentação'", () => {
    const s = state();
    s.produtividade = { ...s.produtividade, volumeT1: 94.29, volumeT3: 160.81, horasT1: 8.8, horasT3: 8.8, operadoresT1: 3, operadoresT3: 3 };
    s.disponibilidade = { ...s.disponibilidade, tempoTotalT1: 480, tempoTotalT3: 480, paradasNaoPlanT1: 100, paradasNaoPlanT3: 30 };
    s.qualidade = { ...s.qualidade, quantidadeT1: 0, quantidadeT3: 0 };
    s.area = { ...s.area, areaT1: 0, areaT3: 0 };
    s.leadtime = { ...s.leadtime, leadTimeT1: 0, leadTimeT3: 0, tempoT1: 0, tempoT3: 0 } as any;
    s.movimentacao = { ...s.movimentacao, distanciaT1: 80, distanciaT3: 50, tempoT1: 0, tempoT3: 0, ferramentaUtilizada: "Diagrama de Espaguete", acaoMelhoria: "o novo layout" };
    const t = buildRelatorioTargets(s);
    const nomes = t.filter(x => x.kind === "slot" && x.id.startsWith("indI")).map((x: any) => x.values[0].value);
    expect(nomes).toEqual(["Disponibilidade", "Movimentação"]);
  });

  it("sends laudos as soon as the tab has data and lists what is missing", () => {
    const s = structuredClone(defaultState);
    s.produtividade = { ...s.produtividade, volumeT1: 100 }; // só o inicial
    s.payback = { ...s.payback, valorConsultoria: 16516 }; // só o porte
    const t = buildRelatorioTargets(s);
    expect(t.map(x => x.id)).toEqual(expect.arrayContaining(["laudoProd", "laudoPay"]));
    expect(pendingTexts(s, t).map(p => p.campo)).toEqual(["3.1 Descrição do processo produtivo", "5 Conclusão"]);
  });

  it("names the file with the CNPJ digits and _RA", () => {
    const s = state();
    expect(reportFileName(s, "T4.2_V10.xlsx")).toBe("00000000000100_RA.xlsx");
    s.proposta = { ...s.proposta, cnpj: "" };
    expect(reportFileName(s, "T4.2_V10.xlsx")).toBe("T4.2_V10 - Empresa Fictícia Ltda.xlsx");
  });

  it("writes the Relatório form fields and requires them before download", async () => {
    const s = state();
    expect(missingRequired(s)).toEqual(["Linha de produção, processo e/ou produto", "Motivo para a seleção da linha", "Família de produto", "Consultor(a) SENAI", "Data de aceitação", "Data de execução", "Data de encerramento técnico"]);
    s.resumo = { ...s.resumo, atuacao: "Linha de montagem", motivacao: "Gargalo de entrega" }; // vêm do Resumo
    s.relatorio = { ...s.relatorio, familia: "Família A", consultores: ["Consultor Um", "Consultor Dois", "", "", ""], dataAceitacao: "2026-11-25", dataExecucao: "2026-12-01", dataEncerramento: "2027-01-15" };
    expect(missingRequired(s)).toEqual([]);
    expect(excelDate("2026-11-25")).toBe(46351);

    const { file } = await fillWorkbook(await fakeTemplate(), buildRelatorioTargets(s));
    const wb = await readBack(file!);
    const dg = wb.getWorksheet("DADOS GERAIS")!, res = wb.getWorksheet("RESUMO")!;
    expect([dg.getCell("D7").value, dg.getCell("D8").value, dg.getCell("D9").value]).toEqual(["Linha de montagem", "Gargalo de entrega", "Família A"]);
    expect([dg.getCell("D28").value, dg.getCell("D29").value]).toEqual(["Consultor Um", "Consultor Dois"]);
    // Datas como número do Excel (a célula do modelo real tem formato dd/mm/aaaa).
    expect([res.getCell("C4").value, res.getCell("C5").value, res.getCell("C6").value]).toEqual([46351, 46357, 46402]);

    // Linha e Motivo são os campos do Resumo (Área de Atuação e Motivação).
    s.resumo = { ...s.resumo, motivacao: "" };
    expect(missingRequired(s)).toEqual(["Motivo para a seleção da linha"]);
  });

  it("moves Linha/Motivo typed in the old Relatório into Resumo", () => {
    const old = { ...defaultState, resumo: { ...defaultState.resumo, motivacao: "Já no Resumo" }, relatorio: { ...defaultState.relatorio, linha: "Setor de Montagem", motivo: "Outro motivo" } };
    const s = syncRelatorioResumo(old);
    expect(s.resumo.atuacao).toBe("Setor de Montagem");
    expect(s.resumo.motivacao).toBe("Já no Resumo"); // não sobrescreve o que já existe no Resumo
    expect([s.relatorio.linha, s.relatorio.motivo]).toEqual([null, null]);
    expect(relatorioLinha(s)).toBe("Setor de Montagem");
  });

  it("places the MFV map picture in 3.2 without touching other parts", async () => {
    const image = { data: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), width: 1600, height: 900 };
    const { results, file } = await fillWorkbook(await fakeTemplate(), [mfvImageTarget(image)]);
    expect(results[0].cells).toEqual(["B8"]);
    const zip = await JSZip.loadAsync(file!);
    const media = Object.keys(zip.files).filter(f => /^xl\/media\/image\d+\.jpeg$/.test(f));
    expect(media).toHaveLength(1);
    expect(await zip.file("[Content_Types].xml")!.async("string")).toContain(`Extension="jpeg"`);
    const sheet = await zip.file("xl/worksheets/sheet2.xml")!.async("string");
    const rels = await zip.file("xl/worksheets/_rels/sheet2.xml.rels")!.async("string");
    const drawingTarget = /Type="[^"]*\/drawing" Target="\.\.\/drawings\/(drawing\d+\.xml)"/.exec(rels)?.[1];
    expect(drawingTarget).toBeTruthy();
    expect(sheet).toMatch(/<drawing r:id="rId\d+"\/>/);
    const drawing = await zip.file(`xl/drawings/${drawingTarget}`)!.async("string");
    expect(drawing).toContain("<xdr:pic>");
    // Dentro da área B8:G9 (colunas 1 a 6 e linhas 7 a 8, contadas a partir de 0).
    const [fromCol, fromRow] = [...drawing.matchAll(/<xdr:from><xdr:col>(\d+)<\/xdr:col><xdr:colOff>\d+<\/xdr:colOff><xdr:row>(\d+)</g)][0].slice(1).map(Number);
    const [toCol, toRow] = [...drawing.matchAll(/<xdr:to><xdr:col>(\d+)<\/xdr:col><xdr:colOff>\d+<\/xdr:colOff><xdr:row>(\d+)</g)][0].slice(1).map(Number);
    expect([fromCol >= 1, toCol <= 6, fromRow >= 7, toRow <= 8]).toEqual([true, true, true, true]);
    const dRels = await zip.file(`xl/drawings/_rels/${drawingTarget}.rels`)!.async("string");
    expect(dRels).toContain(media[0].replace("xl/", "../"));
    const wb = await readBack(file!);
    expect(wb.getWorksheet("RELATÓRIO")!.getCell("B8").value).toBeNull(); // instrução substituída pela figura
  });

  it("skips empty data and splits clear addresses only", () => {
    expect(buildRelatorioTargets(structuredClone(defaultState)).map(t => t.id)).toEqual(["senaiCidade", "senaiEstado", "ferrMFV", "ferrGD", "invest", "nomeUO"]);
    expect(splitEndereco("RUA DAS FLORES, 100, CENTRO, 95000000")).toEqual({ rua: "RUA DAS FLORES", numero: "100", bairro: "CENTRO" });
    expect(splitEndereco("Rodovia sem número")).toBeNull();
  });
});
