import { useState } from "react";
import { Sheet } from "../../components/Sheet/Sheet";
import { LEGAL_DOCS, LEGAL_VERSION, type LegalDocId } from "../../lib/legal";
import { supabase } from "../../lib/supabase";
import { useProfile } from "../../hooks/useProfile";
import { formatCpf, isValidCpf } from "../../lib/cpf";
import { LegalText } from "../Legal/LegalText";
import styles from "./Aceite.module.css";

const SUMMARY = [
  { emoji: "📍", title: "Você liga a localização", text: "Criptografada, só para o grupo." },
  { emoji: "✨", title: "A IA lê o que você envia", text: "O chat vai para a OpenAI, nos EUA." },
  { emoji: "🪪", title: "Data de nascimento", text: "Para confirmar seus 18 anos. O grupo não vê." },
  { emoji: "👥", title: "O grupo vê a viagem", text: "Fotos, gastos, votos e roteiro." },
];

interface Props {
  name: string | null;
  email: string;
  step: "terms" | "identity";
  onSaved: () => Promise<void>;
  onSignOut: () => void;
}

export function Aceite({ name, email, step, onSaved, onSignOut }: Props) {
  return (
    <main className={styles.screen}>
      <div className={styles.progress} role="img" aria-label={step === "terms" ? "Passo 1 de 2" : "Passo 2 de 2"}>
        <i data-on="true" /><i data-on={step === "identity"} />
      </div>
      {step === "terms"
        ? <Termos name={name} onSaved={onSaved} onSignOut={onSignOut} />
        : <Identidade email={email} onSaved={onSaved} onSignOut={onSignOut} />}
    </main>
  );
}

type StepProps = Pick<Props, "onSaved" | "onSignOut">;

function Termos({ name, onSaved, onSignOut }: StepProps & { name: string | null }) {
  const [agreed, setAgreed]       = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [doc, setDoc]             = useState<LegalDocId | null>(null);
  const [busy, setBusy]           = useState(false);
  const [error, setError]         = useState<string | null>(null);
  const today = new Date().toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" }).replace(/ de /g, " ").replace(".", "");

  async function accept() {
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.rpc("accept_terms", { p_version: LEGAL_VERSION, p_marketing: marketing });
    if (err) { setError("Não foi possível salvar seu aceite. Tente de novo."); setBusy(false); return; }
    await onSaved();
    setBusy(false);
  }

  return (
    <>
      <div className={styles.body}>
        <h1 className={styles.title}>Antes de embarcar, <span>um combinado</span></h1>

        <div className={styles.ticket}>
          <div className={styles.ticketHead}>
            <div>
              <small>Passageiro</small>
              <strong>{name?.trim() || "Viajante"}</strong>
            </div>
            <span className={styles.stamp} data-on={agreed} aria-hidden="true">
              <b>Aceito</b>{today}
            </span>
          </div>
          <ul className={styles.summary}>
            {SUMMARY.map(s => (
              <li key={s.title}>
                <span className={styles.tile} aria-hidden="true">{s.emoji}</span>
                <span><strong>{s.title}</strong><small>{s.text}</small></span>
              </li>
            ))}
          </ul>
        </div>

        <div className={styles.docs}>
          <button type="button" onClick={() => setDoc("termos")}>Ler os termos</button>
          <button type="button" onClick={() => setDoc("privacidade")}>Ler a privacidade</button>
        </div>

        <label className={styles.check}>
          <input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} />
          <span>Li e aceito os <strong>termos de uso</strong> e a <strong>política de privacidade</strong>.</span>
        </label>
        <label className={styles.check}>
          <input type="checkbox" checked={marketing} onChange={e => setMarketing(e.target.checked)} />
          <span>
            Quero receber novidades e ofertas do TripFlow. <em>Opcional</em>
            <small>Vale mesmo se eu excluir a conta, até eu pedir para parar.</small>
          </span>
        </label>
      </div>

      <footer className={styles.footer}>
        {error && <p className={styles.error} role="alert">{error}</p>}
        <button type="button" className={styles.cta} onClick={accept} disabled={!agreed || busy}>
          {busy ? "Salvando..." : "Aceitar e continuar"}
        </button>
        <button type="button" className={styles.leave} onClick={onSignOut}>Não aceito, sair da conta</button>
      </footer>

      {doc && (
        <Sheet title={LEGAL_DOCS[doc].title} onClose={() => setDoc(null)}>
          <LegalText doc={doc} />
        </Sheet>
      )}
    </>
  );
}

function formatBirth(value: string): string {
  return value.replace(/\D/g, "").slice(0, 8).replace(/(\d{2})(\d)/, "$1/$2").replace(/(\d{2})(\d)/, "$1/$2");
}

