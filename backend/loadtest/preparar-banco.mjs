// Copia a ESTRUTURA do banco de produção (sem nenhum dado) para o projeto de teste:
// tabelas, RLS, funções, permissões por coluna, gatilhos de auth.users e as tabelas do tempo real.
// No banco de produção só lê (pg_dump --schema-only).
//
//   node loadtest/preparar-banco.mjs
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { BACKEND_DIR, loadConfig, sessionUrl } from "./comum.mjs";

const cfg = loadConfig();
const prodEnv = readFileSync(path.join(BACKEND_DIR, ".env"), "utf8").match(/^DATABASE_URL=(.*)$/m)?.[1]?.trim();
if (!prodEnv) throw new Error("Não achei DATABASE_URL em backend/.env.");
const PROD = sessionUrl(prodEnv);
const TEST = sessionUrl(cfg.DATABASE_URL);

function run(cmd, args, input) {
  const r = spawnSync(cmd, args, { input, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`${cmd} falhou:\n${r.stderr}`);
  return r.stdout;
}
const psql = (url, sql) => run("psql", [url, "-X", "-A", "-t", "-v", "ON_ERROR_STOP=1", "-c", sql]).trim();

if (psql(TEST, "select to_regclass('public.trips') is not null") === "t") {
  throw new Error("O banco de teste já tem as tabelas. Para recomeçar, crie outro projeto de teste.");
}

process.stdout.write("Lendo a estrutura do banco de produção (sem dados)...\n");
let schema = run("pg_dump", [PROD, "--schema-only", "--schema=public", "--no-owner", "--no-comments"]);
// O projeto novo já tem o schema public
schema = schema.replace(/^CREATE SCHEMA public;$/m, "");

const authTriggers = psql(PROD, `
  select string_agg(pg_get_triggerdef(t.oid) || ';', E'\\n')
  from pg_trigger t where t.tgrelid = 'auth.users'::regclass and not t.tgisinternal`);
const realtime = psql(PROD, `
  select string_agg('public.' || quote_ident(tablename), ', ')
  from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public'`);

const extra = [
  authTriggers,
  realtime ? `ALTER PUBLICATION supabase_realtime ADD TABLE ${realtime};` : "",
].join("\n");

const outDir = path.join(BACKEND_DIR, "loadtest", "resultados");
mkdirSync(outDir, { recursive: true });
const file = path.join(outDir, "estrutura.sql");
writeFileSync(file, `BEGIN;\n${schema}\n${extra}\nCOMMIT;\n`);

process.stdout.write(`Aplicando no projeto de teste ${cfg.testRef}...\n`);
run("psql", [TEST, "-X", "-q", "-v", "ON_ERROR_STOP=1", "-f", file]);

const tables = psql(TEST, "select count(*) from pg_tables where schemaname = 'public'");
const rls = psql(TEST, "select count(*) from pg_tables where schemaname = 'public' and rowsecurity");
process.stdout.write(`Pronto: ${tables} tabelas, ${rls} com RLS, tempo real em ${realtime.split(",").length} tabelas.\n`);
