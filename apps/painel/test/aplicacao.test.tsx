import { createMemoryHistory } from "@tanstack/react-router";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Aplicacao, criarClienteConsultas } from "../src/app/aplicacao";
import { criarRoteador } from "../src/app/roteador";
import { criarMotor, criarServicosDeTeste } from "./apoio";

function montar(caminho = "/") {
  const motor = criarMotor();
  motor.aquecer(60);
  const roteador = criarRoteador({ history: createMemoryHistory({ initialEntries: [caminho] }) });
  render(
    <Aplicacao
      servicos={criarServicosDeTeste(motor)}
      roteador={roteador}
      consultas={criarClienteConsultas()}
    />,
  );
  return { roteador };
}

describe("painel", () => {
  it("abre na operação com números e empresas", async () => {
    montar();
    expect(await screen.findByText("Vale Fibra")).toBeInTheDocument();
    const numeros = screen.getByRole("region", { name: "Números da operação" });
    expect(within(numeros).getByText("Webhooks repetidos")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("ao vivo");
    expect(screen.getByText("Dados simulados")).toBeInTheDocument();
  });

  it("navega para a configuração e mostra a versão", async () => {
    montar();
    await screen.findByText("Vale Fibra");
    await userEvent.click(screen.getByRole("link", { name: "Configuração" }));
    expect(await screen.findByText(/Versão 14, salva por Anderson Rodrigues/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Configuração" })).toHaveAttribute("aria-current", "page");
  });

  it("mostra página não encontrada", async () => {
    montar("/nao-existe");
    expect(await screen.findByText("Página não encontrada")).toBeInTheDocument();
  });
});
