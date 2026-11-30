import { useEffect, useRef, useState } from "react";
import { Sheet } from "../Sheet/Sheet";
import { applyItineraryOps, editItinerary, type ItineraryOp, type PlaceCandidate } from "../../lib/api";
import { Composer } from "../Voz/Composer";
import { formatDay, tripDays, type Trip } from "../../lib/trip-context";
import { loadCandidates } from "../EstiloRoteiro/EstiloRoteiro";
import styles from "./AssistenteRoteiro.module.css";

interface Msg {
  id: number;
  from: "user" | "ai";
  text: string;
  image?: string;
  ops?: ItineraryOp[];
  applied?: boolean;
}

const OP_LABEL: Record<ItineraryOp["type"], string> = { adicionar: "Adicionar", trocar: "Trocar", remover: "Remover" };

const SUGGESTIONS = [
  "Coloca um pôr do sol na praia no dia 2",
  "Troca o jantar do primeiro dia por algo mais barato",
  "Adiciona uma balada no sábado",
];

export function AssistenteRoteiro({ trip, onClose }: { trip: Trip; onClose: () => void }) {
  const [msgs, setMsgs]         = useState<Msg[]>([
    { id: 0, from: "ai", text: `Me diz o que mudar no roteiro de ${trip.destination}. Pode escrever, mandar áudio ou foto de um lugar, cardápio ou anúncio de passeio.` },
  ]);
  const [busy, setBusy]         = useState(false);
  const [live, setLive]         = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const days    = tripDays(trip);
  const candidatesRef = useRef<Promise<PlaceCandidate[]> | null>(null);

  // Busca lugares reais em segundo plano; a conversa não espera mais que 3 s por eles
  useEffect(() => { candidatesRef.current = loadCandidates(trip, () => {}); }, [trip]);

  const push = (m: Omit<Msg, "id">) => {
    setMsgs(prev => [...prev, { ...m, id: prev.length }]);
    requestAnimationFrame(() => listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" }));
  };

  useEffect(() => {
    requestAnimationFrame(() => listRef.current?.scrollTo({ top: listRef.current.scrollHeight }));
  }, [live]);

  async function send(input: string, img?: string) {
    const body = input.trim();
    if ((!body && !img) || busy) return;
    push({ from: "user", text: body || "Encaixa isso no roteiro", image: img });
    setBusy(true);
    try {
      const candidates = await Promise.race([
        candidatesRef.current ?? Promise.resolve([]),
        new Promise<PlaceCandidate[]>(r => setTimeout(() => r([]), 3000)),
      ]);
      const res = await editItinerary(trip.id, { text: body || undefined, image: img, candidates });
      push({ from: "ai", text: res.reply || (res.ops.length ? "Olha a proposta:" : "Não encontrei o que mudar."), ops: res.ops });
    } catch (err) {
      push({ from: "ai", text: err instanceof Error ? err.message : "Não consegui responder agora." });
    } finally {
      setBusy(false);
    }
  }

  async function apply(m: Msg) {
    if (!m.ops?.length) return;
    setBusy(true);
    try {
      await applyItineraryOps(trip.id, m.ops);
      setMsgs(prev => prev.map(x => (x.id === m.id ? { ...x, applied: true } : x)));
      push({ from: "ai", text: "Pronto, roteiro atualizado para todo o grupo." });
    } catch (err) {
      push({ from: "ai", text: err instanceof Error ? err.message : "Não consegui aplicar." });
    } finally {
      setBusy(false);
    }
  }

  const dayLabel = (d: string) => `Dia ${days.indexOf(d) + 1} · ${formatDay(d)}`;

  return (
    <Sheet title="Ajustar roteiro com IA" onClose={onClose}>
      <div className={styles.chat} ref={listRef}>
        {msgs.map(m => (
          <div key={m.id} className={m.from === "user" ? styles.user : styles.ai}>
            {m.image && <img src={m.image} alt="Foto enviada" className={styles.photo} />}
            <p>{m.text}</p>
            {m.ops && m.ops.length > 0 && (
              <div className={styles.ops}>
                {m.ops.map((op, i) => (
                  <div key={i} className={styles.op} data-type={op.type}>
                    <span className={styles.opType}>{OP_LABEL[op.type]}</span>
                    <strong>{op.item.title}</strong>
                    <small>{dayLabel(op.item.day)}{op.item.startTime ? ` · ${op.item.startTime}` : ""}</small>
                  </div>
                ))}
                <button className={styles.apply} onClick={() => apply(m)} disabled={busy || m.applied}>
                  {m.applied ? "Aplicado" : "Aplicar no roteiro"}
                </button>
              </div>
            )}
          </div>
        ))}
        {live !== null && <div className={styles.liveMsg} aria-live="polite"><p>{live || "Ouvindo..."}</p></div>}
        {busy && <div className={styles.ai}><p className={styles.typing}><span /><span /><span /></p></div>}
      </div>

      {msgs.length === 1 && live === null && (
        <div className={styles.suggestions}>
          {SUGGESTIONS.map(s => <button key={s} onClick={() => send(s)} disabled={busy}>{s}</button>)}
        </div>
      )}

      <Composer onSend={send} onLive={setLive} busy={busy} allowPhoto placeholder="Ex.: quero um passeio de barco" />
    </Sheet>
  );
}
