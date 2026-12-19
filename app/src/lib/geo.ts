import { Capacitor } from "@capacitor/core";
import { Geolocation } from "@capacitor/geolocation";

// No app instalado a localização vem do sistema (plugin): o navegador embutido pediria de novo,
// com um "localhost deseja usar a sua localização" que ninguém entende. No site, é o navegador mesmo.

export interface LatLng { lat: number; lng: number }
export interface GeoOptions { enableHighAccuracy: boolean; timeout: number; maximumAge: number }

// "denied": a pessoa recusou (só volta nos ajustes). "unavailable": aparelho sem GPS ou serviço desligado.
// "failed": tentou e não conseguiu a tempo.
export type GeoFailure = "denied" | "unavailable" | "failed";

export class GeoError extends Error {
  reason: GeoFailure;
  constructor(reason: GeoFailure) { super(reason); this.reason = reason; }
}

const DENIED_CODES = new Set(["OS-PLUG-GLOC-0003", "OS-PLUG-GLOC-0008"]);
const OFF_CODES = new Set(["OS-PLUG-GLOC-0007", "OS-PLUG-GLOC-0009"]);

function nativeFailure(err: unknown): GeoFailure {
  const code = typeof err === "object" && err !== null && "code" in err ? String((err as { code: unknown }).code) : "";
  if (DENIED_CODES.has(code)) return "denied";
  if (OFF_CODES.has(code)) return "unavailable";
  return "failed";
}

function webFailure(err: GeolocationPositionError): GeoFailure {
  return err.code === err.PERMISSION_DENIED ? "denied" : "failed";
}

// Só consulta, sem abrir o pedido do sistema: assim nada pergunta antes de a pessoa tocar em algo.
export async function locationAlreadyAllowed(): Promise<boolean> {
  try {
    if (Capacitor.isNativePlatform()) {
      const state = await Geolocation.checkPermissions();
      return state.location === "granted" || state.coarseLocation === "granted";
    }
    if (!navigator.permissions) return false;
    const state = await navigator.permissions.query({ name: "geolocation" });
    return state.state === "granted";
  } catch {
    return false;
  }
}

export async function getPosition(options: GeoOptions): Promise<LatLng> {
  if (Capacitor.isNativePlatform()) {
    try {
      const p = await Geolocation.getCurrentPosition(options);
      return { lat: p.coords.latitude, lng: p.coords.longitude };
    } catch (err) {
      throw new GeoError(nativeFailure(err));
    }
  }
  if (!("geolocation" in navigator)) throw new GeoError("unavailable");
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      p => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      err => reject(new GeoError(webFailure(err))),
      options,
    );
  });
}

// Devolve a função que para de acompanhar. No app o id chega depois (promessa):
// se pararem antes disso, o acompanhamento é cancelado assim que o id chegar.
export function watchPosition(options: GeoOptions, onPosition: (pos: LatLng) => void, onError: (reason: GeoFailure) => void): () => void {
  if (Capacitor.isNativePlatform()) {
    let stopped = false;
    let id: string | null = null;
    Geolocation.watchPosition(options, (p, err) => {
      if (stopped) return;
      if (err || !p) { onError(nativeFailure(err)); return; }
      onPosition({ lat: p.coords.latitude, lng: p.coords.longitude });
    }).then(callbackId => {
      id = callbackId;
      if (stopped) void Geolocation.clearWatch({ id });
    }).catch(err => { if (!stopped) onError(nativeFailure(err)); });
    return () => {
      stopped = true;
      if (id !== null) void Geolocation.clearWatch({ id });
    };
  }
  if (!("geolocation" in navigator)) { onError("unavailable"); return () => undefined; }
  const id = navigator.geolocation.watchPosition(
    p => onPosition({ lat: p.coords.latitude, lng: p.coords.longitude }),
    err => onError(webFailure(err)),
    options,
  );
  return () => navigator.geolocation.clearWatch(id);
}
