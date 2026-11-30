import { useEffect } from "react";
import styles from "./MenuLateral.module.css";
import { useAuth } from "../../hooks/useAuth";
import { Icon, type IconName } from "../Icon";
import { useTrip } from "../../hooks/useTrip";

interface Props {
  open: boolean;
  onClose: () => void;
  onOpenPerfil: () => void;
  onOpenGrupo: () => void;
  onOpenComoVai: () => void;
  onOpenVotacao: () => void;
  onOpenCustos: () => void;
  onOpenFotos: () => void;
  onOpenMemorias: () => void;
  onOpenViagens: () => void;
  onOpenPassagens: () => void;
}

interface Entry { icon: IconName; label: string; run: () => void }

export function MenuLateral(p: Props) {
  const { open, onClose } = p;
  const { user } = useAuth();
  const { activeTrip } = useTrip();

  const avatar = user?.user_metadata?.avatar_url as string | undefined;
  const name   = (user?.user_metadata?.full_name as string | undefined) || "Viajante";
  const initials = name.split(" ").map(w => w[0]).slice(0, 2).join("").toUpperCase();

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = ""; window.removeEventListener("keydown", onKey); };
  }, [open, onClose]);

  if (!open) return null;

  // Sem viagem real, só aparece o que funciona na viagem de exemplo
  const entries: Entry[] = activeTrip
    ? [
        { icon: "vote",       label: "Votação",           run: p.onOpenVotacao },
        { icon: "users",      label: "Grupo e convite",   run: p.onOpenGrupo },
        { icon: "calculator", label: "Quanto vai custar", run: p.onOpenCustos },
        { icon: "radar",      label: "Resumo da viagem",  run: p.onOpenComoVai },
        { icon: "plane",      label: "Passagens",         run: p.onOpenPassagens },
      ]
    : [
        { icon: "camera", label: "Minhas fotos", run: p.onOpenFotos },
        { icon: "film",   label: "Memórias",     run: p.onOpenMemorias },
        { icon: "plane",  label: "Passagens",    run: p.onOpenPassagens },
      ];

  const go = (fn: () => void) => { fn(); onClose(); };

  return (
    <>
      <div className={styles.backdrop} onClick={onClose} />
      <aside className={styles.drawer} aria-label="Menu">
        <button className={styles.tripCard} onClick={() => go(p.onOpenViagens)}>
          <span className={styles.tripLabel}>Viagem aberta</span>
          <strong>{activeTrip ? activeTrip.name : "Viagem de exemplo"}</strong>
          <span className={styles.tripSwitch}>Trocar ou criar viagem <Icon name="chevron" size={14} /></span>
        </button>

        <nav className={styles.nav}>
          {entries.map(e => (
            <button key={e.label} className={styles.item} onClick={() => go(e.run)}>
              <Icon name={e.icon} size={22} />
              <span>{e.label}</span>
            </button>
          ))}
        </nav>

        <button className={styles.profile} onClick={() => go(p.onOpenPerfil)}>
          {avatar ? <img src={avatar} alt="" className={styles.avatar} /> : <span className={styles.avatar}>{initials}</span>}
          <span className={styles.profileText}><strong>{name}</strong><small>Meu perfil</small></span>
        </button>
      </aside>
    </>
  );
}
