import { useEffect, useRef, type RefObject } from "react";
import styles from "./Voz.module.css";

const BAR = 3;
const GAP = 3;
const STEP_MS = 60;

interface Props {
  analyserRef: RefObject<AnalyserNode | null>;
  transcript: string;
}

// Trilha de som: cada barra nova entra pela direita com a altura do volume daquele instante
export function Waveform({ analyserRef, transcript }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lastWordRef = useRef(0);

  useEffect(() => { lastWordRef.current = performance.now(); }, [transcript]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const g = canvas?.getContext("2d");
    if (!canvas || !g) return;
    const color = getComputedStyle(canvas).color;
    const levels: number[] = [];
    const samples = new Uint8Array(512);
    let peak = 0;
    let lastStep = 0;
    let raf = 0;

    function level(now: number): number {
      const analyser = analyserRef.current;
      if (analyser) {
        analyser.getByteTimeDomainData(samples);
        let sum = 0;
        for (const v of samples) sum += ((v - 128) / 128) ** 2;
        return Math.min(1, Math.sqrt(sum / samples.length) * 4.5);
      }
      // Sem medidor: a onda sobe enquanto chegam palavras novas
      return now - lastWordRef.current < 450 ? 0.35 + Math.random() * 0.55 : 0.04;
    }

    function draw(now: number) {
      raf = requestAnimationFrame(draw);
      if (!canvas || !g) return;
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      peak = Math.max(peak, level(now));
      const count = Math.floor(w / (BAR + GAP));
      if (now - lastStep >= STEP_MS) {
        levels.push(peak);
        peak = 0;
        lastStep = now;
        while (levels.length > count) levels.shift();
      }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      g.fillStyle = color;
      for (let i = 0; i < count; i++) {
        const v = levels[levels.length - count + i] ?? 0;
        const bh = Math.max(BAR, v * h);
        g.globalAlpha = 0.25 + 0.75 * (i / count);
        g.beginPath();
        g.roundRect(i * (BAR + GAP), (h - bh) / 2, BAR, bh, BAR / 2);
        g.fill();
      }
    }
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [analyserRef]);

  return <canvas ref={canvasRef} className={styles.wave} aria-hidden="true" />;
}
