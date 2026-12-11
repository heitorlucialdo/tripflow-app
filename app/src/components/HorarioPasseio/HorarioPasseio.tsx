import { useState, type FormEvent } from "react";
import styles from "../PrecoPasseio/PrecoPasseio.module.css";

interface Props {
  title: string;
  time: string | null;
  onSave: (time: string | null) => Promise<boolean>;
}

export function HorarioPasseio({ title, time, onSave }: Props) {
  const [editing, setEditing] = useState(false);
  const [value, setValue]     = useState("");
  const [saving, setSaving]   = useState(false);
  const [failed, setFailed]   = useState(false);

  function open() {
    setValue(time?.slice(0, 5) ?? "");
    setFailed(false);
    setEditing(true);
  }

  async function save(next: string | null) {
    setSaving(true); setFailed(false);
    const ok = await onSave(next);
    setSaving(false);
    if (ok) setEditing(false);
    else setFailed(true);
  }

  if (!editing) {
    return (
      <button type="button" className={styles.open} onClick={open} aria-label={`Mudar o horário de ${title}`}>
        {time ? "Mudar horário" : "Colocar horário"}
      </button>
    );
  }

  return (
    <form className={styles.form} onSubmit={(e: FormEvent) => { e.preventDefault(); save(value); }}>
      <label>
        <span>Horário</span>
        <input type="time" value={value} onChange={e => setValue(e.target.value)} />
      </label>
      {failed && <p role="alert">Não foi possível salvar o horário.</p>}
      <div className={styles.actions}>
        <button type="button" onClick={() => setEditing(false)} disabled={saving}>Cancelar</button>
        {time && <button type="button" onClick={() => save(null)} disabled={saving}>Sem horário</button>}
        <button type="submit" data-main disabled={saving || !value}>{saving ? "Salvando..." : "Salvar"}</button>
      </div>
    </form>
  );
}
