import { useEffect } from "react";
import styles from "./MenuLateral.module.css";
import { useAuth } from "../../hooks/useAuth";
import { useBackLayer } from "../../hooks/useBackLayer";
import { Icon } from "../Icon";
import { useTrip } from "../../hooks/useTrip";

interface Props {
  open: boolean;
  onClose: () => void;
  onOpenHome: () => void;
  onOpenPerfil: () => void;
  onOpenGrupo: () => void;
  onOpenComoVai: () => void;
  onOpenVotacao: () => void;
  onOpenFotos: () => void;
  onOpenViagens: () => void;
  onOpenPassagens: () => void;
}

export function MenuLateral({ open, onClose, onOpenHome, onOpenPerfil, onOpenGrupo, onOpenComoVai, onOpenVotacao, onOpenFotos, onOpenViagens, onOpenPassagens }: Props) {
  const { user, signOut } = useAuth();
  const { activeTrip } = useTrip();

  const avatar   = user?.user_metadata?.avatar_url as string | undefined;
  const name     = user?.user_metadata?.full_name as string | undefined;
  const email    = user?.email ?? "";
  const initials = name
    ? name.split(" ").map((w: string) => w[0]).slice(0, 2).join("").toUpperCase()
    : email[0]?.toUpperCase() ?? "?";

  useBackLayer(open, onClose);

  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  if (!open) return null;

  function handle(fn: () => void) {
    fn();
    onClose();
  }

  return (
    <>
      <div className={styles.backdrop} onClick={onClose} />
      <aside className={styles.drawer}>
        {/* Cabeçalho com info do usuário */}
        <div className={styles.header}>
          {avatar
            ? <img src={avatar} className={styles.avatar} alt="perfil" referrerPolicy="no-referrer" />
            : <div className={styles.avatarFallback}>{initials}</div>
          }
          <div className={styles.userInfo}>
            <span className={styles.userName}>{name || "Viajante"}</span>
            <span className={styles.userEmail}>{email}</span>
          </div>
        </div>

        <div className={styles.divider} />

        {/* Itens do menu */}
        <nav className={styles.nav}>
          <button className={styles.item} onClick={() => handle(onOpenHome)}>
            <span className={styles.itemIcon}><Icon name="home" size={20} /></span>
            <div className={styles.itemText}>
              <span className={styles.itemLabel}>Início</span>
              <span className={styles.itemDesc}>{activeTrip ? "Resumo da viagem" : "Criar sua viagem"}</span>
            </div>
            <Icon name="chevron" size={16} className={styles.chevron} />
          </button>

          <button className={styles.item} onClick={() => handle(onOpenViagens)}>
            <span className={styles.itemIcon}><Icon name="calendar" size={20} /></span>
            <div className={styles.itemText}>
              <span className={styles.itemLabel}>Minhas viagens</span>
              <span className={styles.itemDesc}>{activeTrip ? activeTrip.name : "Nenhuma ainda"} · trocar ou criar</span>
            </div>
            <Icon name="chevron" size={16} className={styles.chevron} />
          </button>

          {activeTrip && (
            <button className={styles.item} onClick={() => handle(onOpenVotacao)}>
              <span className={styles.itemIcon}><Icon name="checklist" size={20} /></span>
              <div className={styles.itemText}>
                <span className={styles.itemLabel}>Votação</span>
                <span className={styles.itemDesc}>Quem vai em cada passeio</span>
              </div>
              <Icon name="chevron" size={16} className={styles.chevron} />
            </button>
          )}

          {activeTrip && (
            <button className={styles.item} onClick={() => handle(onOpenFotos)}>
              <span className={styles.itemIcon}><Icon name="camera" size={20} /></span>
              <div className={styles.itemText}>
                <span className={styles.itemLabel}>Minhas fotos</span>
                <span className={styles.itemDesc}>Fotos tiradas na viagem</span>
              </div>
              <Icon name="chevron" size={16} className={styles.chevron} />
            </button>
          )}

          {activeTrip && (
            <button className={styles.item} onClick={() => handle(onOpenComoVai)}>
              <span className={styles.itemIcon}><Icon name="radar" size={20} /></span>
              <div className={styles.itemText}>
                <span className={styles.itemLabel}>Como Vai</span>
                <span className={styles.itemDesc}>Saldo, gastos e orçamento</span>
              </div>
              <Icon name="chevron" size={16} className={styles.chevron} />
            </button>
          )}

          <button className={styles.item} onClick={() => handle(onOpenPassagens)}>
            <span className={styles.itemIcon}><Icon name="plane" size={20} /></span>
            <div className={styles.itemText}>
              <span className={styles.itemLabel}>Passagens</span>
              <span className={styles.itemDesc}>Comparar preços de voos</span>
            </div>
            <Icon name="chevron" size={16} className={styles.chevron} />
          </button>

          {activeTrip && (
            <button className={styles.item} onClick={() => handle(onOpenGrupo)}>
              <span className={styles.itemIcon}><Icon name="users" size={20} /></span>
              <div className={styles.itemText}>
                <span className={styles.itemLabel}>Grupo da Viagem</span>
                <span className={styles.itemDesc}>Membros e convites</span>
              </div>
              <Icon name="chevron" size={16} className={styles.chevron} />
            </button>
          )}

          <button className={styles.item} onClick={() => handle(onOpenPerfil)}>
            <span className={styles.itemIcon}><Icon name="user" size={20} /></span>
            <div className={styles.itemText}>
              <span className={styles.itemLabel}>Meu Perfil</span>
              <span className={styles.itemDesc}>Dados da conta</span>
            </div>
            <Icon name="chevron" size={16} className={styles.chevron} />
          </button>
        </nav>

        <div className={styles.divider} />

        {/* Os dois saem da sessão; "trocar" deixa claro que dá para entrar com outra conta (o Google pergunta qual) */}
        <div className={styles.account}>
          <button className={styles.accountBtn} onClick={() => { onClose(); signOut(); }}>
            <Icon name="swap" size={20} /> Trocar de conta
          </button>
          <button className={`${styles.accountBtn} ${styles.logout}`} onClick={() => { onClose(); signOut(); }}>
            <Icon name="logout" size={20} /> Sair
          </button>
        </div>

        <div className={styles.version}>TripFlow</div>
      </aside>
    </>
  );
}
