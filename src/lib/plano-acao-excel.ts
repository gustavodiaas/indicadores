// Preenche a planilha modelo do Plano de Ação (5W2H) com os dados do app.
// Usado no "Exportar Excel" e no "Baixar modelo" da aba Plano de Ação.
import type ExcelJS from "exceljs";

export interface CabecalhoPlano { empresa: string; responsavelEmpresa: string; consultor: string }

export interface MetadataPlano {
  dataCriacao?: string; respCriacao?: string; objetivo?: string; meta?: string;
  dataRevisao?: string; respRevisao?: string; indicador?: string;
}

export interface AcaoPlano {
  what: string; how?: string; who?: string; start?: string; end?: string; where?: string; why?: string;
  howMuch?: string | number; percent?: number; obs?: string; status?: string;
}

const ROTULO_RESPONSAVEL = "Responsável da empresa:";
const ROTULO_CONSULTOR = "Consultor:";
const ROTULO_SENAI = "SENAI:";
const ROTULO_EMPRESA = "Empresa:";

/** Texto de uma célula (datas viram "AAAA-MM-DD", como o app guarda). */
export function textoCelula(cell: ExcelJS.Cell): string {
  const val = cell.value as any;
  if (val === null || val === undefined) return "";
  if (val instanceof Date) {
    // O Excel guarda só o dia; o ExcelJS entrega à meia-noite UTC (no Brasil seria o dia anterior).
    return `${val.getUTCFullYear()}-${String(val.getUTCMonth() + 1).padStart(2, "0")}-${String(val.getUTCDate()).padStart(2, "0")}`;
  }
  if (typeof val === "object" && "result" in val) return val.result?.toString() || "";
  if (typeof val === "object" && "richText" in val) return val.richText.map((p: any) => p.text).join("");
  return val.toString();
}

/** Empresa, responsável da empresa e consultor de uma planilha baixada do app (modelo novo ou antigo). */
export function lerCabecalho(ws: ExcelJS.Worksheet): CabecalhoPlano | null {
  const empresa = textoCelula(ws.getCell("A1")).replace(/^\s*Empresa:\s*/i, "").trim();
  const depois = (texto: string, rotulo: string) => texto.slice(texto.indexOf(rotulo) + rotulo.length).trim();
  const b2 = textoCelula(ws.getCell("B2"));
  if (b2.startsWith(ROTULO_RESPONSAVEL)) {
    const f2 = textoCelula(ws.getCell("F2"));
    return { empresa, responsavelEmpresa: depois(b2, ROTULO_RESPONSAVEL), consultor: f2.startsWith(ROTULO_CONSULTOR) ? depois(f2, ROTULO_CONSULTOR) : "" };
  }
  // Modelo antigo: rótulos em A2 e C2, valores em B2 e D2.
  if (/respons[aá]vel da empresa/i.test(textoCelula(ws.getCell("A2")))) {
    return { empresa, responsavelEmpresa: b2.trim(), consultor: textoCelula(ws.getCell("D2")).trim() };
  }
  return null;
}

/** Primeira linha de ações e última linha formatada no modelo. */
export const PRIMEIRA_LINHA = 8;
const ULTIMA_LINHA_MODELO = 69;
const ALTURA_MINIMA = 57.6;
const ALTURA_LINHA_TEXTO = 13.5; // Roboto 10: altura de cada linha de texto, em pontos

/** "2026-11-25" → data do Excel (sem fuso, para não virar o dia anterior). */
export function dataPlanilha(valor?: string): Date | string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((valor ?? "").trim());
  return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : (valor ?? "");
}

/** Quantas linhas um texto ocupa numa coluna com quebra de linha (estimativa pela largura). */
export function linhasDoTexto(texto: string, largura: number): number {
  const porLinha = Math.max(1, Math.floor((largura || 10) * 1.1));
  return String(texto ?? "").split(/\r?\n/).reduce((n, parte) => n + Math.max(1, Math.ceil(parte.length / porLinha)), 0);
}

