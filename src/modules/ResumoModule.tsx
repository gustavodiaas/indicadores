"use client"

import { useState, useMemo } from "react";
import { type ResumoData, type AppState, type PlanoAcaoItem } from "@/store/useAppStore";
import { Trash2, Pencil, Copy, ClipboardList, ArrowUpRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { EditableLaudoCard } from "@/components/EditableLaudoCard";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { buildConclusao, buildDescricao, lockedIndicadores, selectedIndicadoresOf } from "@/lib/resumo-textos";

interface Props {
  data: ResumoData;
  state: AppState;
  onChange: (d: Partial<ResumoData>) => void;
  onUpdatePlanoAcao: (acoes: PlanoAcaoItem[]) => void;
  onOpenPlanoAcao?: () => void;
  onClearData: () => void;
}

// Campo de digitação customizado e integrado ao tema escuro do GBO
function LocalInputField({ label, value, onChange, type = "text" }: { label: string; value: any; onChange: (v: string) => void; type?: string }) {
  const displayValue = (value === 0 || value === null || value === undefined) ? "" : value;

  return (
    <div className="space-y-1.5 w-full">
      <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 pl-1">
        {label}
      </label>
      <input
        type={type}
        value={displayValue}
        onChange={(e) => onChange(e.target.value)}
        className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#2C2C2E] text-slate-800 dark:text-white text-sm outline-none focus:ring-2 focus:ring-[#1D4ED8] transition-all"
      />
    </div>
  );
}

export function ResumoModule({ data, state, onChange, onUpdatePlanoAcao, onOpenPlanoAcao, onClearData }: Props) {
  const [newAcao, setNewAcao] = useState("");
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [editingConc, setEditingConc] = useState(false);
  const concOverride = data.conclusaoEditada ?? null;
  const setConcOverride = (v: string | null) => onChange({ conclusaoEditada: v });
  const [concDraft, setConcDraft] = useState("");

  const selectedIndicadores = selectedIndicadoresOf(data);

  const handleAddAcao = () => {
    if (!newAcao.trim()) return;
    // Mesma lista do 5W2H: a ação entra completa lá, pronta para preencher o resto.
    const novaAcao: PlanoAcaoItem = {
      id: Date.now().toString(), what: newAcao.trim(),
      why: "", where: "", start: "", end: "", who: "", how: "", howMuch: "", percent: 0, obs: "", status: "NÃO INICIADO",
      origin: "resumo",
    };
    onUpdatePlanoAcao([...state.planoAcao.acoes, novaAcao]);
    setNewAcao("");
  };

  const handleRemoveAcao = (id: string) => {
    if (!window.confirm("Excluir esta ação? Ela também sai do 5W2H.")) return;
    onUpdatePlanoAcao(state.planoAcao.acoes.filter(a => a.id !== id));
  };

  const descTextos = useMemo(() => buildDescricao(data), [data]);
  const descTexto = descTextos.tela;
  const descTextoWord = descTextos.word;

  const laudosSistemas = useMemo(() => buildConclusao(state), [state]);

  const toggleIndicador = (id: string) => {
    if (lockedIndicadores.includes(id)) return;
    if (selectedIndicadores.includes(id)) {
      onChange({ indicadoresConclusao: selectedIndicadores.filter(i => i !== id) });
    } else {
      onChange({ indicadoresConclusao: [...selectedIndicadores, id] });
    }
  };

  const indicadoresList = [
    { id: "produtividade", label: "Produtividade" },
    { id: "payback", label: "Payback" },
    { id: "movimentacao", label: "Movimentação" },
    { id: "qualidade", label: "Qualidade" },
    { id: "disponibilidade", label: "Disponibilidade" },
    { id: "leadtime", label: "Lead Time" },
    { id: "area", label: "Área de Trabalho" },
  ];

  const acoesVisiveis = state.planoAcao.acoes.filter(a => a.what?.trim());

  return (
    <>
      <div className="analysis-layout">
        {/* COLUNA ESQUERDA: ENTRADA DE DADOS */}
        <div className="subtle-panel analysis-inputs flex flex-col gap-6">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-white/10">
            <h3 className="font-semibold text-[#0A1828] dark:text-slate-100 text-lg tracking-tight flex items-center gap-2.5"><span className="w-2.5 h-2.5 rounded-full bg-[#1E3A8A] dark:bg-[#93C5FD] shadow-[0_0_0_5px_rgba(30,58,138,0.10)]" />Entrada de dados</h3>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowConfirmModal(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-950/50 rounded-lg font-bold text-[10px] uppercase tracking-wider transition-colors border border-rose-100 dark:border-rose-900/40"
              >
                <Trash2 className="w-3.5 h-3.5" /> Limpar Dados
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <LocalInputField label="Empresa" value={data.nomeEmpresa} onChange={v => onChange({ nomeEmpresa: v })} />
            <LocalInputField label="Cidade" value={data.cidade} onChange={v => onChange({ cidade: v })} />
            <LocalInputField label="Ramo de Atuação" value={data.ramo} onChange={v => onChange({ ramo: v })} />
            <LocalInputField label="Especialista em" value={data.especialista} onChange={v => onChange({ especialista: v })} />
            <LocalInputField label="Total de Colaboradores" value={data.totalColaboradores} onChange={v => onChange({ totalColaboradores: v === "" ? 0 : Number(v) })} type="number" />
            <LocalInputField label="Turno(s)" value={data.turnos} onChange={v => onChange({ turnos: v === "" ? 0 : Number(v) })} type="number" />
          </div>

          <div className="grid grid-cols-1 gap-4 pt-4 border-t border-slate-200 dark:border-white/10">
            <LocalInputField label="Processo Produtivo Mapeado" value={data.processos} onChange={v => onChange({ processos: v })} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <LocalInputField label="Método (Puxada/Empurrada)" value={data.metodo} onChange={v => onChange({ metodo: v })} />
              <LocalInputField label="Demanda originada por" value={data.origem} onChange={v => onChange({ origem: v })} />
            </div>
            <LocalInputField label="Oportunidades no setor de" value={data.oportunidades} onChange={v => onChange({ oportunidades: v })} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <LocalInputField label="Problemas" value={data.problemas || ""} onChange={v => onChange({ problemas: v })} />
              <LocalInputField label="Ferramentas Lean Aplicadas" value={data.ferramentas} onChange={v => onChange({ ferramentas: v })} />
            </div>
            <LocalInputField label="Área de Atuação/Intervenção" value={data.atuacao} onChange={v => onChange({ atuacao: v })} />
            <LocalInputField label="Motivação da Escolha" value={data.motivacao} onChange={v => onChange({ motivacao: v })} />
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-white/10 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-[#0A1828] dark:text-slate-100">Resumo das ações <span className="ml-1 text-xs font-medium text-slate-400">({acoesVisiveis.length})</span></h4>
              {onOpenPlanoAcao && (
                <button onClick={onOpenPlanoAcao} className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 dark:bg-blue-950/30 text-[#1D4ED8] dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-950/50 rounded-lg font-bold text-[10px] uppercase tracking-wider transition-colors border border-blue-100 dark:border-blue-900/40">
                  <ClipboardList className="w-3.5 h-3.5" /> Abrir 5W2H <ArrowUpRight className="w-3 h-3" />
                </button>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 -mt-2">Ligado ao 5W2H: as ações adicionadas aqui aparecem lá, e as de lá aparecem aqui.</p>
            <div className="flex gap-2 items-end">
              <div className="flex-1"><LocalInputField label="O que será feito?" value={newAcao} onChange={setNewAcao} /></div>
              <button onClick={handleAddAcao} className="h-10 px-4 bg-[#1D4ED8] text-white rounded-xl font-bold text-xs uppercase shadow-md hover:bg-[#1E40AF] transition-colors">Adicionar</button>
            </div>
            <div className="flex flex-col gap-2 mt-4">
              {acoesVisiveis.map(a => (
                <div key={a.id} className="flex items-center justify-between p-4 bg-slate-50 dark:bg-[#2C2C2E] border border-slate-200 dark:border-white/10 rounded-xl">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200 truncate pr-4 flex-1">{a.what}</span>
                  <button onClick={() => handleRemoveAcao(a.id)} className="p-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors text-rose-500"><Trash2 className="h-4 w-4" /></button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* COLUNA DIREITA: CARDS DE VISUALIZAÇÃO DE TEXTO */}
        <div className="min-w-0 flex flex-col gap-6">
          <EditableLaudoCard title="Descrição do Processo" laudo={descTexto} laudoWord={descTextoWord} override={data.descricaoEditada ?? null} onOverrideChange={v => onChange({ descricaoEditada: v })} />

          <div className="relative apple-panel p-5 md:p-6 flex flex-col">
            {/* Botões de ação */}
            <div className="absolute top-4 right-4 flex items-center gap-1.5">
              {concOverride !== null && !editingConc && (
                <button
                  onClick={() => { setConcOverride(null); toast("Texto restaurado ao original."); }}
                  className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/30 text-amber-500 dark:text-amber-400 hover:bg-amber-100 transition-all border border-amber-100 dark:border-amber-900/40 text-[10px] font-bold uppercase tracking-wider px-2.5"
                >
                  Restaurar
                </button>
              )}
              {!editingConc && (
                <Tooltip delayDuration={180}>
                  <TooltipTrigger asChild>
                    <button
                      onClick={() => { setConcDraft(concOverride !== null ? concOverride : laudosSistemas.textoTela); setEditingConc(true); }}
                      aria-label="Editar texto"
                      className="p-2 rounded-lg bg-slate-50 dark:bg-[#2C2C2E] text-slate-400 dark:text-slate-300 hover:bg-[#1D4ED8] dark:hover:bg-[#1D4ED8] hover:text-white transition-all border border-slate-200 dark:border-white/10"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>Editar texto</TooltipContent>
                </Tooltip>
              )}
              {!editingConc && (
                <Tooltip delayDuration={180}>
                  <TooltipTrigger asChild>
                    <button
                      onClick={() => {
                        const textoWord = concOverride !== null
                          ? laudosSistemas.textoWord.replace(laudosSistemas.textoTela, concOverride)
                          : laudosSistemas.textoWord;
                        navigator.clipboard.writeText(textoWord);
                        toast.success("Copiado com formatação estruturada!");
                      }}
                      aria-label="Copiar texto"
                      className="p-2 rounded-lg bg-slate-50 dark:bg-[#2C2C2E] text-slate-400 dark:text-slate-300 hover:bg-[#1D4ED8] dark:hover:bg-[#1D4ED8] hover:text-white transition-all border border-slate-200 dark:border-white/10"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>Copiar texto</TooltipContent>
                </Tooltip>
              )}
            </div>

            <h4 className="text-[10px] font-bold text-[#1E3A8A] dark:text-[#93C5FD] uppercase tracking-widest mb-4 border-b border-slate-200 dark:border-white/10 pb-2 pr-28">
              Conclusão do Projeto
              {concOverride !== null && <span className="ml-2 text-amber-500 font-bold">· editado</span>}
            </h4>

            {/* Modo visualização */}
            {!editingConc && (
              <div className="text-[13px] text-slate-700 dark:text-white leading-relaxed text-justify space-y-6 flex-1">
                <div className="whitespace-pre-wrap">{concOverride !== null ? concOverride : laudosSistemas.textoTela}</div>
                {laudosSistemas.bulletPoints.length > 0 && (
                  <div className="bg-slate-50 dark:bg-[#2C2C2E] p-5 space-y-3 rounded-xl mt-4 border border-slate-200 dark:border-white/10">
                    {laudosSistemas.bulletPoints.map((point, index) => (
                      <p key={index} className="font-bold text-slate-800 dark:text-slate-100 text-sm tracking-tight">• {point}</p>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Modo edição */}
            {editingConc && (
              <div className="flex flex-col gap-3 flex-1">
                <textarea
                  autoFocus
                  value={concDraft}
                  onChange={e => setConcDraft(e.target.value)}
                  className="w-full min-h-[200px] px-4 py-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#2C2C2E] text-slate-800 dark:text-white text-[13px] leading-relaxed outline-none focus:ring-2 focus:ring-[#1D4ED8] transition-all resize-y"
                />
                <div className="flex gap-2 justify-end">
                  <button
                    onClick={() => setEditingConc(false)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#2C2C2E] text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors border border-slate-200 dark:border-white/10 text-[11px] font-bold uppercase tracking-wider"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={() => { setConcOverride(concDraft); setEditingConc(false); toast.success("Texto salvo!"); }}
                    className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#1D4ED8] text-white hover:bg-[#1E40AF] transition-colors text-[11px] font-bold uppercase tracking-wider shadow-md"
                  >
                    Salvar
                  </button>
                </div>
              </div>
            )}

            <div className="mt-8 pt-4 border-t border-slate-200 dark:border-white/10">
              <h4 className="text-[10px] font-bold text-[#1E3A8A] dark:text-[#93C5FD] uppercase tracking-widest mb-3">Indicadores</h4>
              <div className="flex flex-wrap gap-2">
                {indicadoresList.map((ind) => {
                  const isActive = selectedIndicadores.includes(ind.id);
                  return (
                    <button
                      key={ind.id}
                      onClick={() => toggleIndicador(ind.id)}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all border ${isActive ? "bg-[#1D4ED8] text-white border-[#1D4ED8] shadow-md" : "bg-slate-50 dark:bg-[#2C2C2E] text-slate-500 dark:text-slate-400 border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-[#001833]"}`}
                    >
                      {ind.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {showConfirmModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/30 backdrop-blur-sm"
            onClick={() => setShowConfirmModal(false)}
          />
          <div className="relative bg-white dark:bg-[#1C1C1E] rounded-xl shadow-lg border border-slate-200 dark:border-white/10 p-8 w-full max-w-sm flex flex-col items-center text-center gap-4 animate-in zoom-in-95 fade-in duration-200">
            <div className="w-14 h-14 bg-rose-50 dark:bg-rose-950/40 rounded-full flex items-center justify-center">
              <Trash2 className="h-7 w-7 text-rose-500" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">Limpar tudo?</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                Esta ação não pode ser desfeita. Deseja realmente apagar todos os dados de todas as abas do sistema?
              </p>
            </div>
            <div className="flex gap-3 w-full mt-2">
              <Button
                variant="outline"
                className="flex-1 rounded-xl h-11 font-bold text-slate-500 dark:text-slate-400"
                onClick={() => setShowConfirmModal(false)}
              >
                Não
              </Button>
              <Button
                className="flex-1 bg-rose-500 hover:bg-rose-600 text-white rounded-xl h-11 font-bold shadow-rose-100 dark:shadow-none"
                onClick={() => { setShowConfirmModal(false); onClearData(); toast.success("Todos os dados foram limpos."); }}
              >
                Sim, apagar
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
