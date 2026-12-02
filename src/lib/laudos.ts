// Laudos das abas Produtividade e Payback.
// Usados na tela de cada aba e no Relatório de Atendimento (3.11 e 3.12), para mostrarem o mesmo texto.
import {
  calcPayback, calcProdutividade, calcQualidade,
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

/** Laudo de Qualidade (aba Qualidade), com o produto escolhido na aba Produtividade. */
export function buildLaudoQualidade(data: QualidadeData, unidade?: string): string {
  const r = calcQualidade(data);
  const p = produto(unidade);
  const nc = (n: number) => `${n} ${n === 1 ? p.singular : p.plural} não ${n === 1 ? "conforme" : "conformes"}`;
  return `No estágio inicial, de uma produção total de ${data.quantidadeT1} ${p.plural}, identificou-se ${nc(data.perdasT1)}, resultando em um índice de conformidade de ${r.indiceT1.toFixed(1)}%. Após as melhorias, de uma produção total de ${data.quantidadeT3} ${p.plural}, identificou-se ${nc(data.perdasT3)}, elevando o índice para ${r.indiceT3.toFixed(1)}%, representando um aumento de ${r.aumento.toFixed(1)}% na conformidade.`;
}
