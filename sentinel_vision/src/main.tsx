import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// @ts-expect-error - CSS side-effect import is resolved by the bundler at runtime.
import "./styles/tokens.css";
import App from "./App";
 
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
 

