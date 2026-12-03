import { useState, useCallback, useSyncExternalStore } from "react";
import { emptyProposta, type PropostaData } from "@/lib/proposta-parser";

export type ModuleKey = "home" | "resumo" | "produtividade" | "payback" | "movimentacao" | "qualidade" | "disponibilidade" | "leadtime" | "area" | "gbo" | "planoAcao" | "a3" | "gantt" | "mfv" | "proposta" | "relatorio" | "manual";

export interface ProdutividadeData { 
  volumeT1: number; volumeT3: number; 
  horasT1: number; horasT3: number; 
  operadoresT1: number; operadoresT3: number; 
  unidade: string; 
  /** Laudo Operacional editado à mão (null/ausente = texto gerado). */
  laudoEditado?: string | null;
}
export interface PaybackData { 
  tipoSalario: "bruto" | "encargos"; 
  modoInsercaoSalario?: "total" | "unitario";
  salarioBaseInicial: number; 
  encargosInicial: number; 
  dedicacaoInicial: number; 
  salarioBaseFinal: number; 
  encargosFinal: number; 
  dedicacaoFinal: number; 
  valorConsultoria: number; 
  investimentoExtra: number; 
  /** Laudo de Payback editado à mão (null/ausente = texto gerado). */
  laudoEditado?: string | null;
}

export interface MovimentacaoData { 
  distanciaT1: number; distanciaT3: number; 
  tempoT1: number; tempoT3: number; 
  unidadeTempo: "segundos" | "minutos" | "horas"; 
  ferramentaUtilizada?: string; 
  acaoMelhoria?: string; 
  exibirNoLaudo?: "ambos" | "distancia" | "tempo";
}

export interface QualidadeData { quantidadeT1: number; quantidadeT3: number; perdasT1: number; perdasT3: number; }
export interface DisponibilidadeData { tempoTotalT1: number; tempoTotalT3: number; paradasPlanT1: number; paradasPlanT3: number; paradasNaoPlanT1: number; paradasNaoPlanT3: number; unidadeTempo: "segundos" | "minutos" | "horas"; }
export interface AreaData { areaT1: number; areaT3: number; valorAluguel: number; }

export interface PlanoAcaoItem { id: string; what: string; why: string; where: string; start: string; end: string; who: string; how: string; howMuch: string; percent: number; obs: string; status: string; origin?: "resumo" | "5w2h"; }
export interface PlanoAcaoMetadata {
  dataCriacao: string; respCriacao: string; objetivo: string; meta: string; dataRevisao: string; respRevisao: string; indicador: string;
  /** Cabeçalho do plano. Ausente = usar o da Proposta/Relatório (ver planoCabecalho). */
  empresa?: string; responsavelEmpresa?: string; consultor?: string;
}
export interface PlanoAcaoData { metadata: PlanoAcaoMetadata; acoes: PlanoAcaoItem[]; }

export interface ResumoData { 
  nomeEmpresa: string; cidade: string; ramo: string; especialista: string; 
  totalColaboradores: number; turnos: number; processos: string; 
  metodo: "empurrada" | "puxada" | ""; origem: string; oportunidades: string; 
  problemas: string; atuacao: string; motivacao: string; ferramentas: string; 
  indicadoresConclusao: string[]; 
  /** Textos editados à mão na tela do Resumo (null/ausente = texto gerado). */
  descricaoEditada?: string | null;
  conclusaoEditada?: string | null;
}
export interface GboOperation { id: string; name: string; time: number; }
export interface GboData { turnoTempo: number; turnoUnidade: "minutes" | "hours"; demanda: number; demandaUnidade: string; tempoUnidade: "minutes" | "seconds"; operacoes: GboOperation[]; tituloGrafico?: string; }

export interface LeadTimeData {
  leadTimeT1: number; leadTimeT3: number;
  unidadeTempo?: "segundos" | "minutos" | "horas" | "dias";
  tempoT1?: number; tempoT3?: number;
  melhorias?: string;
  reducaoObtida?: string;
}

export interface A3PlanoAcao { id: string; oque: string; quem: string; prazo: string; }
export interface A3Indicador { id: string; indicador: string; meta: string; status: string; }

