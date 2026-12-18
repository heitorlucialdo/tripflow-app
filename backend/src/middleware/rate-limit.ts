import { rateLimit } from "express-rate-limit";
import type { AuthRequest } from "./auth.js";

const MINUTE = 60 * 1000;

// Teto alto por IP, antes do login: no Wi-Fi do hotel o grupo inteiro sai pelo mesmo IP e precisa caber;
// serve só para segurar uma enxurrada de tokens falsos, que custam uma consulta ao Supabase cada.
export const perIpLimit = rateLimit({
  windowMs: MINUTE,
  limit: 600,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Muitas requisições desta rede. Tente daqui a pouco." },
});

// O limite de uso de verdade, por conta. Folga para o saldo: cada gasto do grupo faz o app de
// todo mundo pedir a conta de novo.
export const perAccountLimit = rateLimit({
  windowMs: MINUTE,
  limit: 120,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: req => (req as AuthRequest).userId,
  message: { error: "Muitas requisições em pouco tempo. Tente daqui a pouco." },
});
