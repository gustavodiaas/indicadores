import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { runPendingWipe } from "./lib/wipe";
import { instalarCorretor } from "./lib/corretor/corretor-dom";

// Se o usuário pediu "Apagar dados", limpa antes de abrir o app.
runPendingWipe().finally(() => {
  createRoot(document.getElementById("root")!).render(<App />);
  instalarCorretor(document);
});
