import { useState } from "react";
import { supabase } from "../../lib/supabase";
import styles from "./PrecoPasseio.module.css";

const PRICE_MAX = 100_000;

// Aceita "80", "80,50" e "1.200,50"; vazio volta para a média
function parsePrice(text: string): number | null | undefined {
  const t = text.replace(/[R$\s]/g, "");
  if (!t) return null;
  if (!/^(\d+|\d{1,3}(\.\d{3})+)([.,]\d{1,2})?$/.test(t)) return undefined;
  const value = Number(t.replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."));
  return value <= PRICE_MAX ? value : undefined;
}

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
    setText(price === null ? "" : price.toLocaleString("pt-BR", { minimumFractionDigits: Number.isInteger(price) ? 0 : 2 }));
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
    const value = parsePrice(text);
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
