import { useState, useSyncExternalStore } from "react";
import { answerAiConsent, isAskingAiConsent, subscribeAiConsent } from "../../lib/ai-consent";
import styles from "./PermissaoIA.module.css";
import { LegalLink } from "../LegalLink";

// Montada uma vez, fora das telas: aparece quando qualquer parte do app pede a IA sem autorização
export function PermissaoIA() {
  const asking = useSyncExternalStore(subscribeAiConsent, isAskingAiConsent);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);

  if (!asking) return null;

  async function answer(ok: boolean) {
    setSaving(true); setError(false);
    try {
      await answerAiConsent(ok);
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={styles.overlay}>
      <div className={styles.box} role="dialog" aria-modal="true" aria-labelledby="permissao-ia-titulo">
        <h2 id="permissao-ia-titulo" className={styles.title}>Usar a inteligência artificial?</h2>
        <p className={styles.text}>
          A Renata, o roteiro automático e a leitura de notas usam a IA da OpenAI, uma empresa dos Estados Unidos. Para funcionar, o TripFlow envia para ela:
        </p>
        <ul className={styles.list}>
          <li>o que você escrever, falar ou anexar (fotos, notas fiscais, PDF e Word);</li>
          <li>destino, datas, roteiro e gastos da viagem;</li>
          <li>o primeiro nome ou apelido das pessoas do grupo.</li>
        </ul>
        <p className={styles.text}>
          Não mande documentos pessoais, senhas ou dados de cartão. Sem autorizar, o resto do app funciona normalmente, e você pode mudar de ideia em Meu Perfil, aba Conta.
        </p>
        <LegalLink className={styles.link} path="/privacidade">Ler a política de privacidade</LegalLink>
        {error && <p className={styles.error} role="alert">Não foi possível salvar. Confira a internet e tente de novo.</p>}
        <div className={styles.actions}>
          <button type="button" className={styles.deny} disabled={saving} onClick={() => answer(false)}>Agora não</button>
          <button type="button" className={styles.allow} disabled={saving} onClick={() => answer(true)}>
            {saving ? "Salvando..." : "Permitir"}
          </button>
        </div>
      </div>
    </div>
  );
}
