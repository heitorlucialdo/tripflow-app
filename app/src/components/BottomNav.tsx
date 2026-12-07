import { Icon, type IconName } from "./Icon";

export type Tab = "home" | "roteiro" | "fotos" | "gastos" | "mapa" | "passagens" | "grupo" | "votacao" | "orcamento";

type Item = { id: Tab; icon: IconName; label: string };

const TRIP_LEFT: Item[] = [
  { id: "gastos",    icon: "wallet",     label: "Gastos"    },
  { id: "orcamento", icon: "calculator", label: "Orçamento" },
];
const TRIP_RIGHT: Item[] = [
  { id: "mapa",  icon: "map",   label: "Mapa"  },
  { id: "grupo", icon: "users", label: "Grupo" },
];

interface Props {
  tab: Tab;
  setTab: (t: Tab) => void;
  onAssistant: () => void;
}

export function BottomNav({ tab, setTab, onAssistant }: Props) {
  const left  = TRIP_LEFT;
  const right = TRIP_RIGHT;

  function go(t: Tab) {
    setTab(t);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function renderItem(item: Item) {
    const active = tab === item.id;
    return (
      <button
        key={item.id}
        className={`bnav-item ${active ? "bnav-active" : ""}`}
        onClick={() => go(active ? "home" : item.id)}
        aria-current={active ? "page" : undefined}
        aria-label={item.label}
      >
        <span className="bnav-icon-wrap">
          <Icon name={item.icon} size={22} />
        </span>
        <span className="bnav-label">{item.label}</span>
      </button>
    );
  }

  return (
    <nav className="bottom-nav" aria-label="Navegação principal">
      <div className="bnav-pill">
        {left.map(renderItem)}

        <button className="bnav-center" aria-label="Falar com a Renata" onClick={onAssistant}>
          <span className="bnav-center-ring" />
          <Icon name="sparkle" size={24} strokeWidth={1.6} />
        </button>

        {right.map(renderItem)}
      </div>
    </nav>
  );
}
