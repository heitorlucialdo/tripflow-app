import { useEffect, useState } from "react";
import { useBlocks } from "../../hooks/useBlocks";
import { unblockUser } from "../../lib/moderation";
import { supabase } from "../../lib/supabase";
import styles from "./Perfil.module.css";

export function PessoasBloqueadas() {
  const blocked = useBlocks();
  const [names, setNames] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (blocked.size === 0) return;
    supabase.from("profiles").select("id, name, nickname").in("id", [...blocked])
      .then(({ data }) => {
        if (!data) return;
        setNames(Object.fromEntries(data.map(p => [p.id as string, (p.nickname as string | null) || (p.name as string)])));
      });
  }, [blocked]);

  async function unblock(id: string) {
    setBusyId(id); setError(false);
    try { await unblockUser(id); } catch { setError(true); } finally { setBusyId(null); }
  }

  return (
    <div className={styles.fieldGroup}>
      <span className={styles.label}>Pessoas bloqueadas</span>
      {blocked.size === 0 && <p className={styles.blockedHint}>Ninguém. Para bloquear, abra o grupo da viagem.</p>}
      {[...blocked].map(id => (
        <div key={id} className={styles.blockedRow}>
          {/* Sem viagem em comum o perfil não abre para quem bloqueou: fica sem o nome */}
          <span>{names[id] ?? "Pessoa de uma viagem antiga"}</span>
          <button type="button" className={styles.plainBtn} disabled={busyId === id} onClick={() => unblock(id)}>
            Desbloquear
          </button>
        </div>
      ))}
      {error && <p className={styles.error} role="alert">Não foi possível desbloquear. Tente de novo.</p>}
    </div>
  );
}
