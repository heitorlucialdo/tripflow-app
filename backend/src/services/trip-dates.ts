// Para que dia vai cada passeio quando as datas da viagem mudam.

const DAY_MS = 86_400_000;

export interface DatedItem { id: string; day: Date; position: number }
export interface DateRange { start: Date; end: Date }

// Mudaram ida e volta: a viagem inteira andou, então o dia 1 continua dia 1.
// Mudou só uma: a viagem encurtou ou esticou, então cada passeio fica na sua data.
export function rescheduleItems(items: DatedItem[], before: DateRange, after: DateRange) {
  const startShift = after.start.getTime() - before.start.getTime();
  const endShift   = after.end.getTime() - before.end.getTime();
  const shift = startShift !== 0 && endShift !== 0 ? startShift : 0;

  const placed = items.map(item => {
    const target = item.day.getTime() + shift;
    const day = Math.min(Math.max(target, after.start.getTime()), after.end.getTime());
    return { item, day, outside: day !== target };
  });

  // Quem veio de fora entra depois do que o dia já tinha
  placed.sort((a, b) =>
    a.day - b.day
    || Number(a.outside) - Number(b.outside)
    || a.item.day.getTime() - b.item.day.getTime()
    || a.item.position - b.item.position);

  const next = new Map<number, number>();
  const rescheduled = placed.map(({ item, day }) => {
    const position = next.get(day) ?? 0;
    next.set(day, position + 1);
    return { id: item.id, day: new Date(day), position, changed: day !== item.day.getTime() || position !== item.position };
  });
  return { items: rescheduled, squeezed: placed.filter(p => p.outside).length };
}

export const daysIn = ({ start, end }: DateRange) => Math.round((end.getTime() - start.getTime()) / DAY_MS) + 1;
