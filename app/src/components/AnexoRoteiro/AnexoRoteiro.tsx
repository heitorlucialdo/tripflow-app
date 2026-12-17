import { useRef, useState, type ChangeEvent } from "react";
import { DOC_ACCEPT, DOC_MAX_BYTES, fileToDataUrl } from "../../lib/media";
import type { TripDocument } from "../../lib/api";
import { Icon } from "../Icon";
import styles from "./AnexoRoteiro.module.css";

interface Props {
  value: TripDocument | null;
  onChange: (doc: TripDocument | null) => void;
  disabled?: boolean;
}

// Quem já montou o próprio passeio manda o arquivo e a IA segue ele
export function AnexoRoteiro({ value, onChange, disabled }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    if (!/\.(pdf|docx)$/i.test(file.name)) { setError("Envie um arquivo PDF ou Word (.docx)."); return; }
    if (file.size > DOC_MAX_BYTES) { setError("Arquivo grande demais (máx. 2,5 MB)."); return; }
    try {
      onChange({ name: file.name, data: await fileToDataUrl(file) });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não consegui ler o arquivo.");
    }
  }

  return (
    <div className={styles.wrap}>
      {value ? (
        <div className={styles.file}>
          <span className={styles.tile} aria-hidden>{/\.pdf$/i.test(value.name) ? "📕" : "📘"}</span>
          <span className={styles.text}>
            <strong>{value.name}</strong>
            <small>A IA vai seguir o seu roteiro e só completar o que faltar</small>
          </span>
          <button type="button" className={styles.remove} onClick={() => onChange(null)} disabled={disabled} aria-label="Remover arquivo"><Icon name="close" size={14} /></button>
        </div>
      ) : (
        <button type="button" className={styles.pick} onClick={() => inputRef.current?.click()} disabled={disabled}>
          <span className={styles.tile} aria-hidden>📄</span>
          <span className={styles.text}>
            <strong>Já tenho meu roteiro</strong>
            <small>Envie em PDF ou Word e a IA monta os dias a partir dele</small>
          </span>
        </button>
      )}
      <input ref={inputRef} type="file" accept={DOC_ACCEPT} hidden onChange={pick} />
      {error && <p className={styles.error}>{error}</p>}
    </div>
  );
}
