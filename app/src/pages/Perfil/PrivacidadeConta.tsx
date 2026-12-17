import { useEffect, useState } from "react";
import { LEGAL_VERSION } from "../../lib/legal";
import { deleteAccount, exportMyData } from "../../lib/account";
import { setAiConsent } from "../../lib/ai-consent";
import { supabase } from "../../lib/supabase";
import styles from "./Perfil.module.css";
import { LegalLink } from "../../components/LegalLink";

type ConsentKind = "marketing" | "location" | "ai";

const CONSENT_RPC: Record<ConsentKind, string> = {
  marketing: "set_marketing_consent",
  location:  "set_location_consent",
  ai:        "set_ai_consent",
};

// Retirar a autorização precisa ser tão fácil quanto dar: um toque, sem botão de salvar.
export function PrivacidadeConta({ userId, onDeleted }: { userId: string; onDeleted: () => void }) {
  const [consents, setConsents]   = useState<Record<ConsentKind, boolean> | null>(null);
  const marketing = consents?.marketing ?? false;
  const [error, setError]         = useState(false);
  const [exporting, setExporting] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped]         = useState("");
  const [deleting, setDeleting]   = useState(false);
  const [message, setMessage]     = useState<string | null>(null);

  useEffect(() => {
    supabase.from("consents").select("kind, granted").eq("user_id", userId).in("kind", ["marketing", "location", "ai"])
      .order("created_at", { ascending: false })
      .then(({ data, error: err }) => {
        if (err) { setError(true); return; }
        // Vale a decisão mais recente de cada tipo, que é a primeira da lista
        const latest = (kind: ConsentKind) => data.find(c => c.kind === kind)?.granted === true;
        setConsents({ marketing: latest("marketing"), location: latest("location"), ai: latest("ai") });
      });
  }, [userId]);

  async function change(kind: ConsentKind, granted: boolean) {
    const apply = (value: boolean) => setConsents(prev => prev && { ...prev, [kind]: value });
    setError(false);
    apply(granted);
    // A IA passa pelo guardião, para a pergunta não voltar a aparecer nem ficar valendo o valor antigo
    if (kind === "ai") {
      try { await setAiConsent(granted); } catch { apply(!granted); setError(true); }
      return;
    }
    const { error: err } = await supabase.rpc(CONSENT_RPC[kind], { p_version: LEGAL_VERSION, p_granted: granted });
    if (err) { apply(!granted); setError(true); }
  }

  async function download() {
    setExporting(true);
    setMessage(null);
    try { await exportMyData(userId); } catch { setMessage("Não foi possível baixar seus dados. Tente de novo."); }
    setExporting(false);
  }

  async function remove() {
    setDeleting(true);
    setMessage(null);
    try {
      await deleteAccount(userId);
      onDeleted();
    } catch {
      setMessage("Não foi possível excluir a conta. Tente de novo.");
      setDeleting(false);
    }
  }

  return (
    <div className={styles.fieldGroup}>
      <span className={styles.label}>Privacidade</span>
      <label className={styles.consent}>
        <input type="checkbox" checked={marketing} disabled={!consents} onChange={e => change("marketing", e.target.checked)} />
        <span>Receber novidades e ofertas do TripFlow</span>
      </label>
      <label className={styles.consent}>
        <input type="checkbox" checked={consents?.location ?? false} disabled={!consents} onChange={e => change("location", e.target.checked)} />
        <span>Poder compartilhar minha localização com o grupo</span>
      </label>
      <label className={styles.consent}>
        <input type="checkbox" checked={consents?.ai ?? false} disabled={!consents} onChange={e => change("ai", e.target.checked)} />
        <span>Usar a IA (Renata, roteiro automático e leitura de notas), que envia dados para a OpenAI</span>
      </label>
      {error && <p className={styles.error} role="alert">Não foi possível atualizar. Tente de novo.</p>}
      <p className={styles.legalLinks}>
        <LegalLink path="/termos">Termos de uso</LegalLink>
        <LegalLink path="/privacidade">Política de privacidade</LegalLink>
      </p>

      <button type="button" className={styles.plainBtn} onClick={download} disabled={exporting}>
        {exporting ? "Preparando..." : "Baixar meus dados"}
      </button>
      {!confirming && (
        <button type="button" className={styles.deleteLink} onClick={() => setConfirming(true)}>Excluir minha conta</button>
      )}
      {confirming && (
        <div className={styles.deleteBox}>
          <strong>Excluir sua conta?</strong>
          <ul>
            <li>Seus dados pessoais e suas fotos são apagados. <b>Não dá para desfazer.</b></li>
            <li>Seu nome continua só nos gastos divididos, para as contas do grupo fecharem. Acerte o que falta antes.</li>
            <li>Viagens que você organiza passam para outra pessoa do grupo. Se não houver mais ninguém, são apagadas.</li>
            {marketing && <li>Você autorizou novidades: seu nome e e-mail ficam só para isso. Para não ficar, desmarque acima.</li>}
          </ul>
          <label className={styles.label} htmlFor="confirmar-exclusao">Digite EXCLUIR para confirmar</label>
          <input id="confirmar-exclusao" className={styles.confirmInput} value={typed} autoComplete="off" autoCapitalize="characters"
            onChange={e => setTyped(e.target.value)} onKeyDown={e => { if (e.key === "Enter") e.preventDefault(); }} />
          <div className={styles.deleteActions}>
            <button type="button" className={styles.plainBtn} disabled={deleting} onClick={() => { setConfirming(false); setTyped(""); }}>Cancelar</button>
            <button type="button" className={styles.deleteBtn} disabled={deleting || typed.trim().toUpperCase() !== "EXCLUIR"} onClick={remove}>
              {deleting ? "Excluindo..." : "Excluir"}
            </button>
          </div>
        </div>
      )}
      {message && <p className={styles.error} role="alert">{message}</p>}
    </div>
  );
}
