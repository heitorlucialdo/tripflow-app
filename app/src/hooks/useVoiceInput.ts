import { useCallback, useEffect, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { getSpeechCtor, transcriptOf, type SpeechRecognizer } from "../lib/media";

// No Chrome do Android, abrir o microfone para medir volume derruba o reconhecimento de voz.
// No app instalado o microfone já está com o reconhecimento do sistema; abrir outro pediria permissão de novo
const canMeter = () => !Capacitor.isNativePlatform() && !/Android/i.test(navigator.userAgent) && Boolean(navigator.mediaDevices?.getUserMedia);

const ERRORS: Record<string, string> = {
  "not-allowed": Capacitor.isNativePlatform()
    ? "Microfone ou reconhecimento de voz bloqueado. Libere o TripFlow nos Ajustes do celular."
    : "Microfone bloqueado. Libere o acesso no navegador.",
  "service-not-allowed": "Ditado desativado neste aparelho. Ative o Ditado ou a Siri nos ajustes.",
  "audio-capture": "Nenhum microfone encontrado.",
  network: "Sem conexão para transcrever. Tente de novo.",
};

export function useVoiceInput(onDone: (text: string) => void) {
  const [listening, setListening]   = useState(false);
  const [transcript, setTranscript] = useState("");
  const [error, setError]           = useState<string | null>(null);
  const supported = Boolean(getSpeechCtor());

  const recRef      = useRef<SpeechRecognizer | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioRef    = useRef<{ ctx: AudioContext; stream: MediaStream } | null>(null);
  // O navegador encerra a escuta após silêncios; o texto já dito fica guardado entre reinícios
  const baseRef     = useRef("");
  const textRef     = useRef("");
  const wantRef     = useRef<"listen" | "send" | "cancel">("cancel");
  const sessionRef  = useRef(0);
  const doneRef     = useRef(onDone);
  doneRef.current = onDone;

  const releaseAudio = useCallback(() => {
    analyserRef.current = null;
    audioRef.current?.stream.getTracks().forEach(t => t.stop());
    audioRef.current?.ctx.close().catch(() => {});
    audioRef.current = null;
  }, []);

  const finish = useCallback(() => {
    const text = textRef.current.trim();
    const send = wantRef.current === "send";
    wantRef.current = "cancel";
    sessionRef.current += 1;
    recRef.current = null;
    releaseAudio();
    setListening(false);
    setTranscript("");
    if (send && text) doneRef.current(text);
  }, [releaseAudio]);

  const listen = useCallback(() => {
    const Speech = getSpeechCtor();
    if (!Speech) return;
    const rec = new Speech();
    rec.lang = "pt-BR";
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = e => {
      textRef.current = `${baseRef.current} ${transcriptOf(e)}`.trim();
      setTranscript(textRef.current);
    };
    rec.onerror = e => {
      const code = e?.error ?? "";
      if (code === "no-speech" || code === "aborted") return;
      setError(ERRORS[code] ?? "Não consegui ouvir. Tente de novo ou digite.");
      wantRef.current = "cancel";
    };
    rec.onend = () => {
      if (recRef.current !== rec) return;
      if (wantRef.current === "listen") {
        baseRef.current = textRef.current;
        listen();
      } else finish();
    };
    recRef.current = rec;
    try { rec.start(); } catch { wantRef.current = "cancel"; finish(); }
  }, [finish]);

  const start = useCallback(async () => {
    if (!supported || wantRef.current === "listen") return;
    setError(null);
    setTranscript("");
    baseRef.current = "";
    textRef.current = "";
    wantRef.current = "listen";
    setListening(true);
    const session = ++sessionRef.current;
    listen();
    if (!canMeter()) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (session !== sessionRef.current) { stream.getTracks().forEach(t => t.stop()); return; }
      const ctx = new AudioContext();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      ctx.createMediaStreamSource(stream).connect(analyser);
      await ctx.resume();
      audioRef.current = { ctx, stream };
      analyserRef.current = analyser;
    } catch { /* sem medidor de volume a transcrição continua; a onda usa o texto */ }
  }, [supported, listen]);

  const stop = useCallback(() => {
    wantRef.current = "send";
    // Se o motor não responder, envia o que já foi transcrito
    const session = sessionRef.current;
    setTimeout(() => { if (session === sessionRef.current) finish(); }, 1200);
    recRef.current?.stop();
  }, [finish]);

  const cancel = useCallback(() => {
    wantRef.current = "cancel";
    recRef.current?.abort();
    finish();
  }, [finish]);

  useEffect(() => () => {
    wantRef.current = "cancel";
    sessionRef.current += 1;
    recRef.current?.abort();
    recRef.current = null;
    releaseAudio();
  }, [releaseAudio]);

  return { supported, listening, transcript, error, start, stop, cancel, analyserRef };
}
