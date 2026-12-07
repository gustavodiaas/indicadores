// Laudos das abas Produtividade e Payback.
// Usados na tela de cada aba e no Relatório de Atendimento (3.11 e 3.12), para mostrarem o mesmo texto.
import {
  calcArea, calcDisponibilidade, calcMovimentacao, calcPayback, calcProdutividade, calcQualidade,
  type AreaData, type DisponibilidadeData, type LeadTimeData, type MovimentacaoData,
  type PaybackData, type QualidadeData, type ProdutividadeData, type ResumoData,
} from "@/store/useAppStore";

/** Produtos mais usados no menu da aba Produtividade; "Outros" permite digitar qualquer outro. */
export const UNIDADES_PRODUTO = ["peças", "projetos", "pães", "litros", "metros", "quilos", "unidades", "caixas", "pares", "conjuntos"];

/** Produto escolhido na aba Produtividade, no plural e no singular ("pães" → "pão"). */
export function produto(unidade?: string) {
  const plural = unidade?.trim() || "peças";
  const singular = /ães$/i.test(plural) ? plural.replace(/ães$/i, "ão")
    : /[rz]es$/i.test(plural) ? plural.slice(0, -2)
    : /[aeiou]s$/i.test(plural) ? plural.slice(0, -1)
    : plural;
  const titulo = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  return { plural, singular, Plural: titulo(plural), Singular: titulo(singular) };
}

export interface LaudoParte { text: string; bold?: boolean }

const operadores = (n: number) => `${n || 0} ${n === 1 ? "operador" : "operadores"}`;
const horas = (n: number) => `${n || 0} ${n === 1 ? "hora" : "horas"}`;

/** Laudo Operacional (aba Produtividade) em partes; as partes em negrito são os números (usado no Word). */
export function laudoProdutividadePartes(data: ProdutividadeData): LaudoParte[] {
  const r = calcProdutividade(data);
  const u = produto(data.unidade).plural;
  const fmt = (v: number) => v.toFixed(6).replace(".", ",");
  const mesmas = (data.operadoresT1 || 0) === (data.operadoresT3 || 0) && (data.horasT1 || 0) === (data.horasT3 || 0);
  return [
    { text: "No estágio inicial, a célula produzia " },
    { text: `${data.volumeT1 || 0} ${u}`, bold: true },
    { text: " em um turno de " }, { text: horas(data.horasT1), bold: true },
    { text: " com " }, { text: operadores(data.operadoresT1), bold: true },
    { text: ", o que resultava em uma produtividade de " }, { text: `${fmt(r.pphT1)} ${u}/hora/operador`, bold: true },
    { text: ". Após a implementação das melhorias, a produção passou para " },
    { text: `${data.volumeT3 || 0} ${u}`, bold: true },
    ...(mesmas
      ? [{ text: ` nas mesmas condições (${operadores(data.operadoresT3)} e ${horas(data.horasT3)})` }]
      : [{ text: " com " }, { text: operadores(data.operadoresT3), bold: true }, { text: " em " }, { text: horas(data.horasT3), bold: true }]),
    { text: ", elevando a produtividade para " }, { text: `${fmt(r.pphT3)} ${u}/hora/operador`, bold: true },
    { text: ". Esse resultado representa um ganho de " }, { text: `${fmt(r.ganho)}%`, bold: true },
    { text: " na produtividade operacional da célula." },
  ];
}

/** Laudo Operacional (aba Produtividade). */
export function buildLaudoProdutividade(data: ProdutividadeData): string {
  return laudoProdutividadePartes(data).map(p => p.text).join("");
}

