import { track } from "./analytics";
import { createRoot } from "react-dom/client";
import App from "./App";
import { load, updateSafe } from "./state";
import "./index.css";
import { registerSW } from "virtual:pwa-register";
load().then(() => {
  createRoot(document.getElementById("root")!).render(<App />);
  const update = registerSW({
    onNeedRefresh() {
      const id = setInterval(() => {
        if (updateSafe() && document.hidden) {
          clearInterval(id);
          void update(true);
        }
      }, 3000);
    },
  });
});

track("page_view");
