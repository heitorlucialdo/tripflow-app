import { useEffect, useRef, useState } from "react";
import { Icon } from "../Icon";
import { imageToDataUrl } from "../../lib/media";
import { useVoiceInput } from "../../hooks/useVoiceInput";
import { VoicePanel } from "./VoicePanel";
import styles from "./Voz.module.css";

interface Props {
  onSend: (text: string, image?: string) => void;
  // Texto sendo falado agora (null fora da gravação), para o chat mostrar ao vivo
  onLive?: (text: string | null) => void;
  busy: boolean;
  placeholder: string;
  allowPhoto?: boolean;
  maxLength?: number;
}

export function Composer({ onSend, onLive, busy, placeholder, allowPhoto = false, maxLength = 1000 }: Props) {
  const [text, setText]   = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  function submit(value: string) {
    const body = value.trim().slice(0, maxLength);
    if ((!body && !image) || busy) return;
    onSend(body, image ?? undefined);
    setText("");
    setImage(null);
  }

  const voice = useVoiceInput(said => submit(`${text} ${said}`));

  useEffect(() => {
    onLive?.(voice.listening ? voice.transcript : null);
  }, [voice.listening, voice.transcript, onLive]);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    try { setImage(await imageToDataUrl(file)); } catch { setError("Não consegui abrir essa foto."); }
  }

  const showMic = voice.supported && !text.trim() && !image;

  return (
    <div className={styles.composerWrap}>
      {image && (
        <div className={styles.preview}>
          <img src={image} alt="Foto para enviar" />
          <button type="button" onClick={() => setImage(null)} aria-label="Remover foto"><Icon name="close" size={14} /></button>
        </div>
      )}
      {(error || voice.error) && <p className={styles.error} role="alert">{error || voice.error}</p>}
      {voice.listening ? (
        <VoicePanel voice={voice} />
      ) : (
        <form className={styles.bar} onSubmit={e => { e.preventDefault(); submit(text); }}>
          {allowPhoto && (
            <button type="button" className={styles.icon} onClick={() => fileRef.current?.click()} disabled={busy} aria-label="Enviar foto">
              <Icon name="camera" size={22} />
            </button>
          )}
          <input className={styles.input} value={text} onChange={e => setText(e.target.value)} maxLength={maxLength}
            placeholder={placeholder} aria-label="Mensagem" autoComplete="off" />
          {showMic ? (
            <button type="button" className={`${styles.send} ${styles.mic}`} onClick={voice.start} disabled={busy} aria-label="Falar">
              <Icon name="mic" size={22} />
            </button>
          ) : (
            <button type="submit" className={styles.send} disabled={busy || (!text.trim() && !image)} aria-label="Enviar">
              <Icon name="up" size={22} />
            </button>
          )}
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={onFile} />
        </form>
      )}
    </div>
  );
}
