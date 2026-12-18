// Teste de carga: N pessoas logadas usando o app ao mesmo tempo, contra o projeto de TESTE.
// Sobe o simulador de IA/SerpApi e o servidor com backend/.env.loadtest, solta as pessoas aos poucos
// e mede cada ação. Cada pessoa repete o que o app faz: abre a viagem com as mesmas consultas,
// liga o tempo real como lib/watch-tables.ts e recarrega quando o grupo muda algo.
//
//   node loadtest/rodar.mjs                       (100 pessoas, 5 minutos, entrando em 60 s)
//   PESSOAS=20 MINUTOS=1 node loadtest/rodar.mjs  (ensaio curto)
import { createClient } from "@supabase/supabase-js";
import { spawn } from "node:child_process";
import { createWriteStream, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { BACKEND_DIR, ENV_FILE, USERS_FILE, loadConfig } from "./comum.mjs";

const cfg = loadConfig();
const salvo = JSON.parse(readFileSync(USERS_FILE, "utf8"));
if (salvo.projeto !== cfg.testRef) throw new Error("loadtest/.pessoas.json é de outro projeto. Rode criar-pessoas.mjs de novo.");

const PESSOAS = Math.min(Number(process.env.PESSOAS ?? salvo.pessoas.length), salvo.pessoas.length);
const MINUTOS = Number(process.env.MINUTOS ?? 5);
const SUBIDA_MS = Number(process.env.SUBIDA ?? 60) * 1000;
// Pausa entre uma ação e outra de cada pessoa: alguém mexendo no app de verdade, não um robô
const PAUSA_MS = [4000, 12000];

// Limites para o teste passar. IA e passagens incluem 1 a 3 s do serviço simulado.
const METAS = {
  "abrir viagem (tudo)": 2000,
  "votar": 1000,
  "lançar gasto": 1000,
  "servidor: saldo": 1500,
  "IA: ler gasto": 4500,
  "IA: conversa": 4500,
  "passagens": 4000,
  "tempo real: conectar": 3000,
  "tempo real: atraso do aviso": 2000,
};
const MAX_ERROS = 0.01;

const sleep = ms => new Promise(r => setTimeout(r, ms));
const rand = (min, max) => min + Math.random() * (max - min);
const pick = list => list[Math.floor(Math.random() * list.length)];
const hoje = () => new Date().toISOString().slice(0, 10);

// ---------- medidas ----------
const medidas = new Map();
function registrar(nome, ms, erro) {
  if (!medidas.has(nome)) medidas.set(nome, { tempos: [], erros: 0, motivos: {} });
  const m = medidas.get(nome);
  if (erro) { m.erros++; m.motivos[erro] = (m.motivos[erro] ?? 0) + 1; } else m.tempos.push(ms);
}
async function medir(nome, fn) {
  const t = performance.now();
  try {
    const r = await fn();
    registrar(nome, performance.now() - t, null);
    return r;
  } catch (e) {
    registrar(nome, performance.now() - t, String(e.codigo ?? e.message).slice(0, 80));
    return null;
  }
}
const percentil = (ordenado, p) => ordenado.length ? ordenado[Math.min(ordenado.length - 1, Math.ceil((p / 100) * ordenado.length) - 1)] : NaN;

// Erro do Supabase vira exceção para entrar na contagem
async function q(builder) {
  const { data, error, status } = await builder;
  if (error) throw Object.assign(new Error(error.message), { codigo: `${status ?? ""} ${error.code ?? error.message}`.trim() });
  return data;
}

async function api(p, caminho, init = {}) {
  const res = await fetch(cfg.API + caminho, {
    ...init,
    headers: {
      Authorization: `Bearer ${p.accessToken}`,
      "Content-Type": "application/json",
      // Cada celular tem o próprio IP; sem isto as 100 pessoas cairiam no mesmo limite por IP
      "X-Forwarded-For": p.ip,
    },
    signal: AbortSignal.timeout(60_000),
  });
  const texto = await res.text();
  if (!res.ok) throw Object.assign(new Error(texto.slice(0, 80)), { codigo: `HTTP ${res.status}` });
  return texto;
}

// ---------- processos de apoio ----------
const filhos = [];
const pastaResultados = path.join(BACKEND_DIR, "loadtest", "resultados");
mkdirSync(pastaResultados, { recursive: true });
const carimbo = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const logServidor = createWriteStream(path.join(pastaResultados, `servidor-${carimbo}.log`));
let errosServidor = 0;

function subir(nome, args, env) {
  const filho = spawn(process.execPath, args, { cwd: BACKEND_DIR, env, stdio: ["ignore", "pipe", "pipe"] });
  for (const s of [filho.stdout, filho.stderr]) {
    s.on("data", chunk => {
      logServidor.write(`[${nome}] ${chunk}`);
      if (nome === "servidor" && /error|erro/i.test(String(chunk))) errosServidor++;
    });
  }
  filho.on("exit", code => { if (!encerrando) process.stderr.write(`${nome} parou sozinho (código ${code})\n`); });
  filhos.push(filho);
}

let encerrando = false;
function encerrar() {
  encerrando = true;
  for (const f of filhos) f.kill("SIGTERM");
}
process.on("SIGINT", () => { encerrar(); process.exit(130); });

async function esperarServidor() {
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(`${cfg.API}/health`)).ok) return; } catch { /* ainda subindo */ }
    await sleep(500);
  }
  throw new Error("O servidor não respondeu em 30 s. Veja o log em loadtest/resultados.");
}

