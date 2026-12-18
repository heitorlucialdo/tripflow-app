import { useEffect, useState, type ReactNode } from "react";
import { useBackLayer } from "../../hooks/useBackLayer";
import { Icon } from "../Icon";
import styles from "./Sheet.module.css";

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

export function Sheet({ title, onClose, children }: Props) {
  useBackLayer(true, onClose);

  useEffect(() => {
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <div className={styles.overlay} onClick={e => e.target === e.currentTarget && onClose()}>
      <div className={styles.sheet} role="dialog" aria-modal="true" aria-label={title}>
        <div className={styles.handle} />
        <div className={styles.header}>
          <h1 className={styles.title}>{title}</h1>
          <button className={styles.closeBtn} onClick={onClose} aria-label="Fechar">
            <Icon name="close" size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Avatar({ name, url }: { name: string; url: string | null }) {
  const [broken, setBroken] = useState(false);
  // A foto do Google recusa (429) pedidos com o endereço do app Android (https://localhost) como origem
  if (url && !broken) return <img src={url} className={styles.avatar} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} />;
  const initials = name.split(" ").map(w => w[0]).filter(Boolean).slice(0, 2).join("").toUpperCase() || "?";
  return <div className={styles.avatarFallback} aria-hidden="true">{initials}</div>;
}
