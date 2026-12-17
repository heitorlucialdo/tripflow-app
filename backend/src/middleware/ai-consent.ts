import type { Request, Response, NextFunction } from "express";
import { prisma } from "../lib/prisma.js";
import type { AuthRequest } from "./auth.js";

// A tela do app só pergunta: quem chamar a API direto, sem autorizar, também é barrado aqui,
// antes de qualquer dado sair para a OpenAI. Vale a decisão mais recente.
export async function requireAiConsent(req: Request, res: Response, next: NextFunction) {
  try {
    const latest = await prisma.consent.findFirst({
      where: { userId: (req as AuthRequest).userId, kind: "ai" },
      orderBy: { createdAt: "desc" },
      select: { granted: true },
    });
    if (!latest?.granted) {
      res.status(403).json({ error: "Autorize o uso da IA para continuar.", code: "ai_consent_required" });
      return;
    }
    next();
  } catch (err) {
    next(err);
  }
}