// ---------- sessões ----------
async function renovarSessoes(pessoas) {
  const anon = createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const validoAte = Date.now() / 1000 + (MINUTOS + 5) * 60;
  let renovadas = 0;
  for (const p of pessoas) {
    if (p.expiresAt > validoAte) continue;
    for (let tentativa = 1; ; tentativa++) {
      const { data, error } = await anon.auth.refreshSession({ refresh_token: p.refreshToken });
      if (!error) {
        Object.assign(p, { accessToken: data.session.access_token, refreshToken: data.session.refresh_token, expiresAt: data.session.expires_at });
        renovadas++;
        break;
      }
      if (error.status !== 429 || tentativa === 30) throw new Error(`renovar sessão de ${p.email}: ${error.message}`);
      await sleep(20_000);
    }
    // O token de renovação é de uso único: grava logo para não perder se algo cair no meio
    writeFileSync(USERS_FILE, JSON.stringify(salvo, null, 1), { mode: 0o600 });
  }
  if (renovadas) process.stdout.write(`${renovadas} sessões renovadas.\n`);
}

// ---------- o que cada pessoa faz ----------
const TRIP_COLUMNS = "id, name, origin, destination, start_date, end_date, origin_lat, origin_lng, destination_lat, destination_lng, lodging, hours_per_day, tier, created_by";
const eventos = { recebidos: 0, atrasos: [] };

async function abrirViagem(p) {
  const [, , roteiro] = await Promise.all([
    medir("ler viagens", () => q(p.sb.from("trips").select(TRIP_COLUMNS).order("start_date"))),
    medir("ler grupo", () => q(p.sb.from("trip_members").select("user_id, role, profiles(name, nickname, avatar_url, pix_key, deleted_at)").eq("trip_id", p.tripId))),
    medir("ler roteiro", () => q(p.sb.from("itinerary_items").select("*").eq("trip_id", p.tripId).order("day").order("position"))),
    medir("ler votos", () => q(p.sb.from("itinerary_votes").select("*").eq("trip_id", p.tripId))),
    medir("ler gastos", () => q(p.sb.from("expenses").select("*").eq("trip_id", p.tripId).order("date"))),
    medir("ler acertos", () => q(p.sb.from("settlements").select("*").eq("trip_id", p.tripId).order("created_at"))),
    medir("ler orçamento", () => q(p.sb.from("budget_items").select("*").eq("trip_id", p.tripId).order("created_at"))),
    medir("servidor: saldo", () => api(p, `/budget/balance?trip_id=${p.tripId}`)),
  ]);
  if (roteiro?.length) p.itens = roteiro.map(i => i.id);
  // Um único erro nas leituras acima já faz a tela abrir pela metade
  if (!roteiro) throw Object.assign(new Error("roteiro não carregou"), { codigo: "roteiro não carregou" });
}

// Igual ao watchTables do app: espera 100 ms o grupo assentar e recarrega uma vez
function aoMudar(p, tabela, payload) {
  eventos.recebidos++;
  const commit = Date.parse(payload.commit_timestamp);
  if (Number.isFinite(commit)) eventos.atrasos.push(Date.now() - commit);
  clearTimeout(p.recarga[tabela]);
  p.recarga[tabela] = setTimeout(() => {
    if (fim < Date.now()) return;
    if (tabela === "itinerary_votes") medir("recarregar votos", () => q(p.sb.from("itinerary_votes").select("*").eq("trip_id", p.tripId)));
    if (tabela === "expenses") {
      medir("recarregar gastos", () => q(p.sb.from("expenses").select("*").eq("trip_id", p.tripId).order("date")));
      medir("servidor: saldo", () => api(p, `/budget/balance?trip_id=${p.tripId}`));
    }
  }, 100);
}

