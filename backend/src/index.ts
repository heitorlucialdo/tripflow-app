import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { flightsRouter } from "./routes/flights.js";
import { aiRouter } from "./routes/ai.js";
import { itineraryRouter } from "./routes/itinerary.js";
import { budgetRouter } from "./routes/budget.js";
import { tripsRouter } from "./routes/trips.js";
import { placesRouter } from "./routes/places.js";
import { errorHandler } from "./middleware/error-handler.js";
import { requireAuth } from "./middleware/auth.js";
import { requireAiConsent } from "./middleware/ai-consent.js";
import { flightsConfigured } from "./services/serpapi-flights.js";
import { aiConfigured } from "./lib/ai.js";

const app = express();
const PORT = process.env.PORT ?? 3001;

// Na Vercel o IP real vem no X-Forwarded-For; sem isso o rate limit veria
// todos os usuários como o mesmo IP do proxy.
app.set("trust proxy", 1);

app.use(helmet());
// O app instalado (Capacitor) não tem o endereço do site: no iPhone a origem é capacitor://localhost
// e no Android https://localhost. A proteção de verdade continua sendo o token em cada rota.
const allowedOrigins = [
  process.env.FRONTEND_URL ?? "http://localhost:5173",
  "capacitor://localhost",
  "https://localhost",
];
app.use(cors({
  origin: allowedOrigins,
  credentials: true,
}));
// Fotos e documentos chegam em base64; só estas rotas aceitam corpo grande (a Vercel limita a 4,5 MB),
// e só depois de autenticar, para ninguém mandar 6 MB sem token.
app.use("/ai/parse-expense", requireAuth, express.json({ limit: "4mb" }));
app.use("/ai/chat", requireAuth, express.json({ limit: "4mb" }));
app.use("/ai/itinerary", requireAuth, express.json({ limit: "6mb" }));
app.use(express.json({ limit: "100kb" }));

// Cada gasto lançado faz todos os celulares do grupo pedirem a conta de novo, e no Wi-Fi do hotel
// o grupo inteiro sai pelo mesmo IP: com o limite geral, a conta parava de carregar.
app.use("/budget", rateLimit({ windowMs: 60 * 1000, limit: 300, standardHeaders: true, legacyHeaders: false }), budgetRouter);

const limiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(limiter);

// Só booleanos: diz se cada integração tem chave, sem expor valor nenhum.
app.get("/health", (_req, res) => {
  res.json({ ok: true, flights: flightsConfigured, ai: aiConfigured });
});

// Só as rotas que mandam dados para a OpenAI. Aplicar o roteiro já aprovado (/ai/itinerary/apply)
// não chama a IA e continua livre.
const AI_ROUTES = ["/ai/chat", "/ai/suggest", "/ai/parse-expense", "/ai/itinerary/generate", "/ai/itinerary/edit"];
app.use(AI_ROUTES, requireAuth, requireAiConsent);

app.use("/flights", flightsRouter);
app.use("/places", placesRouter);
app.use("/trips", tripsRouter);
app.use("/ai/itinerary", itineraryRouter);
app.use("/ai", aiRouter);

app.use(errorHandler);

// Na Vercel o app roda como função serverless: ela importa o app exportado.
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`[server] listening on http://localhost:${PORT}`);
  });
}

export default app;
