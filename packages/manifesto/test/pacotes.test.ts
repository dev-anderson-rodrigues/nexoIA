import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { validarYaml } from "../src/index.js";

const raiz = fileURLToPath(new URL("../../../pacotes/", import.meta.url));
const pacotes = readdirSync(raiz, { withFileTypes: true }).filter((d) => d.isDirectory());

describe.each(pacotes.map((d) => d.name))("pacote %s", (nome) => {
  it("tem manifesto válido", () => {
    const r = validarYaml(readFileSync(`${raiz}${nome}/manifesto.yaml`, "utf8"));
    expect(r.ok ? [] : r.problemas).toEqual([]);
  });
});