const largura = (ws: ExcelJS.Worksheet, col: string) => ws.getColumn(col).width ?? 10;

function copiarEstilo(ws: ExcelJS.Worksheet, de: number, para: number) {
  const origem = ws.getRow(de);
  const destino = ws.getRow(para);
  origem.eachCell({ includeEmpty: true }, (cell, col) => { destino.getCell(col).style = structuredClone(cell.style); });
  destino.height = origem.height;
}

/** Linhas 1 a 4: empresa, responsável da empresa, consultor, datas, objetivo, meta e indicador. */
export function preencherCabecalho(ws: ExcelJS.Worksheet, cab: CabecalhoPlano, m: MetadataPlano) {
  // Faixa azul (linhas 1 e 2): o logo fica na coluna A das duas linhas, então os textos vão em branco
  // ao lado dele, sem mudar o fundo (antes a linha 2 ficava branca e cortava o logo).
  const branco = { name: "Roboto", size: 10, color: { argb: "FFFFFFFF" } };
  ws.getCell("A1").value = cab.empresa ? `Empresa: ${cab.empresa}` : "";
  ws.getCell("A1").font = { ...branco, bold: true, size: 14 };
  const naFaixa = (faixa: string, texto: string) => {
    try { ws.mergeCells(faixa); } catch { /* já mesclada */ }
    const cell = ws.getCell(faixa.split(":")[0]);
    cell.value = texto;
    cell.font = branco;
    cell.alignment = { horizontal: "left", vertical: "middle" };
  };
  naFaixa("B2:E2", `${ROTULO_RESPONSAVEL} ${cab.responsavelEmpresa}`.trim());
  naFaixa("F2:H2", `${ROTULO_CONSULTOR} ${cab.consultor}`.trim());
  if (!ws.getRow(2).height || ws.getRow(2).height < 18) ws.getRow(2).height = 18;
  for (const c of ["A3", "C3", "F3", "H3", "A4", "C4", "F4", "B3", "B4"]) {
    ws.getCell(c).alignment = { ...(ws.getCell(c).alignment ?? {}), vertical: "middle" };
  }

  const datas = (c: string, v?: string) => {
    if (!v) return;
    const cell = ws.getCell(c);
    cell.value = dataPlanilha(v);
    if (cell.value instanceof Date) cell.numFmt = "dd/mm/yyyy";
  };
  datas("B3", m.dataCriacao);
  datas("B4", m.dataRevisao);
  // Responsáveis pelo plano: SENAI (consultor) na linha 3 e empresa na linha 4.
  ws.getCell("C3").value = ROTULO_SENAI;
  ws.getCell("C4").value = ROTULO_EMPRESA;
  if (m.respCriacao) { ws.getCell("D3").numFmt = "@"; ws.getCell("D3").value = m.respCriacao; }
  if (m.respRevisao) { ws.getCell("D4").numFmt = "@"; ws.getCell("D4").value = m.respRevisao; }
  ws.getCell("D5").value = null; // sem o "Quando" acima de Início e Fim
  if (m.objetivo) ws.getCell("G3").value = m.objetivo;
  if (m.meta) { ws.getCell("I3").numFmt = "@"; ws.getCell("I3").value = m.meta; }
  if (m.indicador) ws.getCell("G4").value = m.indicador;

  // Objetivo e meta longos quebram a linha em vez de ficarem cortados.
  for (const c of ["G3", "I3", "G4", "D3", "D4"]) {
    ws.getCell(c).alignment = { ...(ws.getCell(c).alignment ?? {}), wrapText: true, vertical: "middle" };
  }
  const larguraMeta = ["I", "J", "K", "L"].filter(c => !ws.getColumn(c).hidden).reduce((s, c) => s + largura(ws, c), 0);
  const linhas3 = Math.max(
    linhasDoTexto(m.objetivo ?? "", largura(ws, "G")),
    linhasDoTexto(m.meta ?? "", larguraMeta),
    linhasDoTexto(m.respCriacao ?? "", largura(ws, "D") + largura(ws, "E")),
  );
  const linhas4 = Math.max(linhasDoTexto(m.indicador ?? "", largura(ws, "G")), linhasDoTexto(m.respRevisao ?? "", largura(ws, "D") + largura(ws, "E")));
  if (linhas3 > 1) ws.getRow(3).height = linhas3 * ALTURA_LINHA_TEXTO + 4;
  if (linhas4 > 1) ws.getRow(4).height = linhas4 * ALTURA_LINHA_TEXTO + 4;
}

