import { useState } from "react";
import { Sheet } from "../../components/Sheet/Sheet";
import sheet from "../../components/Sheet/Sheet.module.css";
import { Icon } from "../../components/Icon";
import { useAuth } from "../../hooks/useAuth";
import { useTrip } from "../../hooks/useTrip";
import { useExpandable } from "../../hooks/useExpandable";
import { supabase } from "../../lib/supabase";
import { formatDay, type Trip } from "../../lib/trip-context";
import styles from "./Viagens.module.css";

interface Props {
  onClose: () => void;
  onCreateNew: () => void;
}

interface RowProps {
  trip: Trip;
  active: boolean;
  owner: boolean;
  onPick: () => void;
  onGone: () => Promise<void>;
}

function TripRow({ trip, active, owner, onPick, onGone }: RowProps) {
  const { user } = useAuth();
  const { open, toggle, close, ref } = useExpandable<HTMLLIElement>(`viagem:${trip.id}`);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Quem criou apaga para todo o grupo; convidado só sai (é o que as políticas do banco permitem)
  async function confirm() {
    if (!user) return;
    setBusy(true); setError(null);
    const { error: err } = owner
      ? await supabase.from("trips").delete().eq("id", trip.id)
      : await supabase.from("trip_members").delete().eq("trip_id", trip.id).eq("user_id", user.id);
    if (err) {
      setBusy(false);
      setError(owner ? "Não foi possível excluir a viagem. Tente de novo." : "Não foi possível sair da viagem. Tente de novo.");
      return;
    }
    close();
    await onGone();
  }

  return (
    <li ref={ref} className={styles.row} data-active={active} data-open={open}>
      <div className={styles.head}>
        <button className={styles.pick} onClick={onPick}>
          <span className={styles.name}>{trip.name}</span>
          <span className={styles.meta}>
            {trip.origin} → {trip.destination} · {formatDay(trip.start_date)} a {formatDay(trip.end_date)}
          </span>
        </button>
        {active && <span className={sheet.badge}>aberta</span>}
        <button
          className={styles.trash}
          onClick={toggle}
          aria-expanded={open}
          aria-label={owner ? `Excluir ${trip.name}` : `Sair de ${trip.name}`}
        >
          <Icon name={owner ? "trash" : "close"} size={17} />
        </button>
      </div>

      <div className={styles.confirm} aria-hidden={!open} inert={!open}>
        <div className={styles.confirmInner}>
          <p className={styles.warn}>
            {owner
              ? <>Excluir <b>{trip.name}</b> para todo o grupo? Roteiro, gastos, votos e convites somem e <b>não dá para desfazer</b>.</>
              : <>Sair de <b>{trip.name}</b>? A viagem continua para o grupo; para voltar você vai precisar de um novo convite.</>}
          </p>
          {error && <p className={sheet.error}>{error}</p>}
          <div className={styles.buttons}>
            <button className={styles.cancel} onClick={close} disabled={busy}>Cancelar</button>
            <button className={styles.danger} onClick={confirm} disabled={busy}>
              {busy ? "..." : owner ? "Excluir viagem" : "Sair da viagem"}
            </button>
          </div>
        </div>
      </div>
    </li>
  );
}

export function Viagens({ onClose, onCreateNew }: Props) {
  const { user } = useAuth();
  const { trips, activeTrip, selectTrip, reloadTrips } = useTrip();

  function pick(id: string | null) {
    selectTrip(id);
    onClose();
  }

  return (
    <Sheet title="Minhas viagens" onClose={onClose}>
      {!user && (
        <p className={sheet.hint}>Entre na sua conta para criar viagens e convidar seus amigos.</p>
      )}

      {user && trips.length === 0 && <p className={sheet.hint}>Você ainda não tem nenhuma viagem.</p>}

      <ul className={styles.list}>
        {trips.map(t => (
          <TripRow
            key={t.id}
            trip={t}
            active={activeTrip?.id === t.id}
            owner={t.created_by === user?.id}
            onPick={() => pick(t.id)}
            onGone={reloadTrips}
          />
        ))}
      </ul>

      <button className={sheet.primaryBtn} onClick={onCreateNew} disabled={!user}>
        Criar nova viagem
      </button>
    </Sheet>
  );
}
