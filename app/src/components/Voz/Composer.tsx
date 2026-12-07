import { useEffect, useRef, useState } from "react";
import { Icon } from "../Icon";
import { DOC_ACCEPT, DOC_MAX_BYTES, fileToDataUrl, imageToDataUrl } from "../../lib/media";
import { useVoiceInput } from "../../hooks/useVoiceInput";
import { VoicePanel } from "./VoicePanel";
import styles from "./Voz.module.css";

export interface ComposerDoc {
  name: string;
  data: string;
}

interface Props {
  onSend: (text: string, image?: string, doc?: ComposerDoc) => void;
  // Texto sendo falado agora (null fora da gravação), para o chat mostrar ao vivo
  onLive?: (text: string | null) => void;
  busy: boolean;
  placeholder: string;
  allowPhoto?: boolean;
  // Aceita também PDF e Word; um anexo por mensagem
  allowDocument?: boolean;
  maxLength?: number;
}

export function Composer({ onSend, onLive, busy, placeholder, allowPhoto = false, allowDocument = false, maxLength = 1000 }: Props) {
  const [text, setText]   = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [doc, setDoc]     = useState<ComposerDoc | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  function submit(value: string) {
    const body = value.trim().slice(0, maxLength);
    if ((!body && !image && !doc) || busy) return;
    onSend(body, image ?? undefined, doc ?? undefined);
    setText("");
    setImage(null);
    setDoc(null);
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
    if (allowDocument && !file.type.startsWith("image/")) {
      if (!/\.(pdf|docx)$/i.test(file.name)) { setError("Envie uma foto, PDF ou Word (.docx)."); return; }
      if (file.size > DOC_MAX_BYTES) { setError("Arquivo grande demais (máx. 2,5 MB)."); return; }
      try {
        setDoc({ name: file.name.slice(-200), data: await fileToDataUrl(file) });
        setImage(null);
      } catch { setError("Não consegui abrir esse arquivo."); }
      return;
    }
    try {
      setImage(await imageToDataUrl(file));
      setDoc(null);
    } catch { setError("Não consegui abrir essa foto."); }
  }

  const showMic = voice.supported && !text.trim() && !image && !doc;

  return (
    <div className={styles.composerWrap}>
      {image && (
        <div className={styles.preview}>
          <img src={image} alt="Foto para enviar" />
          <button type="button" onClick={() => setImage(null)} aria-label="Remover foto"><Icon name="close" size={14} /></button>
        </div>
      )}
      {doc && (
        <div className={styles.doc}>
          <span>{doc.name}</span>
          <button type="button" onClick={() => setDoc(null)} aria-label="Remover arquivo"><Icon name="close" size={14} /></button>
        </div>
      )}
      {(error || voice.error) && <p className={styles.error} role="alert">{error || voice.error}</p>}
      {voice.listening ? (
        <VoicePanel voice={voice} />
      ) : (
        <form className={styles.bar} onSubmit={e => { e.preventDefault(); submit(text); }}>
          {(allowPhoto || allowDocument) && (
            <button type="button" className={styles.icon} onClick={() => fileRef.current?.click()} disabled={busy} aria-label={allowDocument ? "Anexar foto, PDF ou Word" : "Enviar foto"}>
              <Icon name={allowDocument ? "plus" : "camera"} size={22} />
            </button>
          )}
          <input className={styles.input} value={text} onChange={e => setText(e.target.value)} maxLength={maxLength}
            placeholder={placeholder} aria-label="Mensagem" autoComplete="off" />
          {showMic ? (
            <button type="button" className={`${styles.send} ${styles.mic}`} onClick={voice.start} disabled={busy} aria-label="Falar">
              <Icon name="mic" size={22} />
            </button>
          ) : (
            <button type="submit" className={styles.send} disabled={busy || (!text.trim() && !image && !doc)} aria-label="Enviar">
              <Icon name="up" size={22} />
            </button>
          )}
          <input ref={fileRef} type="file" accept={allowDocument ? `image/*,${DOC_ACCEPT}` : "image/*"} hidden onChange={onFile} />
        </form>
      )}
    </div>
  );
}
