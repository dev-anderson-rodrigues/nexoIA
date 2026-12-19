import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { useState } from "react";
import { criarRoteador } from "./roteador";
import type { Servicos } from "./servicos";
import { ProvedorServicos } from "./servicos";

export function criarClienteConsultas() {
  return new QueryClient({
    defaultOptions: {
      queries: { staleTime: 5_000, retry: 1, refetchOnWindowFocus: false },
      mutations: { retry: 0 },
    },
  });
}

export function Aplicacao({
  servicos,
  roteador,
  consultas,
}: {
  servicos: Servicos;
  roteador?: ReturnType<typeof criarRoteador>;
  consultas?: QueryClient;
}) {
  const [clienteConsultas] = useState(() => consultas ?? criarClienteConsultas());
  const [rotas] = useState(() => roteador ?? criarRoteador());
  return (
    <ProvedorServicos servicos={servicos}>
      <QueryClientProvider client={clienteConsultas}>
        <RouterProvider router={rotas} />
      </QueryClientProvider>
    </ProvedorServicos>
  );
}