function ligarTempoReal(p) {
  return new Promise((resolve, reject) => {
    let canal = p.sb.channel(`carga:${p.tripId}:${p.n}`);
    for (const tabela of ["itinerary_items", "itinerary_votes", "expenses", "settlements"]) {
      canal = canal.on("postgres_changes", { event: "*", schema: "public", table: tabela, filter: `trip_id=eq.${p.tripId}` }, payload => aoMudar(p, tabela, payload));
    }
    const limite = setTimeout(() => reject(Object.assign(new Error("sem resposta"), { codigo: "demorou mais de 15 s" })), 15_000);
    canal.subscribe((status, err) => {
      if (status === "SUBSCRIBED") { clearTimeout(limite); p.conectado = true; resolve(); }
      else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        clearTimeout(limite);
        if (p.conectado) { p.quedas++; return; }
        reject(Object.assign(new Error(err?.message ?? status), { codigo: status }));
      }
    });
  });
}

const ACOES = [
  [40, "votar", p => q(p.sb.from("itinerary_votes").upsert(
    { item_id: pick(p.itens), user_id: p.userId, trip_id: p.tripId, choice: pick(["vou", "nao_vou"]) },
    { onConflict: "item_id,user_id" },
  ))],
  [20, "abrir viagem (tudo)", p => abrirViagem(p)],
  [15, "lançar gasto", p => q(p.sb.from("expenses").insert({
    trip_id: p.tripId, description: "Gasto do teste de carga", amount: Math.round(rand(10, 300)),
    category: "Comida", paid_by: p.userId, participants: p.grupo, date: hoje(), created_by: p.userId,
  }))],
  [10, "IA: ler gasto", p => api(p, "/ai/parse-expense", { method: "POST", body: JSON.stringify({ trip_id: p.tripId, text: "paguei 120 no jantar" }) })],
  [8, "IA: conversa", async p => {
    const texto = await api(p, "/ai/chat", { method: "POST", body: JSON.stringify({ trip_id: p.tripId, messages: [{ role: "user", content: "O que tem para fazer amanhã?" }] }) });
    if (!texto.includes("[DONE]")) throw Object.assign(new Error(texto.slice(0, 80)), { codigo: "conversa sem fim" });
  }],
  [7, "passagens", p => api(p, `/flights/search?origin=CGB&destination=NVT&date=${hoje()}&passengers=2`)],
];
const PESO_TOTAL = ACOES.reduce((s, [peso]) => s + peso, 0);
function sortearAcao() {
  let r = Math.random() * PESO_TOTAL;
  for (const acao of ACOES) { r -= acao[0]; if (r <= 0) return acao; }
  return ACOES[0];
}

let fim = Infinity;

async function pessoa(p, atraso) {
  await sleep(atraso);
  p.sb = createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, { accessToken: async () => p.accessToken });
  p.recarga = {};
  p.quedas = 0;
  await medir("abrir viagem (tudo)", () => abrirViagem(p));
  await medir("tempo real: conectar", () => ligarTempoReal(p));
  while (Date.now() < fim) {
    await sleep(rand(...PAUSA_MS));
    if (Date.now() >= fim) break;
    const [, nome, fazer] = sortearAcao();
    if (!p.itens?.length && nome === "votar") continue;
    await medir(nome, () => fazer(p));
  }
}

// ---------- execução ----------
const pessoas = salvo.pessoas.slice(0, PESSOAS);
pessoas.forEach((p, i) => { p.ip = `10.${(i >> 8) & 255}.${i & 255}.1`; });
await renovarSessoes(pessoas);

const envFilho = { ...process.env, ...Object.fromEntries(Object.entries(cfg).filter(([, v]) => typeof v === "string")), DOTENV_CONFIG_PATH: ENV_FILE };
const portaMock = new URL(cfg.AI_BASE_URL ?? "http://localhost:4010").port || "4010";
subir("simulador", ["loadtest/mock-servicos.mjs"], { ...envFilho, MOCK_PORT: portaMock });
subir("servidor", [path.join(BACKEND_DIR, "node_modules", "tsx", "dist", "cli.mjs"), "src/index.ts"], envFilho);

