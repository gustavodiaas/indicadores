import { describe, expect, it } from "vitest";
import { buildLaudoProdutividade } from "./laudos";

const base = { volumeT1: 94, volumeT3: 166, horasT1: 8, horasT3: 8, operadoresT1: 3, operadoresT3: 3, unidade: "peças" };

describe("laudo de produtividade", () => {
  it("uses the new wording and keeps six decimals", () => {
    expect(buildLaudoProdutividade(base)).toBe(
      "No estágio inicial, a célula produzia 94 peças em um turno de 8 horas com 3 operadores, o que resultava em uma produtividade de 3,916667 peças/hora/operador. Após a implementação das melhorias, a produção passou para 166 peças nas mesmas condições (3 operadores e 8 horas), elevando a produtividade para 6,916667 peças/hora/operador. Esse resultado representa um ganho de 76,595745% na produtividade operacional da célula.",
    );
  });
  it("uses the chosen product and states changed conditions", () => {
    const t = buildLaudoProdutividade({ ...base, unidade: "litros", operadoresT3: 1, horasT3: 9 });
    expect(t).toContain("produzia 94 litros");
    expect(t).toContain("passou para 166 litros com 1 operador em 9 horas");
  });
});

import { buildLaudoPayback, buildLaudoQualidade, produto } from "./laudos";

describe("produto escolhido", () => {
  it("gives the singular of the common products", () => {
    expect(["peças", "projetos", "pães", "litros", "metros", "pares", "unidades"].map(p => produto(p).singular))
      .toEqual(["peça", "projeto", "pão", "litro", "metro", "par", "unidade"]);
    expect(produto("").plural).toBe("peças");
  });
  it("is used in the quality and payback texts", () => {
    const q = buildLaudoQualidade({ quantidadeT1: 100, perdasT1: 1, quantidadeT3: 100, perdasT3: 0 } as any, "pães");
    expect(q).toContain("100 pães");
    expect(q).toContain("1 pão não conforme");
    expect(q).not.toMatch(/peça/i);
    const p = buildLaudoPayback({ dedicacaoInicial: 100, dedicacaoFinal: 100 } as any, { ...base, unidade: "litros" });
    expect(p).toContain("por litro");
    expect(p).not.toMatch(/peça/i);
  });
});
