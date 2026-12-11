import { Router } from "express";
import { z } from "zod";
import { requireAuth, type AuthRequest } from "../middleware/auth.js";
import { prisma } from "../lib/prisma.js";
import { loadTripBalance } from "../services/trip-balance.js";
import { estimateTrip } from "../services/trip-estimate.js";
import { isoDay, loadTripContext } from "./ai.js";

export const budgetRouter = Router();

const tripQuery = z.object({ trip_id: z.string().uuid() });

budgetRouter.get("/balance", requireAuth, async (req, res, next) => {
  try {
    const parsed = tripQuery.safeParse(req.query);
    if (!parsed.success) { res.status(400).json({ error: "Parâmetros inválidos." }); return; }
    const ctx = await loadTripContext(parsed.data.trip_id, (req as AuthRequest).userId);
    if (!ctx) { res.status(403).json({ error: "Acesso negado a esta viagem." }); return; }

    res.json({ data: await loadTripBalance(ctx.trip.id, [...ctx.members, ...ctx.former].map(m => m.id)) });
  } catch (err) {
    next(err);
  }
});

budgetRouter.get("/estimate", requireAuth, async (req, res, next) => {
  try {
    const parsed = tripQuery.safeParse(req.query);
    if (!parsed.success) { res.status(400).json({ error: "Parâmetros inválidos." }); return; }
    const tripId = parsed.data.trip_id;
    const ctx = await loadTripContext(tripId, (req as AuthRequest).userId);
    if (!ctx) { res.status(403).json({ error: "Acesso negado a esta viagem." }); return; }

    const [outings, votes, costs] = await Promise.all([
      prisma.itineraryItem.findMany({
        where: { tripId },
        orderBy: [{ day: "asc" }, { position: "asc" }],
        select: { id: true, day: true, title: true, category: true, costLevel: true, pricePerPerson: true },
      }),
      prisma.itineraryVote.findMany({ where: { tripId }, select: { itemId: true, userId: true, choice: true } }),
      prisma.budgetItem.findMany({ where: { tripId }, select: { category: true, amount: true, split: true } }),
    ]);

    res.json({ data: estimateTrip({
      members: ctx.members,
      outings: outings.map(({ pricePerPerson, ...o }) => ({ ...o, day: isoDay(o.day), price: pricePerPerson === null ? null : Number(pricePerPerson) })),
      votes,
      costs: costs.map(c => ({ ...c, amount: Number(c.amount) })),
    }) });
  } catch (err) {
    next(err);
  }
});