try {
  await esperarServidor();
  process.stdout.write(`Servidor de teste no ar. Soltando ${PESSOAS} pessoas em ${SUBIDA_MS / 1000} s, por ${MINUTOS} min...\n`);
  const inicio = Date.now();
  fim = inicio + SUBIDA_MS + MINUTOS * 60_000;
  const progresso = setInterval(() => {
    const feitas = [...medidas.values()].reduce((s, m) => s + m.tempos.length + m.erros, 0);
    const erros = [...medidas.values()].reduce((s, m) => s + m.erros, 0);
    const online = pessoas.filter(p => p.conectado).length;
    process.stdout.write(`  ${Math.round((Date.now() - inicio) / 1000)} s: ${feitas} ações, ${erros} erros, ${online} pessoas no tempo real, ${eventos.recebidos} avisos recebidos\n`);
  }, 15_000);
  await Promise.all(pessoas.map((p, i) => pessoa(p, (SUBIDA_MS / PESSOAS) * i)));
  clearInterval(progresso);
  await sleep(1500);
  await Promise.all(pessoas.map(p => p.sb?.removeAllChannels()));
} finally {
  encerrar();
}

// ---------- relatório ----------
const ms = n => Number.isFinite(n) ? `${Math.round(n)} ms` : "-";
const linhas = [];
let total = 0, totalErros = 0;
const resultado = { quando: new Date().toISOString(), pessoas: PESSOAS, minutos: MINUTOS, acoes: {}, tempoReal: {}, metas: {} };

for (const [nome, m] of [...medidas.entries()].sort()) {
  const t = m.tempos.toSorted((a, b) => a - b);
  total += t.length + m.erros;
  totalErros += m.erros;
  const r = { total: t.length + m.erros, erros: m.erros, p50: percentil(t, 50), p95: percentil(t, 95), p99: percentil(t, 99), max: t.at(-1), motivos: m.motivos };
  resultado.acoes[nome] = r;
  linhas.push([nome, String(r.total), String(r.erros), ms(r.p50), ms(r.p95), ms(r.p99), ms(r.max)]);
}
const atrasos = eventos.atrasos.toSorted((a, b) => a - b);
resultado.tempoReal = {
  conectadas: pessoas.filter(p => p.conectado).length,
  quedas: pessoas.reduce((s, p) => s + (p.quedas ?? 0), 0),
  avisos: eventos.recebidos,
  atrasoP50: percentil(atrasos, 50),
  atrasoP95: percentil(atrasos, 95),
};
linhas.push(["tempo real: atraso do aviso", String(atrasos.length), "-", ms(resultado.tempoReal.atrasoP50), ms(resultado.tempoReal.atrasoP95), ms(percentil(atrasos, 99)), ms(atrasos.at(-1))]);

const cab = ["ação", "total", "erros", "p50", "p95", "p99", "máx"];
const larg = cab.map((c, i) => Math.max(c.length, ...linhas.map(l => l[i].length)));
const fmt = l => l.map((c, i) => (i === 0 ? c.padEnd(larg[i]) : c.padStart(larg[i]))).join("  ");
process.stdout.write(`\n${fmt(cab)}\n${larg.map(n => "-".repeat(n)).join("  ")}\n${linhas.map(fmt).join("\n")}\n\n`);

const falhas = [];
const taxaErro = total ? totalErros / total : 1;
if (taxaErro > MAX_ERROS) falhas.push(`erros em ${(taxaErro * 100).toFixed(2)}% das ações (limite ${MAX_ERROS * 100}%)`);
for (const [nome, limite] of Object.entries(METAS)) {
  const p95 = nome === "tempo real: atraso do aviso" ? resultado.tempoReal.atrasoP95 : resultado.acoes[nome]?.p95;
  resultado.metas[nome] = { limite, p95 };
  if (!(p95 <= limite)) falhas.push(`${nome}: p95 ${ms(p95)} (meta ${limite} ms)`);
}
if (resultado.tempoReal.conectadas < PESSOAS) falhas.push(`tempo real: só ${resultado.tempoReal.conectadas} de ${PESSOAS} conectaram`);
resultado.errosNoLogDoServidor = errosServidor;
resultado.passou = falhas.length === 0;
resultado.falhas = falhas;

const arquivo = path.join(pastaResultados, `carga-${carimbo}.json`);
writeFileSync(arquivo, JSON.stringify(resultado, null, 2));
process.stdout.write(`Tempo real: ${resultado.tempoReal.conectadas} de ${PESSOAS} conectadas, ${resultado.tempoReal.quedas} quedas, ${eventos.recebidos} avisos.\n`);
process.stdout.write(`Linhas com erro no log do servidor: ${errosServidor}.\n`);
process.stdout.write(resultado.passou ? "\nPASSOU em todas as metas.\n" : `\nNÃO PASSOU:\n${falhas.map(f => `  - ${f}`).join("\n")}\n`);
process.stdout.write(`Resultado salvo em ${path.relative(BACKEND_DIR, arquivo)}\n`);
process.exit(resultado.passou ? 0 : 1);
