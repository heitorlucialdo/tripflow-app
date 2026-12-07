const BASE_URL  = process.env.UPSTASH_REDIS_URL;
const TOKEN     = process.env.UPSTASH_REDIS_TOKEN;
const available = !!(BASE_URL && TOKEN);

async function redisCmd(cmd: unknown[]): Promise<unknown> {
  if (!available) return null;
  const res = await fetch(`${BASE_URL}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(cmd),
  });
  const json = await res.json() as { result: unknown };
  return json.result;
}

// Sem Upstash, guarda na memória do processo: some ao reiniciar, mas já poupa cota de API.
const MEMORY_MAX = 500;
const memory = new Map<string, { value: string; expiresAt: number }>();

export const redis = {
  available,
  async get(key: string): Promise<string | null> {
    if (!available) {
      const hit = memory.get(key);
      if (hit && hit.expiresAt > Date.now()) return hit.value;
      memory.delete(key);
      return null;
    }
    return (await redisCmd(["GET", key])) as string | null;
  },
  async set(key: string, value: string, ttlSeconds: number): Promise<void> {
    if (!available) {
      const oldest = memory.keys().next().value;
      if (memory.size >= MEMORY_MAX && oldest !== undefined) memory.delete(oldest);
      memory.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
      return;
    }
    await redisCmd(["SET", key, value, "EX", ttlSeconds]);
  },
};
