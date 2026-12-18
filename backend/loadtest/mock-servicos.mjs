// Finge ser a OpenAI e a SerpApi no teste de carga: o servidor fala com isto em vez de gastar
// tokens e buscas de verdade. A demora imita o serviço real, que é o que segura a conexão aberta.
//
//   node loadtest/mock-servicos.mjs            (porta 4010)
//   AI_BASE_URL=http://localhost:4010/v1  SERPAPI_URL=http://localhost:4010/search.json
import http from "node:http";

const PORT = Number(process.env.MOCK_PORT ?? 4010);
// Tempo de resposta típico em 17/12/2026: chat da OpenAI 1 a 3 s, SerpApi 1 a 2 s
const AI_MS = [1000, 3000];
const SERP_MS = [800, 2000];

const wait = ([min, max]) => new Promise(r => setTimeout(r, min + Math.random() * (max - min)));

const json = (res, status, body) => {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
};

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", chunk => { data += chunk; });
    req.on("end", () => { try { resolve(data ? JSON.parse(data) : {}); } catch (e) { reject(e); } });
    req.on("error", reject);
  });
}

// Respostas no formato que cada rota valida; o conteúdo não importa para a carga
const RESPOSTAS = {
  gasto: { descricao: "Jantar simulado", valor: 120, categoria: "Comida", pago_por: "", participantes: [], data: "" },
};

function completion(content) {
  return {
    id: `simulado-${Date.now()}`,
    object: "chat.completion",
    created: Math.floor(Date.now() / 1000),
    model: "simulado",
    choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content } }],
    usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 },
  };
}

let atendidos = 0;

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", `http://localhost:${PORT}`);

    if (req.method === "POST" && url.pathname === "/v1/chat/completions") {
      const body = await readBody(req);
      await wait(AI_MS);
      atendidos++;
      const schema = body.response_format?.json_schema?.name;
      if (schema && !RESPOSTAS[schema]) { json(res, 400, { error: { message: `Formato ${schema} não simulado` } }); return; }
      const content = schema ? JSON.stringify(RESPOSTAS[schema]) : "Resposta simulada do teste de carga.";
      json(res, 200, completion(content));
      return;
    }

    if (req.method === "GET" && url.pathname === "/search.json") {
      await wait(SERP_MS);
      atendidos++;
      // Lista vazia é uma resposta válida para passagens e lugares
      json(res, 200, url.searchParams.get("engine") === "google_flights"
        ? { best_flights: [], other_flights: [] }
        : { local_results: [] });
      return;
    }

    json(res, 404, { error: { message: "rota não simulada" } });
  } catch {
    json(res, 500, { error: { message: "erro no simulador" } });
  }
});

server.listen(PORT, () => {
  process.stdout.write(`Simulador de IA e SerpApi em http://localhost:${PORT}\n`);
});
setInterval(() => process.stdout.write(`  respostas simuladas: ${atendidos}\n`), 30_000).unref();
