import { useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { Icon } from "../Icon";
import { parseExpense, type ExpenseDraft } from "../../lib/api";
import { imageToDataUrl } from "../../lib/media";
import { useVoiceInput } from "../../hooks/useVoiceInput";
import { VoicePanel } from "../Voz/VoicePanel";
import styles from "./LancamentoRapido.module.css";

// No iPhone o mesmo botão oferece câmera e galeria. No Android o app instalado só abre uma das
// duas: com capture vai direto para a câmera (e pede a permissão nessa hora), sem capture vai para a galeria.
const SPLIT_CAMERA = Capacitor.getPlatform() === "android";

interface Props {
  tripId: string;
  onDraft: (draft: ExpenseDraft) => void;
}

export function LancamentoRapido({ tripId, onDraft }: Props) {
  const [text, setText]           = useState("");
  const [busy, setBusy]           = useState(false);
  const [error, setError]         = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  async function send(input: { text?: string; image?: string }) {
    setBusy(true); setError(null);
    try {
      onDraft(await parseExpense(tripId, input));
      setText("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não consegui interpretar.");
    } finally {
      setBusy(false);
    }
  }

  const voice = useVoiceInput(said => { setText(said); send({ text: said }); });

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const image = await imageToDataUrl(file);
      await send({ image, text: text.trim() || undefined });
    } catch {
      setError("Não consegui abrir essa foto.");
    }
  }

  return (
    <div className={styles.box}>
      <div className={styles.header}>
        <Icon name="sparkle" size={18} />
        <span>Lançamento rápido</span>
      </div>
      <form
        className={styles.row}
        onSubmit={e => { e.preventDefault(); if (text.trim()) send({ text: text.trim() }); }}
      >
        <input
          className={styles.input}
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder={'Ex.: "paguei 240 no jantar, menos o Paulo"'}
          maxLength={1000}
          disabled={busy}
          aria-label="Descreva o gasto"
        />
        {voice.supported && (
          <button type="button" className={styles.iconBtn} onClick={voice.start} disabled={busy || voice.listening} aria-label="Falar o gasto">
            <Icon name="mic" size={20} />
          </button>
        )}
        <button type="button" className={styles.iconBtn} onClick={() => fileRef.current?.click()}
          disabled={busy} aria-label={SPLIT_CAMERA ? "Fotografar a nota" : "Enviar foto da nota"}>
          <Icon name="camera" size={20} />
        </button>
        {SPLIT_CAMERA && (
          <button type="button" className={styles.iconBtn} onClick={() => galleryRef.current?.click()}
            disabled={busy} aria-label="Escolher foto da nota na galeria">
            <Icon name="film" size={20} />
          </button>
        )}
        <input ref={fileRef} type="file" accept="image/*" capture={SPLIT_CAMERA ? "environment" : undefined} hidden onChange={onFile} />
        {SPLIT_CAMERA && <input ref={galleryRef} type="file" accept="image/*" hidden onChange={onFile} />}
      </form>
      {voice.listening && <VoicePanel voice={voice} showTranscript />}
      <p className={styles.hint}>
        {busy ? "Lendo o gasto..." : "Escreva, fale ou mande a foto da nota. Você confere antes de salvar."}
      </p>
      {(error || voice.error) && <p className={styles.error}>{error || voice.error}</p>}
    </div>
  );
}
