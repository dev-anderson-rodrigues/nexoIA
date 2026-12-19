import { Link } from "@tanstack/react-router";

export function TelaNaoEncontrada() {
  return (
    <section className="mx-auto max-w-lg px-4 py-16">
      <h1 className="text-xl font-semibold">Página não encontrada</h1>
      <p className="mt-2 text-suave">O endereço não existe ou mudou de lugar.</p>
      <Link to="/operacao" className="mt-6 inline-block text-lima underline-offset-4 hover:underline">
        Voltar para a Operação
      </Link>
    </section>
  );
}
