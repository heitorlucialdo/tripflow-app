import { supabase } from "./supabase";
import { onTableWrite } from "./table-writes";

// Um roteiro novo mexe em dezenas de linhas de uma vez: espera assentar e recarrega uma vez só
const SETTLE_MS = 100;

// Avisa quando vale recarregar os dados da viagem. O tempo real sozinho não basta: no celular a
// conexão cai sem aviso, e o voto ou gasto da própria pessoa não aparecia na tela.
export function watchTables(tables: string[], tripId: string, onChange: () => void, wait = SETTLE_MS): () => void {
  let timer = 0;
  const soon = () => { window.clearTimeout(timer); timer = window.setTimeout(onChange, wait); };
  const onVisible = () => { if (document.visibilityState === "visible") soon(); };

  const offWrites = onTableWrite(table => { if (table === null || tables.includes(table)) soon(); });
  window.addEventListener("online", soon);
  document.addEventListener("visibilitychange", onVisible);

  // Nome único por execução: o Supabase reaproveita um canal de mesmo nome
  // ainda fechando e recusa novos listeners nele.
  let channel = supabase.channel(`${tables.join(",")}:${tripId}:${Math.random().toString(36).slice(2)}`);
  for (const table of tables) {
    channel = channel.on("postgres_changes", { event: "*", schema: "public", table, filter: `trip_id=eq.${tripId}` }, soon);
  }
  let connectedOnce = false;
  channel.subscribe(status => {
    if (status !== "SUBSCRIBED") return;
    // Reconectou: o que o grupo mudou enquanto a conexão estava caída não chega de novo
    if (connectedOnce) soon();
    connectedOnce = true;
  });

  return () => {
    window.clearTimeout(timer);
    offWrites();
    window.removeEventListener("online", soon);
    document.removeEventListener("visibilitychange", onVisible);
    supabase.removeChannel(channel);
  };
}
