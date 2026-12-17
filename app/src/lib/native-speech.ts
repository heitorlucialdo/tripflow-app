import { SpeechRecognition } from "@capacitor-community/speech-recognition";
import type { PluginListenerHandle } from "@capacitor/core";
import type { SpeechRecognizer } from "./media";

// No iOS e no Android o aviso de "parou" chega antes do último trecho de texto;
// esperar um pouco evita cortar as palavras finais
const SETTLE_MS = 500;
// No iOS, quando o reconhecimento falha logo de cara (sem internet, sem o idioma), o plugin só
// avisa que parou e engole o erro. Uma sessão que morre rápido e sem texto conta como falha,
// senão o useVoiceInput reabre o microfone em laço
const QUICK_FAIL_MS = 2000;
// Reabrir o microfone colado no fechamento anterior pode travar o áudio do iOS
const REOPEN_GAP_MS = 400;
let lastEndAt = 0;

const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

function errorCode(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("denied") || m.includes("permission")) return "not-allowed";
  if (m.includes("restricted") || m.includes("not determined")) return "service-not-allowed";
  if (m.includes("no match") || m.includes("no speech")) return "no-speech";
  if (m.includes("network") || m.includes("server")) return "network";
  return "unknown";
}

// Mesma forma do reconhecedor do navegador, para o useVoiceInput não saber a diferença
export class NativeSpeech implements SpeechRecognizer {
  lang = "pt-BR";
  interimResults = true;
  continuous = true;
  onresult: SpeechRecognizer["onresult"] = null;
  onerror: SpeechRecognizer["onerror"] = null;
  onend: SpeechRecognizer["onend"] = null;

  private handles: PluginListenerHandle[] = [];
  private ended = false;
  private endTimer = 0;
  private startedAt = 0;
  private heard = false;
  private stopping = false;

  start() {
    void this.run();
  }

  stop() {
    this.stopping = true;
    SpeechRecognition.stop().catch(() => this.end());
  }

  abort() {
    this.end(false);
    SpeechRecognition.stop().catch(() => {});
  }

  private async run() {
    try {
      const perm = await SpeechRecognition.checkPermissions();
      const state = perm.speechRecognition === "granted"
        ? "granted"
        : (await SpeechRecognition.requestPermissions()).speechRecognition;
      if (this.ended) return;
      if (state !== "granted") {
        this.onerror?.({ error: "not-allowed" });
        this.end();
        return;
      }

      const gap = lastEndAt + REOPEN_GAP_MS - Date.now();
      if (gap > 0) await wait(gap);
      if (this.ended) return;

      this.handles.push(await SpeechRecognition.addListener("partialResults", ({ matches }) => {
        if (this.ended || !matches?.[0]) return;
        this.heard = true;
        this.onresult?.({ results: [[{ transcript: matches[0] }]] });
      }));
      this.handles.push(await SpeechRecognition.addListener("listeningState", ({ status }) => {
        if (status !== "stopped" || this.ended) return;
        if (!this.heard && !this.stopping && Date.now() - this.startedAt < QUICK_FAIL_MS) {
          this.onerror?.({ error: "unknown" });
          this.end();
          return;
        }
        window.clearTimeout(this.endTimer);
        this.endTimer = window.setTimeout(() => this.end(), SETTLE_MS);
      }));
      if (this.ended) { this.removeListeners(); return; }

      this.startedAt = Date.now();
      await SpeechRecognition.start({ language: this.lang, partialResults: true, popup: false, maxResults: 1 });
    } catch (e) {
      if (this.ended) return;
      this.onerror?.({ error: errorCode(e instanceof Error ? e.message : String(e)) });
      this.end();
    }
  }

  private removeListeners() {
    this.handles.forEach(h => { h.remove().catch(() => {}); });
    this.handles = [];
  }

  private end(notify = true) {
    if (this.ended) return;
    this.ended = true;
    lastEndAt = Date.now();
    window.clearTimeout(this.endTimer);
    this.removeListeners();
    if (notify) this.onend?.();
  }
}
