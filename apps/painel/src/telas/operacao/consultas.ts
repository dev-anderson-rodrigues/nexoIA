import { useQuery } from "@tanstack/react-query";
import { chaves } from "../../api/chaves";
import { useServicos } from "../../app/servicos";

export function usePanoramaOperador() {
  const { api } = useServicos();
  return useQuery({
    queryKey: chaves.panoramaOperador(),
    queryFn: ({ signal }) => api.panoramaOperador({ sinal: signal }),
  });
}
