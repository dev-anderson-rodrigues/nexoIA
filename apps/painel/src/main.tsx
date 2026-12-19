import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Aplicacao } from "./app/aplicacao";
import { criarServicos, lerAmbiente } from "./app/criar-servicos";
import { criarRoteador, historicoDoAmbiente } from "./app/roteador";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "./estilos.css";

const raiz = document.getElementById("raiz");
if (!raiz) throw new Error("Elemento #raiz não encontrado");

createRoot(raiz).render(
  <StrictMode>
    <Aplicacao
      servicos={criarServicos(lerAmbiente(import.meta.env))}
      roteador={criarRoteador(historicoDoAmbiente(import.meta.env.VITE_HISTORICO))}
    />
  </StrictMode>,
);
