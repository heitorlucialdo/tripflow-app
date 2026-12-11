import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useBackLayer } from "../../hooks/useBackLayer";
import styles from "./ConfirmarApagar.module.css";

interface Props {
  title: string;
  text: string;
  onConfirm: () => Promise<void> | void;
  onClose: () => void;
}

export function ConfirmarApagar({ title, text, onConfirm, onClose }: Props) {
  const [busy, setBusy] = useState(false);
  const cancel = useRef<HTMLButtonElement>(null);

  useBackLayer(true, () => { if (!busy) onClose(); });

  useEffect(() => {
    cancel.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function confirm() {
    setBusy(true);
    await onConfirm();
    onClose();
  }

  return createPortal(
    <div className={styles.overlay} onClick={e => e.target === e.currentTarget && !busy && onClose()}>
      <div className={styles.box} role="alertdialog" aria-modal="true" aria-labelledby="apagar-titulo" aria-describedby="apagar-texto">
        <h2 id="apagar-titulo">{title}</h2>
        <p id="apagar-texto">{text}</p>
        <div className={styles.buttons}>
          <button ref={cancel} type="button" onClick={onClose} disabled={busy}>Cancelar</button>
          <button type="button" data-danger onClick={confirm} disabled={busy}>{busy ? "Apagando..." : "Apagar"}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