export interface A3Data {
  titulo: string;
  data: string;
  aprovacoes: string;
  background: string;
  objetivos: string;
  estadoAtual: string;
  analise: string;
  estadoFuturo: string;
  planoAcao: A3PlanoAcao[];
  indicadores: A3Indicador[];
  observacoes: string;
}

/** Campos do Relatório de Atendimento que não existem em outras abas. */
export interface RelatorioData {
  /** Obsoletos: hoje ficam no Resumo (atuacao/motivacao); só lidos para migrar dados antigos. */
  linha: string | null;
  motivo: string | null;
  familia: string;
  /** [0] = Consultor(a) SENAI (obrigatório); [1..4] = se aplicável. */
  consultores: string[];
  /** UOs além da IST - Mecatrônica (se aplicável). */
  outrasUOs: string[];
  /** Datas no formato AAAA-MM-DD. */
  dataAceitacao: string;
  dataExecucao: string;
  dataEncerramento: string;
  /** Porte escolhido aqui quando a Proposta não informa (vazio = usar o da Proposta). */
  porte?: "micro" | "pequena" | "";
}

export const emptyRelatorio: RelatorioData = {
  linha: null, motivo: null, familia: "", consultores: ["", "", "", "", ""], outrasUOs: ["", ""],
  dataAceitacao: "", dataExecucao: "", dataEncerramento: "",
};

export interface AppState { 
  produtividade: ProdutividadeData; payback: PaybackData; movimentacao: MovimentacaoData; 
  qualidade: QualidadeData; disponibilidade: DisponibilidadeData; leadtime: LeadTimeData; 
  area: AreaData; resumo: ResumoData; gbo: GboData; planoAcao: PlanoAcaoData; a3: A3Data; proposta: PropostaData;
  relatorio: RelatorioData;
}

export const defaultState: AppState = {
  produtividade: { volumeT1: 0, volumeT3: 0, horasT1: 8, horasT3: 8, operadoresT1: 1, operadoresT3: 1, unidade: "peças" },
  payback: { tipoSalario: "bruto", modoInsercaoSalario: "total", salarioBaseInicial: 0, encargosInicial: 0, dedicacaoInicial: 100, salarioBaseFinal: 0, encargosFinal: 0, dedicacaoFinal: 100, valorConsultoria: 0, investimentoExtra: 0 },
  movimentacao: { distanciaT1: 0, distanciaT3: 0, tempoT1: 0, tempoT3: 0, unidadeTempo: "minutos", ferramentaUtilizada: "", acaoMelhoria: "", exibirNoLaudo: "ambos" },
  qualidade: { quantidadeT1: 0, quantidadeT3: 0, perdasT1: 0, perdasT3: 0 },
  disponibilidade: { tempoTotalT1: 480, tempoTotalT3: 480, paradasPlanT1: 0, paradasPlanT3: 0, paradasNaoPlanT1: 0, paradasNaoPlanT3: 0, unidadeTempo: "minutos" },
  leadtime: { leadTimeT1: 0, leadTimeT3: 0, unidadeTempo: "dias", melhorias: "", reducaoObtida: "" },
  area: { areaT1: 0, areaT3: 0, valorAluguel: 0 },
  resumo: { nomeEmpresa: "", cidade: "", ramo: "", especialista: "", totalColaboradores: 0, turnos: 1, processos: "", metodo: "", origem: "", oportunidades: "", problemas: "", atuacao: "", motivacao: "", ferramentas: "", indicadoresConclusao: ["produtividade", "payback"] }, 
  gbo: { turnoTempo: 0, turnoUnidade: "hours", demanda: 0, demandaUnidade: "peças", tempoUnidade: "seconds", operacoes: [], tituloGrafico: "Gráfico de Balanceamento de Operações (GBO)" },
  planoAcao: { metadata: { dataCriacao: "", respCriacao: "", objetivo: "", meta: "", dataRevisao: "", respRevisao: "", indicador: "" }, acoes: [] },
  a3: { titulo: "", data: "", aprovacoes: "", background: "", objetivos: "", estadoAtual: "", analise: "", estadoFuturo: "", planoAcao: [], indicadores: [], observacoes: "" },
  proposta: emptyProposta,
  relatorio: emptyRelatorio,
};

