import { ErroDaApi } from "../api/cliente";
import { Botao } from "./botao";

export function mensagemDoErro(erro: unknown) {
  if (erro instanceof ErroDaApi) {
    if (erro.codigo === "sem_conexao") return "Sem conexão com o servidor. Confira a rede e tente de novo.";
    return erro.message;
  }
  return "Algo deu errado ao carregar. Tente de novo.";
}

export function AvisoErro({ erro, aoTentar }: { erro: unknown; aoTentar: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-3 rounded-lg border border-coral/40 bg-coral/10 p-4"
    >
      <p className="mr-auto text-sm">{mensagemDoErro(erro)}</p>
      <Botao onClick={aoTentar}>Tentar de novo</Botao>
    </div>
  );
}
