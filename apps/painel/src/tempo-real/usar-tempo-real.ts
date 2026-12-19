import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useSyncExternalStore } from "react";
import { chaves } from "../api/chaves";
import { useServicos } from "../app/servicos";

export function useEstadoConexao() {
  const { canal } = useServicos();
  return useSyncExternalStore(canal.aoMudarEstado, canal.estado, canal.estado);
}

export function useTempoReal(intervaloMs = 1000) {
  const { canal } = useServicos();
  const cliente = useQueryClient();

  useEffect(() => {
    let pendente = false;
    let relogio: ReturnType<typeof setTimeout> | null = null;
    const atualizar = () => {
      if (pendente) return;
      pendente = true;
      relogio = setTimeout(() => {
        pendente = false;
        void cliente.invalidateQueries({ queryKey: chaves.tudoDaOperacao });
      }, intervaloMs);
    };
    let estadoAnterior = canal.estado();
    const sairEvento = canal.assinar(atualizar);
    const sairEstado = canal.aoMudarEstado((estado) => {
      if (estado === "conectado" && estadoAnterior === "reconectando") {
        void cliente.invalidateQueries({ queryKey: chaves.tudoDaOperacao });
      }
      estadoAnterior = estado;
    });
    canal.iniciar();
    return () => {
      sairEvento();
      sairEstado();
      if (relogio) clearTimeout(relogio);
      canal.encerrar();
    };
  }, [canal, cliente, intervaloMs]);
}
