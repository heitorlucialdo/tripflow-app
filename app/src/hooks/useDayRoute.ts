import { useEffect, useMemo, useState } from "react";
import { legBetween, legKey, type Leg, type Point } from "../lib/rotas";

// Trechos entre paradas seguidas. undefined = calculando, null = sem rota.
export function useDayRoute(stops: Point[]) {
  const [found, setFound] = useState<Record<string, Leg | null>>({});
  const path = JSON.stringify(stops.map(({ lat, lng }) => ({ lat, lng })));

  useEffect(() => {
    let cancelled = false;
    const points = JSON.parse(path) as Point[];
    (async () => {
      for (let i = 1; i < points.length; i++) {
        const leg = await legBetween(points[i - 1], points[i]);
        if (cancelled) return;
        setFound(prev => ({ ...prev, [legKey(points[i - 1], points[i])]: leg }));
      }
    })();
    return () => { cancelled = true; };
  }, [path]);

  const legs = useMemo(() => {
    const points = JSON.parse(path) as Point[];
    return points.slice(1).map((p, i) => found[legKey(points[i], p)]);
  }, [path, found]);
  const ready = legs.filter((l): l is Leg => Boolean(l));
  return {
    legs,
    // Total só quando todos os trechos existem, para não mostrar uma soma pela metade
    total: legs.length > 0 && ready.length === legs.length
      ? { km: ready.reduce((s, l) => s + l.km, 0), min: ready.reduce((s, l) => s + l.min, 0) }
      : null,
  };
}
