import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { validarYaml } from "@nexoia/manifesto";
import type { Manifesto } from "@nexoia/manifesto";

export function provedor(): Manifesto {
  const r = validarYaml(
    readFileSync(fileURLToPath(new URL("../../../pacotes/provedor/manifesto.yaml", import.meta.url)), "utf8"),
  );
  if (!r.ok) throw new Error(JSON.stringify(r.problemas));
  return r.manifesto;
}
