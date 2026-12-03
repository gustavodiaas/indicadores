// Páginas do MFV e do Gantt dentro do próprio arquivo.
// No site ficam vazias (as abas abrem /mfv/index.html e /gantt/index.html). Na versão em arquivo único
// (npm run build:arquivo) o build troca este módulo pelo HTML completo de cada página.
export const EMBEDDED_PAGES: { mfv?: string; gantt?: string } = {};

/** Destino seguro do postMessage entre o app e o MFV: no site, a própria origem; no arquivo local, "*" (a origem é "null"). */
export const messageTarget = () => (/^https?:$/.test(window.location.protocol) ? window.location.origin : "*");
