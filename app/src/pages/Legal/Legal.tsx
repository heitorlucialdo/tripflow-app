import { useNavigate } from "react-router-dom";
import { Icon } from "../../components/Icon";
import { LEGAL_DOCS, type LegalDocId } from "../../lib/legal";
import { LegalText } from "./LegalText";
import styles from "./Legal.module.css";

// Página pública, sem login: as lojas pedem um link aberto da política de privacidade.
export function Legal({ doc }: { doc: LegalDocId }) {
  const navigate = useNavigate();
  return (
    <main className={styles.page}>
      <button type="button" className={styles.back} onClick={() => navigate("/")} aria-label="Voltar para o app">
        <Icon name="chevron" size={20} />
      </button>
      <h1 className={styles.title}>{LEGAL_DOCS[doc].title}</h1>
      <LegalText doc={doc} />
    </main>
  );
}
