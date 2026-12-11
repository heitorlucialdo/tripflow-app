type Listener = (table: string | null) => void;

const listeners = new Set<Listener>();

export function onTableWrite(listener: Listener): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

// null = o backend gravou e não dá para saber em qual tabela
export function notifyTableWrite(table: string | null): void {
  listeners.forEach(l => l(table));
}
