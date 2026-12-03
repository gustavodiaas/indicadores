// Gera a versão em arquivo único: dist-arquivo/Central_de_Indicadores.html
// Tudo vai dentro do arquivo (app, MFV, Gantt, imagens, modelos do 5W2H e do A3, leitor de PDF).
// Basta dar dois cliques para abrir no Chrome ou no Edge, sem internet e sem servidor.
//
//   npm run build:arquivo
import { build } from "vite";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const work = path.join(root, "dist-arquivo", ".tmp");
const outFile = path.join(root, "dist-arquivo", "Central_de_Indicadores.html");

/** Script dentro de <script>: "</script" e "<!--" no código fechariam a tag antes da hora. */
const safeScript = (code) => code.replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "<\\!--");
const safeStyle = (css) => css.replace(/<\/style/gi, "<\\/style");

/** Troca os <script src> e <link stylesheet> do HTML gerado pelo conteúdo dos arquivos. */
function inlineHtml(htmlPath) {
  const dir = path.dirname(htmlPath);
  const file = (href) => {
    const p = path.resolve(dir, href.replace(/^\//, ""));
    if (!fs.existsSync(p)) throw new Error(`Arquivo não encontrado para embutir: ${href}`);
    return fs.readFileSync(p, "utf8");
  };
  let html = fs.readFileSync(htmlPath, "utf8");
  html = html.replace(/<link rel="modulepreload"[^>]*>\s*/g, "");
  html = html.replace(/<link rel="icon"[^>]*>\s*/g, "");
  html = html.replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g, (_, href) => `<style>${safeStyle(file(href))}</style>`);
  html = html.replace(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/g, (_, src) => `<script type="module">${safeScript(file(src))}</script>`);
  return html;
}

const common = (outDir, input, extraPlugins = []) => ({
  root,
  configFile: path.join(root, "vite.config.ts"),
  mode: "production",
  base: "./",
  logLevel: "warn",
  publicDir: false,
  plugins: extraPlugins,
  build: {
    outDir,
    emptyOutDir: true,
    // Tudo embutido: imagens, modelos .xlsx e o worker do PDF viram data: URLs.
    assetsInlineLimit: () => true,
    cssCodeSplit: false,
    modulePreload: false,
    chunkSizeWarningLimit: 100000,
    rollupOptions: { input, output: { inlineDynamicImports: true } },
  },
});

fs.rmSync(path.join(root, "dist-arquivo"), { recursive: true, force: true });

// 1. MFV: página própria, embutida num HTML só.
await build(common(path.join(work, "mfv"), path.join(root, "mfv/index.html")));
const mfvHtml = inlineHtml(path.join(work, "mfv", "mfv", "index.html"));
if (process.env.DEBUG_ARQUIVO) fs.writeFileSync(path.join(root, "dist-arquivo", "mfv-debug.html"), mfvHtml);

// 2. Gantt: arquivos estáticos de public/gantt, embutidos num HTML só.
const ganttDir = path.join(root, "public", "gantt");
let ganttHtml = fs.readFileSync(path.join(ganttDir, "index.html"), "utf8");
ganttHtml = ganttHtml.replace(/<link rel="stylesheet" href="\/gantt\/([^"]+)"\s*\/?>/g,
  (_, f) => `<style>${safeStyle(fs.readFileSync(path.join(ganttDir, f), "utf8"))}</style>`);
// Os scripts eram "defer": no fim do body rodam na mesma ordem, depois do HTML.
const ganttScripts = [];
ganttHtml = ganttHtml.replace(/<script src="\/gantt\/([^"]+)" defer><\/script>\s*/g, (_, f) => {
  ganttScripts.push(`<script>${safeScript(fs.readFileSync(path.join(ganttDir, f), "utf8"))}</script>`);
  return "";
});
if (ganttScripts.length !== 3 || /\/gantt\//.test(ganttHtml)) throw new Error("Gantt: não foi possível embutir todos os arquivos.");
// Sempre substituir por função: o código tem "$&" e "$'", que num texto de troca viram comandos.
ganttHtml = ganttHtml.replace(/<\/body>/i, () => `${ganttScripts.join("\n")}\n</body>`);

// 3. App principal com o MFV e o Gantt dentro (srcdoc dos iframes).
const embedded = {
  name: "paginas-embutidas",
  enforce: "pre",
  load(id) {
    if (id.replace(/\\/g, "/").endsWith("/src/lib/embedded-pages.ts")) {
      const original = fs.readFileSync(id, "utf8");
      const alvo = "export const EMBEDDED_PAGES: { mfv?: string; gantt?: string } = {};";
      if (!original.includes(alvo)) throw new Error("embedded-pages.ts mudou: ajuste o build:arquivo.");
      return original.replace(alvo, () => `export const EMBEDDED_PAGES: { mfv?: string; gantt?: string } = ${JSON.stringify({ mfv: mfvHtml, gantt: ganttHtml })};`);
    }
  },
};
await build(common(path.join(work, "main"), path.join(root, "index.html"), [embedded]));
const mainHtml = inlineHtml(path.join(work, "main", "index.html"));

// Nada pode ficar apontando para fora do arquivo.
const leftovers = mainHtml.match(/(?:src|href)="(?:\.\/|\/)(?:assets|mfv|gantt)\/[^"]*"/g);
if (leftovers) throw new Error(`Ainda há arquivos externos: ${leftovers.slice(0, 3).join(", ")}`);

fs.writeFileSync(outFile, mainHtml);
fs.rmSync(work, { recursive: true, force: true });
console.log(`Gerado: ${path.relative(root, outFile)} (${(fs.statSync(outFile).size / 1024 / 1024).toFixed(1)} MB)`);
