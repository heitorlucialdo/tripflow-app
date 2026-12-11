import { useEffect, useRef } from "react";

// O botão voltar do celular fecha o que está por cima, em vez de sair do app: cada camada aberta
// (menu, janela, aba, passo do assistente) vale uma entrada no histórico do navegador.
interface Layer {
  count: number;
  close: () => void;
}

const layers: Layer[] = [];
let timer = 0;
let travelling = false;

const wanted = () => layers.reduce((sum, l) => sum + l.count, 0);
const current = () => (window.history.state as { backDepth?: number } | null)?.backDepth ?? 0;

function align() {
  if (travelling) return;
  const extra = current() - wanted();
  if (extra > 0) {
    // Fechou pelo botão da tela: gasta a entrada que sobrou, senão o próximo voltar não faria nada
    travelling = true;
    window.setTimeout(() => { travelling = false; }, 500);
    window.history.go(-extra);
    return;
  }
  for (let depth = current() + 1; depth <= wanted(); depth++) {
    window.history.pushState({ ...window.history.state, backDepth: depth }, "");
  }
}

// Espera a troca de tela terminar: fechar uma janela e abrir outra não mexe no histórico
function soon(ms = 0) {
  window.clearTimeout(timer);
  timer = window.setTimeout(align, ms);
}

window.history.scrollRestoration = "manual";
window.addEventListener("popstate", () => {
  if (travelling) { travelling = false; soon(); return; }
  let extra = wanted() - current();
  for (let i = layers.length - 1; i >= 0 && extra > 0; i--) {
    if (layers[i].count === 0) continue;
    extra -= layers[i].count;
    layers[i].close();
  }
  soon(60);
});

// `open` pode ser um número quando a tela tem vários passos: cada voltar chama `onBack` uma vez.
export function useBackLayer(open: boolean | number, onBack: () => void) {
  const count = Number(open);
  const active = count > 0;
  const latest = useRef(onBack);
  const layer = useRef<Layer | null>(null);

  useEffect(() => { latest.current = onBack; });

  useEffect(() => {
    if (!active) return;
    const mine: Layer = { count: 1, close: () => latest.current() };
    layers.push(mine);
    layer.current = mine;
    soon();
    return () => {
      layers.splice(layers.indexOf(mine), 1);
      layer.current = null;
      soon();
    };
  }, [active]);

  useEffect(() => {
    if (!layer.current) return;
    layer.current.count = count;
    soon();
  }, [count, active]);
}
