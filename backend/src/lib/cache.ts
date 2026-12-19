import { prisma } from "./prisma.js";

const BASE_URL  = process.env.UPSTASH_REDIS_URL;
const TOKEN     = process.env.UPSTASH_REDIS_TOKEN;
const upstash   = !!(BASE_URL && TOKEN);

async function redisCmd(cmd: unknown[]): Promise<unknown> {
  const res = await fetch(`${BASE_URL}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(cmd),
  });
  const json = await res.json() as { result: unknown };
  return json.result;
}

// Na frente de tudo, a memória do processo: evita ir ao banco duas vezes seguidas pela mesma chave.
const MEMORY_MAX = 500;
const memory = new Map<string, { value: string; expiresAt: number }>();

function remember(key: string, value: string, ttlSeconds: number) {
  const oldest = memory.keys().next().value;
  if (memory.size >= MEMORY_MAX && oldest !== undefined) memory.delete(oldest);
  memory.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
}

// Sem Upstash, o cache compartilhado é a tabela search_cache (migração 028). Se ela ainda não
// existir, o erro não pode derrubar a busca: fica só a memória, como antes.
async function dbGet(key: string): Promise<string | null> {
  try {
    const rows = await prisma.$queryRaw<{ value: string }[]>`
      SELECT value FROM search_cache WHERE key = ${key} AND expires_at > now()`;
    return rows[0]?.value ?? null;
  } catch (err) {
    console.error("[cache]", err instanceof Error ? err.message.split("\n").at(-1) : "falha ao ler");
    return null;
  }
}

async function dbSet(key: string, value: string, ttlSeconds: number): Promise<void> {
  try {
    await prisma.$executeRaw`
      INSERT INTO search_cache (key, value, expires_at)
      VALUES (${key}, ${value}, now() + make_interval(secs => ${ttlSeconds}))
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, expires_at = EXCLUDED.expires_at`;
    // Limpeza de vez em quando, sem precisar de agendador
    if (Math.random() < 0.02) await prisma.$executeRaw`DELETE FROM search_cache WHERE expires_at < now()`;
  } catch (err) {
    console.error("[cache]", err instanceof Error ? err.message.split("\n").at(-1) : "falha ao gravar");
  }
}

export const cache = {
  async get(key: string): Promise<string | null> {
    const hit = memory.get(key);
    if (hit && hit.expiresAt > Date.now()) return hit.value;
    memory.delete(key);
    const value = upstash ? (await redisCmd(["GET", key])) as string | null : await dbGet(key);
    if (value !== null) remember(key, value, 60);
    return value;
  },
  async set(key: string, value: string, ttlSeconds: number): Promise<void> {
    remember(key, value, ttlSeconds);
    if (upstash) await redisCmd(["SET", key, value, "EX", ttlSeconds]);
    else await dbSet(key, value, ttlSeconds);
  },
};
