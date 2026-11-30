#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { validarYaml } from "./validar.js";

const arquivos = process.argv.slice(2);
if (!arquivos.length) {
  console.error("uso: nexoia-manifesto <manifesto.yaml> [...]");
  process.exit(2);
}

let falhou = false;
for (const arquivo of arquivos) {
  const resultado = validarYaml(await readFile(arquivo, "utf8"));
  if (resultado.ok) {
    console.log(`${arquivo}: ok (${resultado.manifesto.pacote} v${resultado.manifesto.versao})`);
    continue;
  }
  falhou = true;
  console.error(`${arquivo}: ${resultado.problemas.length} problema(s)`);
  for (const p of resultado.problemas) console.error(`  ${p.caminho || "(raiz)"}: ${p.mensagem}`);
}
process.exit(falhou ? 1 : 0);
