import { useState, type FormEvent } from "react";
import { Sheet } from "../Sheet/Sheet";
import sheet from "../Sheet/Sheet.module.css";
import { useTrip } from "../../hooks/useTrip";
import { editTrip } from "../../lib/api";
import { tripDays, type Trip } from "../../lib/trip-context";

const MAX_DAYS = 60;

export function EditarViagem({ trip, onClose }: { trip: Trip; onClose: () => void }) {
  const { reloadTrips } = useTrip();
  const [name, setName]     = useState(trip.name);
  const [start, setStart]   = useState(trip.start_date);
  const [end, setEnd]       = useState(trip.end_date);
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState<string | null>(null);
  const [moved, setMoved]   = useState(0);

  const bothMoved = start !== trip.start_date && end !== trip.end_date;
  const oneMoved  = !bothMoved && (start !== trip.start_date || end !== trip.end_date);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (end < start) { setError("A volta precisa ser depois da ida."); return; }
    if (tripDays({ start_date: start, end_date: end }).length > MAX_DAYS) { setError(`A viagem pode ter até ${MAX_DAYS} dias.`); return; }
    setSaving(true); setError(null);
    try {
      const squeezed = await editTrip(trip.id, { name: name.trim(), start_date: start, end_date: end });
      await reloadTrips();
      if (squeezed > 0) setMoved(squeezed);
      else onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível salvar.");
    } finally {
      setSaving(false);
    }
  }

  if (moved > 0) return (
    <Sheet title="Viagem salva" onClose={onClose}>
      <p className={sheet.hint} role="status">
        {moved === 1 ? "1 passeio ficou" : `${moved} passeios ficaram`} fora das novas datas e {moved === 1 ? "foi" : "foram"} para o dia mais próximo. Confira o roteiro.
      </p>
      <button type="button" className={sheet.primaryBtn} onClick={onClose}>Ver o roteiro</button>
    </Sheet>
  );

  return (
    <Sheet title="Editar viagem" onClose={onClose}>
      <form className={sheet.form} onSubmit={save}>
        <label className={sheet.label}>
          Nome da viagem
          <input className={sheet.input} value={name} onChange={e => setName(e.target.value)} maxLength={80} required />
        </label>
        <div className={sheet.row}>
          <label className={sheet.label}>
            Ida
            <input className={sheet.input} type="date" value={start} onChange={e => setStart(e.target.value)} required />
          </label>
          <label className={sheet.label}>
            Volta
            <input className={sheet.input} type="date" value={end} min={start} onChange={e => setEnd(e.target.value)} required />
          </label>
        </div>
        {bothMoved && <p className={sheet.hint}>Os passeios acompanham: o que era do dia 1 continua no dia 1.</p>}
        {oneMoved && <p className={sheet.hint}>Os passeios ficam na data em que estão. O que sobrar fora da viagem vai para o dia mais próximo.</p>}
        {error && <p className={sheet.error} role="alert">{error}</p>}
        <button type="submit" className={sheet.primaryBtn} disabled={saving || !name.trim() || !start || !end}>
          {saving ? "Salvando..." : "Salvar"}
        </button>
      </form>
    </Sheet>
  );
}
