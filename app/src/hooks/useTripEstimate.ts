import { tripEstimate } from "../lib/api";
import { useTripCalc } from "./useTripCalc";

const ESTIMATE = {
  load: tripEstimate,
  tables: ["itinerary_items", "itinerary_votes", "budget_items", "trip_members"],
  // Um roteiro novo mexe em dezenas de linhas de uma vez
  wait: 500,
  failed: "Não consegui calcular a estimativa agora.",
};

export function useTripEstimate(tripId: string) {
  const { data: estimate, ...rest } = useTripCalc(tripId, ESTIMATE);
  return { estimate, ...rest };
}
