// O teclado do celular cobre a página sem avisar o CSS. Aqui ele vira a variável --teclado (altura coberta),
// e o campo em uso sobe até ficar à vista.

const NO_KEYBOARD = new Set(["checkbox", "radio", "file", "range", "button", "submit", "date", "time", "color"]);
const OPEN_MIN_PX = 120;
// Folga para os botões fixos do topo e para a barra de sugestões do teclado
const TOP_GAP = 80;
const BOTTOM_GAP = 24;

function isField(el: Element | null): el is HTMLInputElement | HTMLTextAreaElement {
  return el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && !NO_KEYBOARD.has(el.type));
}

function scrollParent(el: Element): Element {
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    if (/(auto|scroll)/.test(getComputedStyle(p).overflowY) && p.scrollHeight > p.clientHeight) return p;
  }
  return document.scrollingElement ?? document.documentElement;
}

function revealField() {
  const el = document.activeElement;
  const view = window.visualViewport;
  if (!isField(el) || !view) return;
  const box = el.getBoundingClientRect();
  const top = view.offsetTop + TOP_GAP;
  const bottom = view.offsetTop + view.height - BOTTOM_GAP;
  if (box.top >= top && box.bottom <= bottom) return;
  scrollParent(el).scrollBy({ top: box.top - (view.offsetTop + Math.max(TOP_GAP, view.height * 0.25)), behavior: "smooth" });
}

export function hideKeyboard() {
  if (isField(document.activeElement)) document.activeElement.blur();
}

export function initKeyboard() {
  const view = window.visualViewport;
  if (!view) return;
  const root = document.documentElement;
  let timer = 0;

  const measure = () => {
    // Com zoom de pinça a área visível também encolhe, mas não há teclado
    const open = view.scale < 1.05 && window.innerHeight - view.height > OPEN_MIN_PX;
    root.toggleAttribute("data-teclado", open);
    root.style.setProperty("--teclado", open ? `${Math.max(0, Math.round(window.innerHeight - view.height - view.offsetTop))}px` : "0px");
  };
  const revealSoon = (ms: number) => { window.clearTimeout(timer); timer = window.setTimeout(revealField, ms); };

  view.addEventListener("resize", () => { measure(); revealSoon(80); });
  view.addEventListener("scroll", measure);
  // Espera o teclado terminar de subir; serve também para trocar de campo com ele já aberto
  document.addEventListener("focusin", () => revealSoon(350));
  // Buscou, pelo botão ou pelo teclado: o teclado desce para mostrar os resultados
  document.addEventListener("submit", () => {
    const el = document.activeElement;
    if (isField(el) && el.enterKeyHint === "search") el.blur();
  });
}
