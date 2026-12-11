import { useState } from "react";
import { moneyText, parseMoney } from "../../lib/money";
import { supabase } from "../../lib/supabase";
import styles from "./PrecoPasseio.module.css";

const PRICE_MAX = 100_000;

interface Props {
  itemId: string;
  title: string;
  price: number | null;
  onSaved?: () => void;
}

export function PrecoPasseio({ itemId, title, price, onSaved }: Props) {
  const [editing, setEditing] = useState(false);
  const [text, setText]       = useState("");
  const [saving, setSaving]   = useState(false);
  const [error, setError]     = useState<string | null>(null);

  function open() {
    setText(price === null ? "" : moneyText(price));
    setError(null);
    setEditing(true);
  }

  async function save(value: number | null) {
    setSaving(true);
    setError(null);
    // Sem permissão, o RLS não dá erro: só não altera nada. Por isso o select.
    const { data, error: err } = await supabase.from("itinerary_items").update({ price_per_person: value }).eq("id", itemId).select("id");
    setSaving(false);
    if (err || !data?.length) { setError("Não foi possível salvar o preço."); return; }
    setEditing(false);
    onSaved?.();
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const value = parseMoney(text, PRICE_MAX);
    if (value === undefined) { setError("Digite um valor como 80 ou 80,50."); return; }
    save(value);
  }

  if (!editing) {
    return (
      <button type="button" className={styles.open} onClick={open} aria-label={`Mudar o preço de ${title}`}>
        {price === null ? "Colocar preço real" : "Mudar preço"}
      </button>
    );
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <label>
        <span>Preço por pessoa (R$)</span>
        <input value={text} onChange={e => setText(e.target.value)} inputMode="decimal" maxLength={12} placeholder="Ex.: 80,50" autoFocus />
      </label>
      {error && <p role="alert">{error}</p>}
      <div className={styles.actions}>
        <button type="button" onClick={() => setEditing(false)} disabled={saving}>Cancelar</button>
        {price !== null && <button type="button" onClick={() => save(null)} disabled={saving}>Usar a média</button>}
        <button type="submit" data-main disabled={saving || !text.trim()}>{saving ? "Salvando..." : "Salvar"}</button>
      </div>
    </form>
  );
}