const mergeDeep = (target: any, source: any) => {
  const output = Object.assign({}, target);
  for (const key in source) {
    if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
      output[key] = { ...target[key], ...source[key] };
    } else {
      output[key] = source[key];
    }
  }
  return output;
};

/**
 * "Linha de produção" e "Motivo" do Relatório são os mesmos campos do Resumo
 * (Área de Atuação/Intervenção e Motivação da Escolha). Textos digitados antes no
 * Relatório (versão antiga, guardados à parte) passam para o Resumo.
 */
export function syncRelatorioResumo(s: AppState): AppState {
  const rel = s.relatorio;
  if (!rel || (rel.linha == null && rel.motivo == null)) return s;
  const resumo = { ...s.resumo };
  if (rel.linha != null && rel.linha.trim() && !resumo.atuacao?.trim()) resumo.atuacao = rel.linha;
  if (rel.motivo != null && rel.motivo.trim() && !resumo.motivacao?.trim()) resumo.motivacao = rel.motivo;
  return { ...s, resumo, relatorio: { ...rel, linha: null, motivo: null } };
}

const loadMerged = (data: any): AppState => syncRelatorioResumo(mergeDeep(defaultState, data));

const safeDiv = (num: number, den: number) => {
  const n = Number(num);
  const d = Number(den);
  return (d > 0 && !isNaN(n) && !isNaN(d)) ? n / d : 0;
};

// Um único estado para o app inteiro. Antes cada componente que chamava useAppStore() tinha a própria
// cópia e gravava a cópia inteira no navegador: o GBO, ao salvar, apagava o que fora digitado nas outras abas.
const STATE_KEY = "consultoria-lean-state";

function readSaved(): AppState {
  try {
    const saved = localStorage.getItem(STATE_KEY);
    return saved ? loadMerged(JSON.parse(saved)) : defaultState;
  } catch {
    return defaultState;
  }
}

let shared: AppState | null = null;
const listeners = new Set<() => void>();
const getShared = () => (shared ??= readSaved());
const notify = () => listeners.forEach(l => l());

function setShared(next: AppState | ((prev: AppState) => AppState), persist = true) {
  shared = typeof next === "function" ? next(getShared()) : next;
  if (persist) {
    try { localStorage.setItem(STATE_KEY, JSON.stringify(shared)); } catch { /* armazenamento cheio ou bloqueado */ }
  }
  notify();
}

/** Recarrega do navegador o que outra parte (ou outra aba) gravou, sem regravar. */
const reloadShared = () => setShared(readSaved(), false);

if (typeof window !== "undefined") {
  window.addEventListener("app-data-sync", reloadShared);
  // Outra aba do navegador gravou: esta passa a mostrar o mesmo e não sobrescreve com dados antigos.
  window.addEventListener("storage", e => { if (e.key === STATE_KEY && e.newValue) reloadShared(); });
}

/** Só para testes: volta a ler do navegador na próxima chamada. */
export const resetSharedStateForTests = () => { shared = null; };

export function useAppStore() {
  const state = useSyncExternalStore(
    useCallback((cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb); }; }, []),
    getShared,
  );

  const [activeModule, setActiveModuleState] = useState<ModuleKey>(() => {
    try { return (localStorage.getItem("consultoria-lean-module") as ModuleKey) || "home"; } catch { return "home"; }
  });
  const setActiveModule = useCallback((m: ModuleKey) => {
    setActiveModuleState(m);
    try { localStorage.setItem("consultoria-lean-module", m); } catch { /* ignora */ }
  }, []);

  const updateModule = useCallback(<K extends keyof AppState>(key: K, data: Partial<AppState[K]>) => {
    setShared(prev => ({ ...prev, [key]: { ...prev[key], ...data } as any }));
  }, []);

  const loadState = useCallback((data: AppState) => { setShared(loadMerged(data)); }, []);
  const clearData = useCallback(() => {
    localStorage.removeItem(STATE_KEY);
    window.location.reload();
  }, []);

  return { state, activeModule, setActiveModule, updateModule, loadState, clearData };
}

export function calcProdutividade(d: ProdutividadeData) { 
  const pphT1 = safeDiv(d.volumeT1, (d.horasT1 * d.operadoresT1)); 
  const pphT3 = safeDiv(d.volumeT3, (d.horasT3 * d.operadoresT3)); 
  const ganho = pphT1 > 0 ? ((pphT3 - pphT1) / pphT1) * 100 : 0; 
  return { pphT1, pphT3, ganho }; 
}

