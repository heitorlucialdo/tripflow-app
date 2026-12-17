import { Capacitor } from "@capacitor/core";

// Trocar aqui quando o app ganhar o nome e o domínio definitivos.
const PUBLIC_SITE = "https://tripflow-viagens.vercel.app";

// No app instalado a origem é capacitor://localhost, que não abre fora do celular de quem gerou o link.
export function siteUrl(path = ""): string {
  const origin = Capacitor.isNativePlatform() ? PUBLIC_SITE : window.location.origin;
  return `${origin}${path}`;
}
