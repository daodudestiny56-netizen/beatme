import "./styles.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { App } from "./App.js";
import { I18nProvider, preloadLang } from "./i18n/I18n.js";
import { registerServiceWorker } from "./pwa/register.js";
import { trackCardLight } from "./ui/card-light.js";

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element in index.html");

// A returning player's language loads before the first paint (English needs no wait).
await preloadLang();

createRoot(root).render(
  <StrictMode>
    <I18nProvider>
      <App />
    </I18nProvider>
  </StrictMode>,
);

registerServiceWorker();
trackCardLight();
