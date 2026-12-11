import { tripBalance } from "../lib/api";
import { useTripCalc } from "./useTripCalc";

const BALANCE = {
  load: tripBalance,
  tables: ["expenses", "settlements", "trip_members"],
  wait: 100,
  failed: "Não consegui calcular quem deve para quem agora.",
};

export function useTripBalance(tripId: string) {
  const { data: balance, ...rest } = useTripCalc(tripId, BALANCE);
  return { balance, ...rest };
}