export function calcPayback(d: PaybackData, prod: ProdutividadeData, res?: ResumoData) { 
  const prodMensalI = prod.volumeT1 * 21; 
  const prodMensalF = prod.volumeT3 * 21; 
  const encI = d.tipoSalario === "bruto" ? 1 : (d.encargosInicial ?? 0); 
  const encF = d.tipoSalario === "bruto" ? 1 : (d.encargosFinal ?? 0); 
  const dedI = (d.dedicacaoInicial || 100) / 100; 
  const dedF = (d.dedicacaoFinal || 100) / 100; 

  const baseI = d.modoInsercaoSalario === "unitario" ? d.salarioBaseInicial * (prod.operadoresT1 || 1) : d.salarioBaseInicial;
  const baseF = d.modoInsercaoSalario === "unitario" ? d.salarioBaseFinal * (prod.operadoresT3 || 1) : d.salarioBaseFinal;

  const salI = baseI * encI * dedI; 
  const salF = baseF * encF * dedF; 
  
  const rawCustoI = safeDiv(salI, prodMensalI); 
  const rawCustoF = safeDiv(salF, prodMensalF); 
  const custoI = Math.round(rawCustoI * 100) / 100; 
  const custoF = Math.round(rawCustoF * 100) / 100; 
  const reducaoMOD = Math.round((custoI - custoF) * 100) / 100; 
  const reducaoMensal = Math.max(0, reducaoMOD * prodMensalF); 
  const investTotal = d.valorConsultoria + d.investimentoExtra; 
  const paybackMeses = safeDiv(investTotal, reducaoMensal); 
  
  return { prodMensalI, prodMensalF, salI, salF, custoI, custoF, reducaoMensal, investTotal, paybackMeses }; 
}

export function calcMovimentacao(d: MovimentacaoData) { const reducaoDist = d.distanciaT1 > 0 ? ((d.distanciaT1 - d.distanciaT3) / d.distanciaT1) * 100 : 0; const reducaoTempo = d.tempoT1 > 0 ? ((d.tempoT1 - d.tempoT3) / d.tempoT1) * 100 : 0; return { reducaoDist, reducaoTempo }; }
export function calcQualidade(d: QualidadeData) { const boasT1 = Math.max(0, d.quantidadeT1 - d.perdasT1); const boasT3 = Math.max(0, d.quantidadeT3 - d.perdasT3); const indiceT1 = safeDiv(boasT1, d.quantidadeT1) * 100; const indiceT3 = safeDiv(boasT3, d.quantidadeT3) * 100; const aumento = indiceT1 > 0 ? ((indiceT3 - indiceT1) / indiceT1) * 100 : 0; return { boasT1, boasT3, indiceT1, indiceT3, aumento }; }
export function calcDisponibilidade(d: DisponibilidadeData) { const dispT1 = d.tempoTotalT1 - d.paradasPlanT1; const realT1 = dispT1 - d.paradasNaoPlanT1; const indT1 = safeDiv(realT1, dispT1) * 100; const dispT3 = d.tempoTotalT3 - d.paradasPlanT3; const realT3 = dispT3 - d.paradasNaoPlanT3; const indT3 = safeDiv(realT3, dispT3) * 100; const aumento = indT1 > 0 ? ((indT3 - indT1) / indT1) * 100 : 0; return { dispT1, realT1, indT1, dispT3, realT3, indT3, aumento }; }
export function calcLeadTime(d: LeadTimeData) { const tI = d.leadTimeT1 || d.tempoT1 || 0; const tF = d.leadTimeT3 || d.tempoT3 || 0; const reducao = tI > 0 ? ((tI - tF) / tI) * 100 : 0; return { reducao }; }
export function calcArea(d: AreaData) { const reducaoPercent = d.areaT1 > 0 ? ((d.areaT1 - d.areaT3) / d.areaT1) * 100 : 0; const economiaM2 = d.areaT1 - d.areaT3; const economiaMensal = economiaM2 * d.valorAluguel; return { reducaoPercent, economiaM2, economiaMensal }; }
