import { prisma } from "../lib/prisma.js";

// Quem pagou, quem deve e quem transfere para quem. É a única conta de saldo do TripFlow:
// as telas e a Renata usam esta, para nunca mostrarem valores diferentes.

// Diferença menor que um centavo é sobra de divisão, não dívida
const TOLERANCE = 0.01;

interface BalanceInput {
  // Membros e quem excluiu a conta; quem saiu da viagem mas aparece num gasto entra sozinho
  people: string[];
  expenses: { amount: number; paidBy: string; participants: string[] }[];
  settlements: { fromUser: string; toUser: string; amount: number; confirmed: boolean }[];
}

export interface TripBalance {
  total: number;
  perPerson: number;
  // balance: positivo = tem a receber, negativo = deve (já desconta os acertos confirmados)
  people: { userId: string; paid: number; share: number; balance: number }[];
  transfers: { from: string; to: string; amount: number }[];
}

const cents = (v: number) => Math.round(v * 100) / 100;

export function tripBalance({ people, expenses, settlements }: BalanceInput): TripBalance {
  const rows = new Map(people.map(id => [id, { paid: 0, share: 0, balance: 0 }]));
  const of = (id: string) => {
    let row = rows.get(id);
    if (!row) { row = { paid: 0, share: 0, balance: 0 }; rows.set(id, row); }
    return row;
  };

  for (const e of expenses) {
    const parts = e.participants.length;
    if (parts === 0) continue;
    of(e.paidBy).paid += e.amount;
    of(e.paidBy).balance += e.amount;
    for (const id of e.participants) {
      of(id).share += e.amount / parts;
      of(id).balance -= e.amount / parts;
    }
  }

  for (const s of settlements) {
    if (!s.confirmed) continue;
    of(s.fromUser).balance += s.amount;
    of(s.toUser).balance -= s.amount;
  }

  const total = expenses.reduce((sum, e) => sum + e.amount, 0);
  return {
    total: cents(total),
    perPerson: people.length > 0 ? cents(total / people.length) : 0,
    transfers: settle([...rows].map(([id, r]) => ({ id, balance: r.balance }))),
    people: [...rows].map(([userId, r]) => ({
      userId,
      paid: cents(r.paid),
      share: cents(r.share),
      balance: Math.abs(r.balance) <= TOLERANCE ? 0 : cents(r.balance),
    })),
  };
}

// Poucas transferências, na ordem do grupo: cada devedor paga o primeiro credor que ainda tem a receber
function settle(balances: { id: string; balance: number }[]): TripBalance["transfers"] {
  const debtors   = balances.filter(b => b.balance < -TOLERANCE).map(b => ({ id: b.id, left: -b.balance }));
  const creditors = balances.filter(b => b.balance > TOLERANCE).map(b => ({ id: b.id, left: b.balance }));

  const transfers: TripBalance["transfers"] = [];
  let d = 0, c = 0;
  while (d < debtors.length && c < creditors.length) {
    const amount = Math.min(debtors[d].left, creditors[c].left);
    if (amount > TOLERANCE) transfers.push({ from: debtors[d].id, to: creditors[c].id, amount: cents(amount) });
    debtors[d].left -= amount;
    creditors[c].left -= amount;
    if (debtors[d].left < TOLERANCE) d++;
    if (creditors[c].left < TOLERANCE) c++;
  }
  return transfers;
}

export async function loadTripBalance(tripId: string, people: string[]): Promise<TripBalance> {
  const [expenses, settlements] = await Promise.all([
    prisma.expense.findMany({ where: { tripId }, select: { amount: true, paidBy: true, participants: true } }),
    prisma.settlement.findMany({ where: { tripId }, select: { fromUser: true, toUser: true, amount: true, confirmedAt: true } }),
  ]);
  return tripBalance({
    people,
    expenses: expenses.map(e => ({ ...e, amount: Number(e.amount) })),
    settlements: settlements.map(s => ({ ...s, amount: Number(s.amount), confirmed: s.confirmedAt !== null })),
  });
}
