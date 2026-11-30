import { useEffect, useRef, useState } from "react";
import { Sheet } from "../Sheet/Sheet";
import sheet from "../Sheet/Sheet.module.css";
import styles from "./Assistente.module.css";
import { useTrip } from "../../hooks/useTrip";
import type { Trip } from "../../lib/trip-context";
import { sendChat, ApiError, type ChatMessage } from "../../lib/api";
import { AssistenteRoteiro } from "../AssistenteRoteiro/AssistenteRoteiro";
import { Composer } from "../Voz/Composer";

export type AssistantMode = "chat" | "roteiro";

const TOOL_LABEL: Record<string, string> = {
  registrar_gasto:        "Registrou um gasto",
  resumo_gastos:          "Consultou os gastos",
  ver_roteiro:            "Consultou o roteiro",
  adicionar_item_roteiro: "Adicionou ao roteiro",
};

const STARTERS = [
  "Quanto cada um deve até agora?",
  "O que temos no roteiro de amanhã?",
  "Sugira um restaurante perto do nosso hotel",
];

// O chat mostra texto puro; alguns modelos insistem em Markdown mesmo pedindo que não.
function plainText(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/__(.+?)__/g, "$1")
    .replace(/^\s*[*-]\s+/gm, "• ")
    .replace(/^#{1,6}\s+/gm, "");
}

function unavailableMessage(err: unknown): string {
  if (err instanceof ApiError && err.status === 503) return "A IA não está configurada no servidor ainda.";
  return err instanceof Error ? err.message : "Algo deu errado. Tente de novo.";
}

interface Props {
  initialMode?: AssistantMode;
  onClose: () => void;
  onOpenViagens: () => void;
}

export function Assistente({ initialMode = "roteiro", onClose, onOpenViagens }: Props) {
  const { activeTrip } = useTrip();
  const [mode, setMode] = useState<AssistantMode>(initialMode);

  if (!activeTrip) {
    return (
      <Sheet title="Assistente" onClose={onClose}>
        <div className={sheet.section}>
          <p className={sheet.hint}>
            O assistente trabalha com os dados reais do grupo: gastos, saldos e roteiro.
            Crie uma viagem ou entre numa pelo convite para usar.
          </p>
          <button className={sheet.primaryBtn} onClick={() => { onClose(); onOpenViagens(); }}>
            Minhas viagens
          </button>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet title="Assistente" onClose={onClose}>
      <div className="segmented" role="tablist" aria-label="Modo do assistente">
        <button role="tab" aria-selected={mode === "roteiro"} onClick={() => setMode("roteiro")}>Mudar roteiro</button>
        <button role="tab" aria-selected={mode === "chat"} onClick={() => setMode("chat")}>Perguntar</button>
      </div>
      {mode === "chat" ? <Chat trip={activeTrip} /> : <AssistenteRoteiro key={activeTrip.id} trip={activeTrip} />}
    </Sheet>
  );
}

// ─── Conversa ─────────────────────────────────────────────────────────────────

interface Bubble extends ChatMessage {
  actions?: string[];
}

function Chat({ trip }: { trip: Trip }) {
  const [messages, setMessages] = useState<Bubble[]>([]);
  const [live, setLive]         = useState<string | null>(null);
  const [busy, setBusy]         = useState(false);
  const [error, setError]       = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [messages, busy, live]);

  async function send(text: string) {
    const content = text.trim();
    if (!content || busy) return;
    setError(null);
    const history: Bubble[] = [...messages, { role: "user", content }];
    setMessages(history);
    setBusy(true);

    const actions: string[] = [];
    let reply = "";
    try {
      // Só as 20 últimas mensagens vão para o servidor; o resto fica só na tela.
      await sendChat(trip.id, history.slice(-20).map(({ role, content: c }) => ({ role, content: c })), ev => {
        if (ev.tool) actions.push(TOOL_LABEL[ev.tool] ?? ev.tool);
        if (ev.text) reply = ev.text;
        if (ev.error) throw new Error(ev.error);
      });
      setMessages([...history, { role: "assistant", content: reply || "Sem resposta.", actions }]);
    } catch (err) {
      setError(unavailableMessage(err));
      setMessages(history);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.chat}>
      <div className={styles.log} aria-live="polite">
        {messages.length === 0 && live === null && (
          <div className={styles.empty}>
            <p className={sheet.hint}>Pergunte sobre gastos, saldos, roteiro ou o destino. Exemplos:</p>
            {STARTERS.map(s => (
              <button key={s} className={styles.starter} onClick={() => send(s)}>{s}</button>
            ))}
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={m.role === "user" ? styles.userMsg : styles.botMsg}>
            {m.actions && m.actions.length > 0 && (
              <span className={styles.actions}>{[...new Set(m.actions)].join(" · ")}</span>
            )}
            <p>{m.role === "assistant" ? plainText(m.content) : m.content}</p>
          </div>
        ))}
        {live !== null && <div className={styles.liveMsg}><p>{live || "Ouvindo..."}</p></div>}
        {busy && <div className={styles.botMsg}><p className={styles.typing}>Pensando...</p></div>}
        <div ref={endRef} />
      </div>

      {error && <p className={sheet.error} role="alert">{error}</p>}

      <Composer onSend={send} onLive={setLive} busy={busy} maxLength={2000} placeholder="Pergunte ou fale" />
    </div>
  );
}
