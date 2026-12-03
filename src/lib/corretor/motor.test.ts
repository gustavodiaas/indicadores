import { beforeAll, describe, expect, it } from "vitest";
import { adicionarAoDicionario, carregarMotor, errosDoTexto, separarPalavras, sugestoes } from "./motor";

describe("corretor ortográfico pt-BR", () => {
  beforeAll(async () => {
    expect(await carregarMotor()).not.toBeNull();
  }, 60000);

  it("aceita texto correto com acentos, conjugações e termos Lean", () => {
    const texto = "Após a implementação das melhorias, a célula elevou a produtividade e reduziu o lead time. O kaizen realizou-se em 5 dias no GBO.";
    expect(errosDoTexto(texto)).toEqual([]);
  });

  it("aponta palavras erradas com a posição no texto", () => {
    const texto = "A prodtividade da operaçao aumentou.";
    expect(errosDoTexto(texto).map((e) => [e.palavra, e.inicio])).toEqual([["prodtividade", 2], ["operaçao", 18]]);
  });

  it("sugere a correção", () => {
    expect(sugestoes("operaçao")[0]).toBe("operação");
    expect(sugestoes("prodtividade")).toContain("produtividade");
  });

  it("pula siglas, números, sites e e-mails", () => {
    expect(separarPalavras("85% www.exemplo.com.br contato@empresa.com")).toEqual([]);
    expect(errosDoTexto("OEE do GBO no MFV")).toEqual([]);
  });

  it("aprende palavras adicionadas ao dicionário", () => {
    expect(errosDoTexto("Empresa Zorvex")).toHaveLength(1);
    adicionarAoDicionario("Zorvex");
    expect(errosDoTexto("Zorvex")).toEqual([]);
  });
});
