// Cria no projeto de TESTE as pessoas do teste de carga: contas, grupos de viagem com roteiro,
// e o consentimento da IA. Faz login de cada uma e guarda as sessões em loadtest/.pessoas.json.
//
//   node loadtest/criar-pessoas.mjs            (100 pessoas em grupos de 5)
//   PESSOAS=50 GRUPO=4 node loadtest/criar-pessoas.mjs
import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";
import { USERS_FILE, loadConfig } from "./comum.mjs";

const cfg = loadConfig();
const TOTAL = Number(process.env.PESSOAS ?? 100);
const GRUPO = Number(process.env.GRUPO ?? 5);
const DIAS = 5;
const PASSEIOS_POR_DIA = 6;
const DOMINIO = "carga.tripflow.test";

if (existsSync(USERS_FILE)) {
  throw new Error("loadtest/.pessoas.json já existe: as pessoas já foram criadas. Para recriar, apague o arquivo e use um projeto de teste novo.");
}

const admin = createClient(cfg.SUPABASE_URL, cfg.SUPABASE_SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const anon = createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });

const sleep = ms => new Promise(r => setTimeout(r, ms));
const must = (res, what) => { if (res.error) throw new Error(`${what}: ${res.error.message}`); return res.data; };
const day = offset => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

// O Auth limita logins por IP; quando recusa, espera e tenta de novo
async function signIn(email, password) {
  for (let tentativa = 1; ; tentativa++) {
    const { data, error } = await anon.auth.signInWithPassword({ email, password });
    if (!error) return data.session;
    if (error.status !== 429 || tentativa === 30) throw new Error(`login de ${email}: ${error.message}`);
    process.stdout.write(`  limite de login do Supabase, esperando 20 s (tentativa ${tentativa})\n`);
    await sleep(20_000);
  }
}

const pessoas = [];
process.stdout.write(`Criando ${TOTAL} contas no projeto de teste ${cfg.testRef}...\n`);
for (let i = 1; i <= TOTAL; i++) {
  const n = String(i).padStart(3, "0");
  const email = `pessoa-${n}@${DOMINIO}`;
  const password = randomBytes(18).toString("base64url");
  const { user } = must(await admin.auth.admin.createUser({
    email, password, email_confirm: true, user_metadata: { full_name: `Pessoa ${n}` },
  }), `conta ${email}`);
  pessoas.push({ n, email, password, userId: user.id });
  if (i % 20 === 0) process.stdout.write(`  ${i} contas\n`);
}

process.stdout.write(`Montando ${Math.ceil(TOTAL / GRUPO)} viagens de ${GRUPO} pessoas...\n`);
for (let g = 0; g * GRUPO < TOTAL; g++) {
  const membros = pessoas.slice(g * GRUPO, (g + 1) * GRUPO);
  const [dona] = membros;
  const trip = must(await admin.from("trips").insert({
    name: `Viagem de teste ${g + 1}`, origin: "Cuiabá", destination: "Navegantes",
    origin_iata: "CGB", destination_iata: "NVT",
    origin_lat: -15.6, origin_lng: -56.1, destination_lat: -26.9, destination_lng: -48.65,
    start_date: day(10), end_date: day(10 + DIAS - 1), created_by: dona.userId, hours_per_day: 8, tier: "medio",
  }).select("id").single(), "viagem");

  must(await admin.from("trip_members").insert(membros.map((m, k) => ({
    trip_id: trip.id, user_id: m.userId, role: k === 0 ? "admin" : "member",
  }))), "membros");

  const itens = [];
  for (let d = 0; d < DIAS; d++) {
    for (let p = 0; p < PASSEIOS_POR_DIA; p++) {
      itens.push({
        trip_id: trip.id, day: day(10 + d), position: p, title: `Passeio ${d + 1}.${p + 1}`,
        start_time: `${String(8 + p * 2).padStart(2, "0")}:00`, category: "passeio", cost_level: 1,
        lat: -26.9 + p * 0.01, lng: -48.65 + d * 0.01, created_by: dona.userId,
      });
    }
  }
  must(await admin.from("itinerary_items").insert(itens), "roteiro");

  for (const m of membros) { m.tripId = trip.id; m.grupo = membros.map(x => x.userId); }
}

const versao = new Date().toISOString().slice(0, 10);
must(await admin.from("consents").insert(pessoas.flatMap(p => [
  { user_id: p.userId, kind: "terms", version: versao, granted: true },
  { user_id: p.userId, kind: "ai", version: versao, granted: true },
])), "consentimentos");

process.stdout.write("Fazendo login de cada pessoa (o Supabase limita logins por minuto, pode demorar)...\n");
for (const [i, p] of pessoas.entries()) {
  const s = await signIn(p.email, p.password);
  Object.assign(p, { accessToken: s.access_token, refreshToken: s.refresh_token, expiresAt: s.expires_at });
  writeFileSync(USERS_FILE, JSON.stringify({ projeto: cfg.testRef, pessoas }, null, 1), { mode: 0o600 });
  if ((i + 1) % 20 === 0) process.stdout.write(`  ${i + 1} logadas\n`);
}

process.stdout.write(`Pronto: ${TOTAL} pessoas em ${Math.ceil(TOTAL / GRUPO)} viagens. Sessões em loadtest/.pessoas.json (fora do git).\n`);
