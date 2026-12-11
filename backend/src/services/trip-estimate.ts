// Quanto a viagem deve custar, por pessoa e para o grupo. Vale o preço gravado no passeio; sem ele, uma média.

// Valor médio por pessoa, em reais, para cada nível de custo (0 a 3) gravado no passeio.
// Respeita os cortes do roteiro: nível 1 até R$ 40, nível 2 até R$ 120, nível 3 acima disso.
const AVERAGE: Record<string, readonly [number, number, number, number]> = {
  passeio:     [0, 25, 80, 220],
  restaurante: [0, 35, 80, 160],
  cafe:        [0, 25, 50, 130],
  bar:         [0, 40, 90, 170],
  balada:      [0, 40, 100, 200],
  transporte:  [0, 20, 60, 150],
};

const BUDGET_CATEGORY: Record<string, string> = {
  passeio: "Passeios", balada: "Passeios",
  restaurante: "Alimentação", cafe: "Alimentação", bar: "Alimentação",
  transporte: "Transporte",
};

export const ESTIMATE_NOTICE =
  "Estes valores são uma estimativa, quase sempre por média, só para ajudar no planejamento. O preço real pode ser maior ou menor, e o TripFlow não se responsabiliza pela diferença. Confirme com cada lugar antes de ir.";

export function averagePrice(category: string, costLevel: number): number {
  const level = Math.min(3, Math.max(0, Math.round(costLevel)));
  return (AVERAGE[category] ?? AVERAGE.passeio)[level];
}

// "R$ 40–60" vira 50; só "$$" ou outra moeda não diz quanto é
export function priceInReais(text: string | null | undefined): number | null {
  if (!text || /US\$|USD|€/.test(text)) return null;
  const numbers = text.replace(/\.(?=\d{3}(\D|$))/g, "").match(/\d+(,\d{1,2})?/g)?.map(n => Number(n.replace(",", ".")));
  if (!numbers?.length) return null;
  const average = numbers.reduce((a, b) => a + b, 0) / numbers.length;
  return average <= 100_000 ? cents(average) : null;
}

interface EstimateInput {
  members: { id: string; label: string }[];
  outings: { id: string; day: string; title: string; category: string; costLevel: number; price: number | null }[];
  votes:   { itemId: string; userId: string; choice: string }[];
  costs:   { category: string; amount: number; split: string }[];
}

export interface TripEstimate {
  notice: string;
  group: { total: number; outings: number; others: number };
  people: { userId: string; name: string; total: number; outings: number; others: number; skipped: number; categories: Record<string, number> }[];
  outings: { id: string; day: string; title: string; category: string; perPerson: number; price: number | null; going: string[]; confirmed: number; total: number }[];
  freeOutings: number;
}

const cents = (v: number) => Math.round(v * 100) / 100;

export function estimateTrip({ members, outings, votes, costs }: EstimateInput): TripEstimate {
  // Quem ainda não votou entra na conta: só sai quem marcou "Não vou" ou "Vou em outro"
  const out = new Set(votes.filter(v => v.choice !== "vou").map(v => `${v.itemId}|${v.userId}`));

  const yes = new Set(votes.filter(v => v.choice === "vou").map(v => `${v.itemId}|${v.userId}`));

  const priced = outings.map(o => {
    const perPerson = o.price ?? averagePrice(o.category, o.costLevel);
    const going = members.filter(m => !out.has(`${o.id}|${m.id}`)).map(m => m.id);
    return { id: o.id, day: o.day, title: o.title, category: o.category, perPerson, price: o.price, going, confirmed: going.filter(id => yes.has(`${o.id}|${id}`)).length, total: cents(perPerson * going.length) };
  });
  const paid = priced.filter(o => o.perPerson > 0);

  const people = members.map(m => {
    const categories: Record<string, number> = {};
    const add = (category: string, value: number) => { categories[category] = (categories[category] ?? 0) + value; };
    let onOutings = 0;
    let others = 0;
    for (const o of paid) {
      if (!o.going.includes(m.id)) continue;
      onOutings += o.perPerson;
      add(BUDGET_CATEGORY[o.category] ?? "Passeios", o.perPerson);
    }
    for (const c of costs) {
      const share = c.split === "group" ? c.amount / members.length : c.amount;
      others += share;
      add(c.category, share);
    }
    return {
      userId: m.id,
      name: m.label,
      total: cents(onOutings + others),
      outings: cents(onOutings),
      others: cents(others),
      skipped: paid.filter(o => !o.going.includes(m.id)).length,
      categories: Object.fromEntries(Object.entries(categories).map(([k, v]) => [k, cents(v)])),
    };
  });

  const groupOutings = paid.reduce((s, o) => s + o.total, 0);
  const groupOthers = costs.reduce((s, c) => s + (c.split === "group" ? c.amount : c.amount * members.length), 0);
  return {
    notice: ESTIMATE_NOTICE,
    group: { total: cents(groupOutings + groupOthers), outings: cents(groupOutings), others: cents(groupOthers) },
    people,
    outings: paid,
    freeOutings: priced.length - paid.length,
  };
}
