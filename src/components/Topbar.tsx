import { FileText, BarChart3, ShieldAlert, Upload, Download, SpellCheck, FilePlus2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { corretorAtivo, definirCorretorAtivo } from "@/lib/corretor/corretor-dom";
import { AppState } from "@/store/useAppStore";
import { toast } from "sonner";
import { buildProjectFile, parseOpenedFile, projectFileName, saveWithPicker, writeProjectParts } from "@/lib/project-file";
import { arquivoAtual, escolherArquivoParaAbrir, esquecerArquivo, EVENTO_ARQUIVO_ATUAL, lembrarArquivo, salvarNoArquivoAtual } from "@/lib/arquivo-atual";

const OPENED_FLAG = "projeto-aberto-msg";

interface Props {
  onExportWord: () => void;
  state: AppState;
  loadState: (data: AppState) => void;
}

export function Topbar({ onExportWord, state, loadState }: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [corretor, setCorretor] = useState(corretorAtivo);

  const alternarCorretor = () => {
    const novo = !corretor;
    definirCorretorAtivo(novo);
    setCorretor(novo);
    toast.success(novo ? "Corretor ortográfico ligado." : "Corretor ortográfico desligado.");
  };

  /** Abrir: no Chrome/Edge usa a janela que permite depois salvar por cima do mesmo arquivo. */
  const handleImportClick = async () => {
    const escolhido = await escolherArquivoParaAbrir();
    if (escolhido === "cancelado") return;
    if (escolhido) { await processarArquivo(escolhido.file, escolhido.handle); return; }
    fileInputRef.current?.click();
  };

  // Depois de abrir um projeto a página recarrega; o aviso aparece na volta.
  useEffect(() => {
    try {
      const msg = sessionStorage.getItem(OPENED_FLAG);
      if (msg) { sessionStorage.removeItem(OPENED_FLAG); toast.success(msg); }
    } catch { /* ignora */ }
  }, []);

  // Arquivo .lean em uso: o Salvar grava direto nele.
  const [arquivo, setArquivo] = useState<string | null>(null);
  useEffect(() => {
    const ler = () => { void arquivoAtual().then((a) => setArquivo(a?.nome ?? null)); };
    ler();
    window.addEventListener(EVENTO_ARQUIVO_ATUAL, ler);
    return () => window.removeEventListener(EVENTO_ARQUIVO_ATUAL, ler);
  }, []);

  /** "Salvar como": pergunta a pasta e o nome; o arquivo escolhido passa a ser o arquivo em uso. */
  const handleSaveAs = async (mesmoArquivo?: { nome: string; handle: FileSystemFileHandle }) => {
    try {
      const contents = JSON.stringify(buildProjectFile(state), null, 2);
      const result = await saveWithPicker(contents, mesmoArquivo?.nome ?? projectFileName(state.resumo?.nomeEmpresa), mesmoArquivo?.handle);
      if (result === "salvo") toast.success(mesmoArquivo
        ? `Salvo em ${mesmoArquivo.nome}. Até fechar o app, o Salvar grava direto, sem perguntar.`
        : "Projeto salvo com todas as abas. Os próximos \"Salvar\" atualizam este arquivo.");
      if (result === "baixado") toast.success("Projeto salvo na pasta de downloads (este navegador não permite escolher a pasta).");
    } catch (error: any) {
      toast.error(`Erro ao salvar: ${error?.message || "Falha desconhecida"}`);
    }
  };

  /** "Salvar": atualiza o arquivo em uso; sem arquivo em uso, funciona como "Salvar como". */
  const handleSave = async () => {
    try {
      const contents = JSON.stringify(buildProjectFile(state), null, 2);
      const r = await salvarNoArquivoAtual(contents);
      if (r.resultado === "salvo") { toast.success(`Salvo em ${r.nome}`); return; }
      if (r.resultado === "sem-permissao") {
        // Aberto do disco, o navegador não guarda a permissão depois de fechar o app:
        // abre a janela já na pasta e com o nome do arquivo; basta confirmar uma vez.
        console.info("Salvar: sem permissão no arquivo em uso;", r.detalhe);
        toast.info(`Confirme uma vez para gravar em ${r.nome}. Depois o Salvar grava direto até fechar o app.`, { duration: 8000 });
        await handleSaveAs({ nome: r.nome, handle: r.handle });
        return;
      }
      if (r.resultado === "sumiu") toast.info(`O arquivo ${r.nome} foi movido ou apagado. Escolha onde salvar.`);
      await handleSaveAs();
    } catch (error: any) {
      toast.error(`Erro ao salvar: ${error?.message || "Falha desconhecida"}`);
    }
  };

  // Ctrl+S salva no arquivo em uso.
  const salvarRef = useRef(handleSave);
  salvarRef.current = handleSave;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void salvarRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const reloadWith = (msg: string) => {
    try { sessionStorage.setItem(OPENED_FLAG, msg); } catch { /* ignora */ }
    location.reload();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processarArquivo(file);
  };

  const processarArquivo = async (file: File, handle?: FileSystemFileHandle) => {
    try {
      const opened = parseOpenedFile(await file.text());

      if (opened.kind === "projeto") {
        if (!window.confirm("Abrir este projeto substitui os dados atuais de todas as abas (Central, MFV e Gantt). Continuar?")) return;
        writeProjectParts(opened.parts);
        // O arquivo aberto vira o arquivo em uso; sem o atalho (outro navegador), esquece o anterior
        // para o Salvar não gravar este projeto por cima de outro arquivo.
        if (handle) await lembrarArquivo(handle); else await esquecerArquivo();
        reloadWith(handle ? `Projeto aberto: ${file.name}. O "Salvar" atualiza este arquivo.` : "Projeto aberto com todas as abas.");
        return;
      }
      if (opened.kind === "mfv") {
        if (!window.confirm("Este arquivo é só do MFV. Substituir o mapa atual do MFV?")) return;
        writeProjectParts({ mfv: opened.mfv });
        reloadWith("Mapa do MFV aberto.");
        return;
      }
      if (opened.kind === "gantt") {
        if (!window.confirm("Este arquivo é só do Gantt. Substituir o estudo atual do Gantt?")) return;
        writeProjectParts({ gantt: opened.gantt });
        reloadWith("Estudo do Gantt aberto.");
        return;
      }

      // Arquivo .lean antigo: só as abas da Central, mescladas com o que já existe.
      const parsedData: any = opened.app;
      const newState = {
        ...state,
        resumo: { ...state.resumo, ...(parsedData?.resumo || {}) },
        produtividade: { ...state.produtividade, ...(parsedData?.produtividade || {}) },
        payback: { ...state.payback, ...(parsedData?.payback || {}) },
        movimentacao: { ...state.movimentacao, ...(parsedData?.movimentacao || {}) },
        qualidade: { ...state.qualidade, ...(parsedData?.qualidade || {}) },
        disponibilidade: { ...state.disponibilidade, ...(parsedData?.disponibilidade || {}) },
        leadtime: { ...state.leadtime, ...(parsedData?.leadtime || {}) },
        area: { ...state.area, ...(parsedData?.area || {}) },
        proposta: { ...state.proposta, ...(parsedData?.proposta || {}) },
        relatorio: { ...state.relatorio, ...(parsedData?.relatorio || {}) },
      };

      loadState(newState as AppState);
      toast.success("Projeto importado com sucesso!");
    } catch (error: any) {
      console.error("ERRO DE IMPORTAÇÃO:", error);
      toast.error(`Erro na leitura: ${error?.message || "Falha desconhecida"}`);
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <div className="w-full z-[100] print:hidden mb-4 shrink-0">
      
      <header className="w-full min-h-16 bg-white/75 dark:bg-[#1C1C1E]/[0.78] backdrop-blur-2xl border border-black/[0.06] dark:border-white/10 px-5 py-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl shadow-[0_8px_30px_rgba(15,23,42,0.06)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.22)] transition-colors duration-300">
        
        <div className="flex items-center gap-3">
          <div className="bg-[#1D4ED8] p-2 rounded-[10px] shadow-[0_4px_12px_rgba(29,78,216,0.24)]">
            <BarChart3 className="h-5 w-5 text-white" />
          </div>
          {state.resumo?.nomeEmpresa?.trim() ? (
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 leading-none mb-1">Central de Indicadores</p>
              <h1 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100 tracking-tight leading-tight truncate max-w-[42ch]" title={state.resumo.nomeEmpresa}>
                {state.resumo.nomeEmpresa}
              </h1>
            </div>
          ) : (
            <h1 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100 tracking-tight leading-none">
              Central de Indicadores
            </h1>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          
          <div className="relative group inline-block">
            <div className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-help transition-colors rounded-[10px] hover:bg-black/[0.04] dark:hover:bg-white/10">
              <ShieldAlert className="w-4 h-4" />
              Privacidade
            </div>
            
            <div className="absolute top-full right-0 mt-3 w-[340px] p-5 bg-white/95 dark:bg-[#2C2C2E]/95 backdrop-blur-2xl text-slate-600 dark:text-slate-300 text-xs rounded-2xl shadow-[0_18px_50px_rgba(0,0,0,0.16)] opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 border border-black/[0.06] dark:border-white/10 z-[110] pointer-events-none group-hover:pointer-events-auto">
              <h4 className="font-semibold text-slate-900 dark:text-white mb-3 text-sm border-b border-black/[0.06] dark:border-white/10 pb-2 text-left">Aviso de privacidade</h4>
              
              <div className="text-justify space-y-3 font-normal normal-case">
                <p className="leading-relaxed">Esta aplicação realiza o processamento de dados de forma estritamente local. Os arquivos de exportação são lidos apenas na memória do seu navegador/computador para fins de cálculo e visualização.</p>
                <p className="leading-relaxed text-[#1D4ED8] dark:text-[#60A5FA] font-semibold">Nenhum dado pessoal ou empresarial é enviado, armazenado ou compartilhado com servidores externos.</p>
                <p className="leading-relaxed">Ao exportar arquivos, os dados são gerados diretamente no seu dispositivo. Você é o único responsável pela segurança e custódia dos documentos originais e gerados.</p>
              </div>
            </div>
          </div>

          <button
            onClick={alternarCorretor}
            aria-pressed={corretor}
            title={corretor
              ? "Corretor ortográfico ligado: palavras erradas ficam sublinhadas; clique nelas para ver sugestões. Clique aqui para desligar."
              : "Corretor ortográfico desligado. Clique para ligar."}
            className={`flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-[10px] transition-colors ${corretor
              ? "text-[#1D4ED8] dark:text-[#60A5FA] hover:bg-black/[0.04] dark:hover:bg-white/10"
              : "text-slate-400 dark:text-slate-500 line-through hover:bg-black/[0.04] dark:hover:bg-white/10"}`}
          >
            <SpellCheck className="w-4 h-4" />
            Corretor
          </button>

          <div className="hidden lg:block h-6 w-px bg-black/[0.06] dark:bg-white/10 mx-1" />

          <input
            type="file"
            accept=".lean,application/json"
            ref={fileInputRef}
            onChange={handleFileChange}
            className="hidden"
          />

          <div className="flex items-stretch rounded-[10px] bg-black/[0.04] dark:bg-white/[0.08]">
            <button
              onClick={handleSave}
              title={arquivo
                ? `Atualizar o arquivo ${arquivo} com todas as abas (Ctrl+S)`
                : "Salvar o projeto inteiro (todas as abas, MFV e Gantt) num arquivo .lean, escolhendo a pasta (Ctrl+S)"}
              className="flex items-center gap-2 pl-4 pr-3 py-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-black/[0.04] dark:hover:bg-white/[0.06] rounded-l-[10px] transition-colors active:scale-[0.98]"
            >
              <Download className="h-4 w-4" />
              <span className="flex flex-col items-start leading-tight">
                Salvar
                {arquivo && <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400 max-w-[18ch] truncate">{arquivo}</span>}
              </span>
            </button>
            <button
              onClick={() => handleSaveAs()}
              title="Salvar como: escolher outra pasta ou outro nome de arquivo"
              aria-label="Salvar como"
              className="flex items-center px-2.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06] border-l border-black/[0.08] dark:border-white/10 rounded-r-[10px] transition-colors active:scale-[0.98]"
            >
              <FilePlus2 className="h-4 w-4" />
              <span className="ml-1.5">Salvar como</span>
            </button>
          </div>

          <button 
            onClick={handleImportClick}
            title="Abrir um projeto .lean (ou um arquivo antigo do MFV ou do Gantt)"
            className="flex items-center gap-2 px-4 py-2.5 text-xs font-medium bg-black/[0.04] dark:bg-white/[0.08] text-slate-700 dark:text-slate-200 hover:bg-black/[0.07] dark:hover:bg-white/[0.13] rounded-[10px] transition-colors active:scale-[0.98]"
          >
            <Upload className="h-4 w-4" /> 
            Abrir
          </button>

          <button 
            onClick={onExportWord} 
            className="flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#1D4ED8] text-white hover:bg-[#1E40AF] rounded-[10px] transition-colors shadow-[0_4px_14px_rgba(29,78,216,0.24)] active:scale-[0.98]"
          >
            <FileText className="h-4 w-4" /> 
            Baixar Word
          </button>

        </div>
      </header>
    </div>
  );
}
