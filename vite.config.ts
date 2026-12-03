import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

// O corretor ortográfico (hunspell-asm) importa módulos CommonJS como namespace ("import * as x")
// e depois chama x() como função; no build isso quebraria. Troca pelo import padrão, que é a própria função.
const importsDoCorretor: Plugin = {
  name: "imports-do-corretor",
  enforce: "pre",
  transform(code, id) {
    if (!/[\\/](hunspell-asm|emscripten-wasm-loader)[\\/]dist[\\/]esm[\\/]/.test(id)) return null;
    const novo = code.replace(/import \* as (\w+) from '(nanoid|unixify|\.\/lib\/node\/hunspell)';/g, (_m, nome, mod) => `import ${nome} from '${mod}';`);
    return novo === code ? null : { code: novo, map: null };
  },
};

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [importsDoCorretor, react(), mode === "development" && componentTagger()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    dedupe: ["react", "react-dom", "react/jsx-runtime", "react/jsx-dev-runtime", "@tanstack/react-query", "@tanstack/query-core"],
  },
  build: {
    rollupOptions: {
      // O MFV é uma página própria, carregada num iframe, para manter o CSS dele isolado.
      input: {
        main: path.resolve(__dirname, "index.html"),
        mfv: path.resolve(__dirname, "mfv/index.html"),
      },
    },
  },
}));