/** Laudo de Payback (aba Payback). */
export function buildLaudoPayback(data: PaybackData, prodData: ProdutividadeData, resumoData?: ResumoData): string {
  const r = calcPayback(data, prodData, resumoData);
  const formatBRL = (v: number) => `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const op1 = prodData.operadoresT1 || 0;
  const op3 = prodData.operadoresT3 || 0;
  const { plural: u, singular: u1 } = produto(prodData.unidade);
  const colabTxt1 = op1 === 1 ? "colaborador" : "colaboradores";
  const colabTxt3 = op3 === 1 ? "colaborador" : "colaboradores";
  return `No estágio inicial, havia ${op1} ${colabTxt1}, com custo total por mês de ${formatBRL(r.salI)}, ${data.dedicacaoInicial || 100}% utilizados na operação. Produziam-se ${r.prodMensalI.toLocaleString("pt-BR")} ${u}/mês, a custo de mão de obra de ${formatBRL(r.custoI)}. Após intervenção, permaneceram ${op3} ${colabTxt3}, com custo total por mês de ${formatBRL(r.salF)}, ${data.dedicacaoFinal || 100}% utilizado no processo. Passaram a produzir ${r.prodMensalF.toLocaleString("pt-BR")} ${u}/mês, a custo de mão de obra de ${formatBRL(r.custoF)}. Reduziu-se então ${formatBRL(Math.max(0, r.custoI - r.custoF))} no custo de mão de obra por ${u1}, que gerou o retorno mensal de ${formatBRL(r.reducaoMensal)}. Portanto, um payback de ${r.paybackMeses > 0 ? r.paybackMeses.toFixed(2) : "0,00"} ${r.paybackMeses === 1 ? "mês" : "meses"}.`;
}

const unidadeTempo = (val: number, unit: string) => {
  if (unit === "segundos") return val === 1 ? "segundo" : "segundos";
  if (unit === "minutos") return val === 1 ? "minuto" : "minutos";
  if (unit === "horas") return val === 1 ? "hora" : "horas";
  if (unit === "dias") return val === 1 ? "dia" : "dias";
  return unit;
};

/** Laudo de Disponibilidade (aba Disponibilidade). */
export function buildLaudoDisponibilidade(data: DisponibilidadeData): string {
  const r = calcDisponibilidade(data);
  const u = data.unidadeTempo || "minutos";
  return `A análise de disponibilidade demonstrou que, no estágio inicial, o tempo real de operação era de ${r.realT1} ${unidadeTempo(r.realT1, u)} frente a um tempo disponível de ${r.dispT1} ${unidadeTempo(r.dispT1, u)}. Com a redução das paradas não planejadas, o tempo real subiu para ${r.realT3} ${unidadeTempo(r.realT3, u)}, representando um aumento de ${r.aumento.toFixed(6).replace(".", ",")}% na utilização efetiva do recurso.`;
}

/**
 * Laudo de Movimentação (aba Movimentação). Na aba, distância e tempo seguem a escolha
 * "exibir no laudo"; no relatório entram as medições que têm valor.
 */
export function buildLaudoMovimentacao(data: MovimentacaoData, mostrar?: { distancia: boolean; tempo: boolean }): string {
  const r = calcMovimentacao(data);
  const exibir = data.exibirNoLaudo || "ambos";
  const { distancia, tempo } = mostrar ?? { distancia: exibir === "ambos" || exibir === "distancia", tempo: exibir === "ambos" || exibir === "tempo" };
  const rawFerramenta = (data.ferramentaUtilizada || "").trim();
  const descricaoTxt = (data.acaoMelhoria || "").trim() || "com as melhorias realizadas";
  const isPlural = /,| e |\//i.test(rawFerramenta);
  const ferramentaComPreposicao = rawFerramenta ? (isPlural ? `das ferramentas ${rawFerramenta}` : `da ferramenta ${rawFerramenta}`) : "da ferramenta aplicada";
  const formatDec = (val: number) => val.toString().replace(".", ",");
  const dI = data.distanciaT1 || 0, dF = data.distanciaT3 || 0, tI = data.tempoT1 || 0, tF = data.tempoT3 || 0;
  const uBase = data.unidadeTempo || "minutos";
  let laudo = `Por intermédio ${ferramentaComPreposicao} foi possível realizar ${descricaoTxt}.`;
  if (distancia) laudo += `\n\nDistância: A medição inicial era de ${formatDec(dI)}m, reduzida para ${formatDec(dF)}m, representando redução de ${r.reducaoDist.toFixed(6).replace(".", ",")}% em distância.`;
  if (tempo) laudo += `\n\nTempo: O tempo inicial era de ${formatDec(tI)} ${unidadeTempo(tI, uBase)}, reduzido para ${formatDec(tF)} ${unidadeTempo(tF, uBase)}, representando redução de ${r.reducaoTempo.toFixed(6).replace(".", ",")}% em tempo.`;
  return laudo;
}

/** Redução do lead time como aparece na aba (nunca negativa). */
export function reducaoLeadTime(data: LeadTimeData) {
  const tI = data.leadTimeT1 || data.tempoT1 || 0;
  const tF = data.leadTimeT3 || data.tempoT3 || 0;
  const reducaoAbsoluta = Math.max(0, tI - tF);
  return { tI, tF, reducaoAbsoluta, reducaoPercentual: tI > 0 ? (reducaoAbsoluta / tI) * 100 : 0 };
}

/** Laudo de Lead Time (aba Lead Time). */
export function buildLaudoLeadTime(data: LeadTimeData): string {
  const { tI, tF, reducaoPercentual } = reducaoLeadTime(data);
  const uBase = data.unidadeTempo || "dias";
  const melhoriasTxt = (data.melhorias || "").trim() || "das melhorias implementadas";
  const reducaoTxt = (data.reducaoObtida || "").trim() || "com a eliminação de desperdícios no fluxo";
  return `O tempo de atravessamento (lead time) inicial era de ${tI} ${unidadeTempo(tI, uBase)}. Com a implementação ${melhoriasTxt}, o lead time foi reduzido para ${tF} ${unidadeTempo(tF, uBase)}, representando uma redução de ${reducaoPercentual.toFixed(6).replace(".", ",")}% no tempo total de entrega do produto. Essa evolução foi obtida ${reducaoTxt}.`;
}

/** Laudo de Área (aba Área). */
export function buildLaudoArea(data: AreaData): string {
  const r = calcArea(data);
  return `A área ocupada inicial era de ${data.areaT1 || 0}m². Com o novo layout/otimização, reduziu-se para ${data.areaT3 || 0}m², liberando ${r.economiaM2.toFixed(1).replace(".", ",")}m² de área útil (${r.reducaoPercent.toFixed(1).replace(".", ",")}%), gerando uma economia imobiliária mensal de R$ ${r.economiaMensal.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}.`;
}

/** Laudo de Qualidade (aba Qualidade), com o produto escolhido na aba Produtividade. */
export function buildLaudoQualidade(data: QualidadeData, unidade?: string): string {
  const r = calcQualidade(data);
  const p = produto(unidade);
  const nc = (n: number) => `${n} ${n === 1 ? p.singular : p.plural} não ${n === 1 ? "conforme" : "conformes"}`;
  return `No estágio inicial, de uma produção total de ${data.quantidadeT1} ${p.plural}, identificou-se ${nc(data.perdasT1)}, resultando em um índice de conformidade de ${r.indiceT1.toFixed(1)}%. Após as melhorias, de uma produção total de ${data.quantidadeT3} ${p.plural}, identificou-se ${nc(data.perdasT3)}, elevando o índice para ${r.indiceT3.toFixed(1)}%, representando um aumento de ${r.aumento.toFixed(1)}% na conformidade.`;
}
