// Laudos das abas Produtividade e Payback.
// Usados na tela de cada aba e no Relatório de Atendimento (3.11 e 3.12), para mostrarem o mesmo texto.
import {
  calcPayback, calcProdutividade,
  type PaybackData, type ProdutividadeData, type ResumoData,
} from "@/store/useAppStore";

/** Produtos mais usados no menu da aba Produtividade; "Outros" permite digitar qualquer outro. */
export const UNIDADES_PRODUTO = ["peças", "projetos", "pães", "litros", "metros", "quilos", "unidades", "caixas", "pares", "conjuntos"];

export interface LaudoParte { text: string; bold?: boolean }

const operadores = (n: number) => `${n || 0} ${n === 1 ? "operador" : "operadores"}`;
const horas = (n: number) => `${n || 0} ${n === 1 ? "hora" : "horas"}`;

/** Laudo Operacional (aba Produtividade) em partes; as partes em negrito são os números (usado no Word). */
export function laudoProdutividadePartes(data: ProdutividadeData): LaudoParte[] {
  const r = calcProdutividade(data);
  const u = data.unidade?.trim() || "peças";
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
  const u = prodData.unidade || "peças";
  const colabTxt1 = op1 === 1 ? "colaborador" : "colaboradores";
  const colabTxt3 = op3 === 1 ? "colaborador" : "colaboradores";
  return `No estágio inicial, havia ${op1} ${colabTxt1}, com custo total por mês de ${formatBRL(r.salI)}, ${data.dedicacaoInicial || 100}% utilizados na operação. Produziam-se ${r.prodMensalI.toLocaleString("pt-BR")} ${u}/mês, a custo de mão de obra de ${formatBRL(r.custoI)}. Após intervenção, permaneceram ${op3} ${colabTxt3}, com custo total por mês de ${formatBRL(r.salF)}, ${data.dedicacaoFinal || 100}% utilizado no processo. Passaram a produzir ${r.prodMensalF.toLocaleString("pt-BR")} ${u}/mês, a custo de mão de obra de ${formatBRL(r.custoF)}. Reduziu-se então ${formatBRL(Math.max(0, r.custoI - r.custoF))} no custo de mão de obra por ${u}, que gerou o retorno mensal de ${formatBRL(r.reducaoMensal)}. Portanto, um payback de ${r.paybackMeses > 0 ? r.paybackMeses.toFixed(2) : "0,00"} ${r.paybackMeses === 1 ? "mês" : "meses"}.`;
}
