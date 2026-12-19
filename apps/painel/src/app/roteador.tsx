import {
  createHashHistory,
  createRootRoute,
  createRoute,
  createRouter,
  redirect,
} from "@tanstack/react-router";
import { TelaConfiguracao } from "../telas/configuracao/tela-configuracao";
import { TelaNaoEncontrada } from "../telas/tela-nao-encontrada";
import { TelaOperacao } from "../telas/operacao/tela-operacao";
import { Casca } from "./casca";

const raiz = createRootRoute({ component: Casca, notFoundComponent: TelaNaoEncontrada });

const inicio = createRoute({
  getParentRoute: () => raiz,
  path: "/",
  beforeLoad: () => {
    throw redirect({ to: "/operacao" });
  },
});

const operacao = createRoute({ getParentRoute: () => raiz, path: "/operacao", component: TelaOperacao });

const configuracao = createRoute({
  getParentRoute: () => raiz,
  path: "/configuracao",
  component: TelaConfiguracao,
});

export const arvoreDeRotas = raiz.addChildren([inicio, operacao, configuracao]);

export function criarRoteador(opcoes: Partial<Parameters<typeof createRouter>[0]> = {}) {
  return createRouter({ routeTree: arvoreDeRotas, defaultPreload: "intent", ...opcoes });
}

export function historicoDoAmbiente(modo: string | undefined) {
  return modo === "hash" ? { history: createHashHistory() } : {};
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof criarRoteador>;
  }
}
