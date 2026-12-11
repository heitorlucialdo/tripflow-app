// Aceita "80", "80,50", "80.50", "1.250" e "1.250,50". Vazio = null; o que não dá para entender = undefined.
// Campo type="number" não serve: ele lê "1.250" como 1,25 e pode ignorar a vírgula.
export function parseMoney(text: string, max = 1_000_000): number | null | undefined {
  const t = text.replace(/[R$\s]/g, "");
  if (!t) return null;
  if (!/^(\d+|\d{1,3}(\.\d{3})+)([.,]\d{1,2})?$/.test(t)) return undefined;
  const value = Number(t.replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."));
  return value <= max ? value : undefined;
}

export function moneyText(value: number): string {
  return value.toLocaleString("pt-BR", { minimumFractionDigits: Number.isInteger(value) ? 0 : 2, maximumFractionDigits: 2 });
}

export const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
