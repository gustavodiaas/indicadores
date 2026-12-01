// Valor da consultoria por porte (aba Payback). O porte escolhido no Payback é guardado como esse valor.
export const VALORES_CONSULTORIA = {
  micro: 16516.00,
  pequena: 22709.50,
  media: 22800.00,
};

export type PortePayback = keyof typeof VALORES_CONSULTORIA;

export const PORTE_PAYBACK_LABEL: Record<PortePayback, string> = {
  micro: "Micro Empresa",
  pequena: "Pequena Empresa",
  media: "Média Empresa",
};

/** Porte correspondente ao valor da consultoria do Payback ("" se não escolhido). */
export function porteDoPayback(valorConsultoria: number | undefined): PortePayback | "" {
  const hit = (Object.keys(VALORES_CONSULTORIA) as PortePayback[]).find(k => VALORES_CONSULTORIA[k] === valorConsultoria);
  return hit ?? "";
}
