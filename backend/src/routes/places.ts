import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { requireAuth, type AuthRequest } from "../middleware/auth.js";
import { placesForTrip, searchLodging } from "../services/trip-places.js";

export const placesRouter = Router();

// As buscas gastam a cota mensal de todo o app: o limite é por conta, não por IP
const quota = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: req => (req as AuthRequest).userId,
  message: { error: "Muitas buscas em pouco tempo. Tente daqui a pouco." },
});

const center = {
  lat:  z.coerce.number().min(-90).max(90),
  lng:  z.coerce.number().min(-180).max(180),
  city: z.string().trim().min(2).max(80),
};

const aroundSchema = z.object({
  ...center,
  days:  z.coerce.number().int().min(1).max(60).default(3),
  night: z.enum(["0", "1"]).default("0"),
  cafes: z.enum(["0", "1"]).default("0"),
});

const lodgingSchema = z.object({ ...center, q: z.string().trim().max(120).default("") });

placesRouter.get("/around", requireAuth, quota, async (req, res, next) => {
  try {
    const parsed = aroundSchema.safeParse(req.query);
    if (!parsed.success) { res.status(400).json({ error: "Parâmetros inválidos." }); return; }
    const { lat, lng, city, days, night, cafes } = parsed.data;
    res.json({ data: await placesForTrip({ lat, lng }, city, days, { night: night === "1", cafes: cafes === "1" }) });
  } catch (err) {
    next(err);
  }
});

placesRouter.get("/lodging", requireAuth, quota, async (req, res, next) => {
  try {
    const parsed = lodgingSchema.safeParse(req.query);
    if (!parsed.success) { res.status(400).json({ error: "Parâmetros inválidos." }); return; }
    const { lat, lng, city, q } = parsed.data;
    res.json({ data: await searchLodging(q, { lat, lng }, city) });
  } catch (err) {
    next(err);
  }
});
