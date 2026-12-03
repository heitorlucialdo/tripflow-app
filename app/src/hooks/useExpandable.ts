import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";

// Um só painel aberto no app inteiro: abrir outro ou tocar fora fecha o atual
let current: string | null = null;
const listeners = new Set<() => void>();

function setOpen(key: string | null) {
  if (current === key) return;
  current = key;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useOpenPanel(): [string | null, (key: string | null) => void] {
  return [useSyncExternalStore(subscribe, () => current), setOpen];
}

export function useExpandable<T extends HTMLElement>(key: string) {
  const open = useSyncExternalStore(subscribe, () => current === key);
  const ref = useRef<T>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(null);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  // Painel que sai da tela aberto não pode deixar a vaga presa
  useEffect(() => () => { if (current === key) setOpen(null); }, [key]);

  const toggle = useCallback(() => setOpen(current === key ? null : key), [key]);
  const close = useCallback(() => { if (current === key) setOpen(null); }, [key]);

  return { open, toggle, close, ref };
}
