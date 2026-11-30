import { Icon, type IconName } from "./Icon";

export type Tab = "home" | "fotos" | "gastos" | "checklist" | "memorias" | "aovivo" | "mapa" | "passagens" | "grupo" | "votacao" | "orcamento";

type Item = { id: Tab; icon: IconName; label: string };

// Viagem real: o que o grupo usa todo dia. O resto fica no menu lateral.
const TRIP: [Item, Item, Item, Item] = [
  { id: "home",    icon: "route",     label: "Roteiro" },
  { id: "votacao", icon: "vote",      label: "Votação" },
  { id: "gastos",  icon: "wallet",    label: "Gastos"  },
  { id: "mapa",    icon: "map",       label: "Mapa"    },
];

const DEMO: [Item, Item, Item, Item] = [
  { id: "home",      icon: "route",     label: "Roteiro" },
  { id: "gastos",    icon: "wallet",    label: "Gastos"  },
  { id: "checklist", icon: "checklist", label: "Lista"   },
  { id: "mapa",      icon: "map",       label: "Mapa"    },
];

interface Props {
  tab: Tab;
  setTab: (t: Tab) => void;
  tripMode?: boolean;
  onAssistant: () => void;
}

export function BottomNav({ tab, setTab, tripMode = false, onAssistant }: Props) {
  const [a, b, c, d] = tripMode ? TRIP : DEMO;

  function renderItem(item: Item) {
    const active = tab === item.id;
    return (
      <button
        key={item.id}
        className={`bnav-item ${active ? "bnav-active" : ""}`}
        onClick={() => { setTab(item.id); window.scrollTo({ top: 0, behavior: "instant" }); }}
        aria-current={active ? "page" : undefined}
      >
        <span className="bnav-icon-wrap"><Icon name={item.icon} size={22} /></span>
        <span className="bnav-label">{item.label}</span>
      </button>
    );
  }

  return (
    <nav className="bottom-nav" aria-label="Navegação principal">
      <div className="bnav-pill">
        {renderItem(a)}
        {renderItem(b)}
        <button className="bnav-center" aria-label="Assistente de IA" onClick={onAssistant}>
          <Icon name="sparkle" size={24} />
        </button>
        {renderItem(c)}
        {renderItem(d)}
      </div>
    </nav>
  );
}