// "31/02/2000" vira 2 de março no Date; comparar de volta pega a data que não existe.
function parseBirth(value: string): string | null {
  const m = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return null;
  const iso = `${m[3]}-${m[2]}-${m[1]}`;
  const date = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === iso ? iso : null;
}

const IDENTITY_ERRORS: Record<string, string> = {
  invalid_cpf:        "Esse CPF não é válido. Confira os números.",
  invalid_birth_date: "Essa data não existe. Use dia, mês e ano.",
  underage:           "O TripFlow é só para maiores de 18 anos.",
  cpf_in_use:         "Esse CPF já está em outra conta. Entre com a conta antiga.",
};

// Nome que o banco dá a quem se cadastra sem informar um
const PLACEHOLDER_NAMES = ["Viajante", "Usuário"];

function Identidade({ email, onSaved, onSignOut }: StepProps & { email: string }) {
  const { profile, loading, saveProfile } = useProfile();
  const [typedName, setTypedName] = useState<string | null>(null);
  const savedName = profile && !PLACEHOLDER_NAMES.includes(profile.name) ? profile.name : "";
  const name = typedName ?? savedName;
  const [cpf, setCpf]     = useState("");
  const [birth, setBirth] = useState("");
  const [busy, setBusy]   = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const birthDate = parseBirth(birth);
    const fullName = name.trim().replace(/\s+/g, " ");
    if (!fullName) { setError("Escreva seu nome."); return; }
    if (cpf && !isValidCpf(cpf.replace(/\D/g, ""))) { setError(IDENTITY_ERRORS.invalid_cpf); return; }
    if (!birthDate) { setError(IDENTITY_ERRORS.invalid_birth_date); return; }

    setBusy(true);
    setError(null);
    // O nome vai antes: salvar o nascimento conclui o cadastro e fecha esta tela
    if (fullName !== profile?.name) {
      const nameErr = await saveProfile({ name: fullName });
      const { error: authErr } = await supabase.auth.updateUser({ data: { full_name: fullName } });
      if (nameErr || authErr) {
        setError("Não foi possível salvar seu nome. Tente de novo.");
        setBusy(false);
        return;
      }
    }
    const { data, error: err } = await supabase.rpc("save_identity", { p_cpf: cpf, p_birth_date: birthDate });
    const status = data as string | null;
    if (err || (status !== "ok" && status !== "already_saved")) {
      setError(IDENTITY_ERRORS[status ?? ""] ?? "Não foi possível salvar. Tente de novo.");
      setBusy(false);
      return;
    }
    await onSaved();
    setBusy(false);
  }

  return (
    <form className={styles.form} onSubmit={save} noValidate>
      <div className={styles.body}>
        <h1 className={styles.title}>Falta pouco, <span>quem vai viajar?</span></h1>

        <label className={styles.field}>
          <span>Nome completo</span>
          <input value={name} onChange={e => setTypedName(e.target.value)} disabled={loading} autoComplete="name" autoCapitalize="words" maxLength={80} placeholder={loading ? "Carregando..." : "Seu nome"} />
        </label>
        <label className={styles.field}>
          <span>E-mail</span>
          <input type="email" value={email} readOnly />
          <small>É o e-mail que você usa para entrar.</small>
        </label>
        <label className={styles.field}>
          <span>CPF (opcional)</span>
          <input value={cpf} onChange={e => setCpf(formatCpf(e.target.value))} inputMode="numeric" autoComplete="off" placeholder="000.000.000-00" />
          <small>Ajuda a evitar contas repetidas. Se preferir, deixe em branco.</small>
        </label>
        <label className={styles.field}>
          <span>Data de nascimento</span>
          <input value={birth} onChange={e => setBirth(formatBirth(e.target.value))} inputMode="numeric" autoComplete="bday" placeholder="dd/mm/aaaa" />
          <small>Para confirmar que você tem 18 anos ou mais.</small>
        </label>

        <p className={styles.private}><span aria-hidden="true">🔒</span> O grupo não vê seu CPF nem seu nascimento. Confira bem: depois de salvos, eles não mudam pelo app.</p>
      </div>

      <footer className={styles.footer}>
        {error && <p className={styles.error} role="alert">{error}</p>}
        <button type="submit" className={styles.cta} disabled={busy || loading || !name.trim() || birth.length < 10}>
          {busy ? "Salvando..." : "Concluir"}
        </button>
        <button type="button" className={styles.leave} onClick={onSignOut}>Sair da conta</button>
      </footer>
    </form>
  );
}
