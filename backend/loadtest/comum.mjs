// Configuração e trava de segurança compartilhadas pelos scripts do teste de carga.
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

export const BACKEND_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const ENV_FILE = path.join(BACKEND_DIR, ".env.loadtest");
// Senhas e sessões das pessoas de teste: fora do git (.env* não, então nome próprio no .gitignore)
export const USERS_FILE = path.join(BACKEND_DIR, "loadtest", ".pessoas.json");

function parseEnv(file) {
  const out = {};
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return out;
}

const refOf = url => url?.match(/https:\/\/([a-z0-9]+)\.supabase\.co/)?.[1] ?? null;

export function loadConfig() {
  if (!existsSync(ENV_FILE)) {
    throw new Error("Falta backend/.env.loadtest. Copie loadtest/env.loadtest.exemplo e preencha com o projeto de TESTE.");
  }
  const env = parseEnv(ENV_FILE);
  for (const k of ["SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_KEY", "DATABASE_URL", "PORT"]) {
    if (!env[k]) throw new Error(`Preencha ${k} em backend/.env.loadtest.`);
  }

  // A trava: o teste cria 100 contas e milhares de linhas. Nunca no banco de verdade.
  const prodFile = path.join(BACKEND_DIR, ".env");
  const prodRef = existsSync(prodFile) ? refOf(parseEnv(prodFile).SUPABASE_URL) : null;
  const testRef = refOf(env.SUPABASE_URL);
  if (!testRef) throw new Error("SUPABASE_URL do teste não parece um endereço do Supabase.");
  if (!prodRef) throw new Error("Não achei o SUPABASE_URL de produção em backend/.env para comparar. Parei por segurança.");
  if (testRef === prodRef || env.DATABASE_URL.includes(prodRef) || env.SUPABASE_SERVICE_KEY.includes(prodRef)) {
    throw new Error("backend/.env.loadtest aponta para o projeto de PRODUÇÃO. Parei sem fazer nada.");
  }
  return { ...env, testRef, prodRef, API: `http://localhost:${env.PORT}` };
}

// Session pooler na 5432: o transaction pooler (6543) não aceita pg_dump nem restore
export const sessionUrl = url => url.replace(/[?&]pgbouncer=true/, "").replace(/[?&]connection_limit=\d+/, "").replace(":6543/", ":5432/");
