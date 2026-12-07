type Theme = "light" | "dark";

// Mesma chave do script do index.html, que aplica o tema antes da primeira pintura.
const KEY = "tripflow-theme";
const BAR_COLOR: Record<Theme, string> = { light: "#F3F6FD", dark: "#0A0E1A" };

const device = window.matchMedia("(prefers-color-scheme: dark)");
const listeners = new Set<() => void>();

const deviceTheme = (): Theme => (device.matches ? "dark" : "light");

export function getTheme(): Theme {
  const saved = localStorage.getItem(KEY);
  return saved === "dark" || saved === "light" ? saved : deviceTheme();
}

function apply() {
  const theme = getTheme();
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", BAR_COLOR[theme]);
  listeners.forEach(notify => notify());
}

// Só guarda a escolha que difere do aparelho; voltar à cor dele faz o app acompanhá-lo de novo.
export function toggleTheme() {
  const next: Theme = getTheme() === "dark" ? "light" : "dark";
  if (next === deviceTheme()) localStorage.removeItem(KEY);
  else localStorage.setItem(KEY, next);
  apply();
}

export function subscribeTheme(notify: () => void) {
  listeners.add(notify);
  return () => { listeners.delete(notify); };
}

export function initTheme() {
  // A chave antiga guardava a cor do aparelho como se fosse escolha da pessoa
  localStorage.removeItem("rj2025-theme");
  apply();
  device.addEventListener("change", apply);
}
