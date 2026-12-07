import { LEGAL_DOCS, LEGAL_VERSION, type LegalDocId } from "../../lib/legal";
import { formatDay } from "../../lib/trip-context";
import styles from "./Legal.module.css";

export function LegalText({ doc }: { doc: LegalDocId }) {
  const { intro, sections } = LEGAL_DOCS[doc];
  return (
    <div className={styles.text}>
      <p className={styles.version}>
        Versão de {formatDay(LEGAL_VERSION.slice(0, 10), { day: "2-digit", month: "long", year: "numeric" })}
      </p>
      <p className={styles.intro}>{intro}</p>
      {sections.map(s => (
        <section key={s.title}>
          <h2>{s.title}</h2>
          <ul>{s.items.map(i => <li key={i}>{i}</li>)}</ul>
        </section>
      ))}
    </div>
  );
}