/** Ações a partir da linha 8; a altura de cada linha acompanha o texto mais longo. */
export function preencherAcoes(ws: ExcelJS.Worksheet, acoes: AcaoPlano[]) {
  const comQuebra = ["A", "B", "C", "F", "G", "K"] as const;
  acoes.forEach((a, i) => {
    const r = PRIMEIRA_LINHA + i;
    if (r > ULTIMA_LINHA_MODELO) copiarEstilo(ws, PRIMEIRA_LINHA, r);
    const set = (col: string, v: ExcelJS.CellValue) => { ws.getCell(`${col}${r}`).value = v; };
    set("A", a.what);
    set("B", a.how || "");
    set("C", a.who || "");
    for (const [col, v] of [["D", a.start], ["E", a.end]] as const) {
      const d = dataPlanilha(v);
      set(col, d);
      if (d instanceof Date) ws.getCell(`${col}${r}`).numFmt = "dd/mm/yyyy";
    }
    set("F", a.where || "");
    set("G", a.why || "");
    const quanto = Number(String(a.howMuch ?? "").replace(",", "."));
    set("H", Number.isFinite(quanto) ? quanto : 0);
    set("I", a.percent ? Number(a.percent) / 100 : 0);
    set("K", a.obs || "");
    set("L", a.status || "NÃO INICIADO");

    for (const col of comQuebra) {
      const cell = ws.getCell(`${col}${r}`);
      cell.alignment = { ...(cell.alignment ?? {}), wrapText: true, vertical: "middle" };
    }
    const linhas = Math.max(...comQuebra.map(col => linhasDoTexto(String(ws.getCell(`${col}${r}`).value ?? ""), largura(ws, col))));
    ws.getRow(r).height = Math.max(ALTURA_MINIMA, linhas * ALTURA_LINHA_TEXTO + 6);
  });
  if (!acoes.length) return; // modelo em branco: mantém as linhas vazias para preencher

  // A tabela termina na última ação: as linhas vazias que sobram do modelo saem.
  const ultima = PRIMEIRA_LINHA + acoes.length - 1;
  for (let r = ultima + 1; r <= ULTIMA_LINHA_MODELO; r++) {
    const row = ws.getRow(r);
    row.eachCell({ includeEmpty: true }, (cell) => {
      cell.value = null;
      cell.style = {};
      cell.dataValidation = undefined as any;
    });
    row.height = undefined as any;
  }
  // Fecha a tabela com a borda de baixo na última ação.
  ws.getRow(ultima).eachCell({ includeEmpty: true }, (cell, col) => {
    if (col > 12) return;
    const lado = cell.border?.left ?? cell.border?.right ?? { style: "thin", color: { theme: 4 } };
    cell.border = { ...(cell.border ?? {}), bottom: lado };
  });
  const cfs = (ws as any).conditionalFormattings as { ref: string }[] | undefined;
  cfs?.forEach(cf => {
    cf.ref = cf.ref.split(" ").map(parte => {
      const [ini, fim] = parte.split(":");
      const linIni = Number(ini.replace(/\D/g, ""));
      if (linIni > ultima) return "";
      return fim ? `${ini}:${fim.replace(/\d+$/, String(Math.min(Number(fim.replace(/\D/g, "")), ultima)))}` : ini;
    }).filter(Boolean).join(" ");
  });
  ws.autoFilter = `A6:L${ultima}`;
}
