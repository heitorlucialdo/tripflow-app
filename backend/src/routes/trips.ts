import { Router } from "express";
import { z } from "zod";
import { requireAuth, type AuthRequest } from "../middleware/auth.js";
import { prisma } from "../lib/prisma.js";
import { daysIn, rescheduleItems } from "../services/trip-dates.js";

export const tripsRouter = Router();

const MAX_DAYS = 60;

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(s => { const d = new Date(`${s}T00:00:00Z`); return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s); })
  .transform(s => new Date(`${s}T00:00:00Z`));

const editSchema = z.object({
  name:       z.string().trim().min(1).max(80),
  start_date: day,
  end_date:   day,
}).refine(t => t.end_date >= t.start_date && daysIn({ start: t.start_date, end: t.end_date }) <= MAX_DAYS);

// As datas e o roteiro mudam juntos: pela metade, sobrariam passeios em dias que não existem mais
tripsRouter.patch("/:id", requireAuth, async (req, res, next) => {
  try {
    const id = z.string().uuid().safeParse(req.params.id);
    const parsed = editSchema.safeParse(req.body);
    if (!id.success || !parsed.success) { res.status(400).json({ error: "Confira o nome e as datas da viagem." }); return; }

    const userId = (req as AuthRequest).userId;
    const { name, start_date, end_date } = parsed.data;

    const squeezed = await prisma.$transaction(async tx => {
      // O Prisma passa por cima do RLS: a regra "só quem criou edita" precisa estar aqui
      const trip = await tx.trip.findFirst({ where: { id: id.data, createdBy: userId }, select: { startDate: true, endDate: true } });
      if (!trip) return null;

      const items = await tx.itineraryItem.findMany({ where: { tripId: id.data }, select: { id: true, day: true, position: true } });
      const plan = rescheduleItems(items, { start: trip.startDate, end: trip.endDate }, { start: start_date, end: end_date });

      await tx.trip.update({ where: { id: id.data }, data: { name, startDate: start_date, endDate: end_date } });
      const sameDates = trip.startDate.getTime() === start_date.getTime() && trip.endDate.getTime() === end_date.getTime();
      if (sameDates) return 0;
      for (const { id: itemId, day: newDay, position, changed } of plan.items) {
        if (changed) await tx.itineraryItem.update({ where: { id: itemId }, data: { day: newDay, position } });
      }
      return plan.squeezed;
    }, { timeout: 20_000 });

    if (squeezed === null) { res.status(403).json({ error: "Só quem criou a viagem pode mudar o nome e as datas." }); return; }
    res.json({ data: { squeezed } });
  } catch (err) {
    next(err);
  }
});
