import type { ReactNode } from "react";
import { Browser } from "@capacitor/browser";
import { Capacitor } from "@capacitor/core";
import { siteUrl } from "../lib/site-url";

// No app instalado não existe "nova aba": target=_blank para capacitor://localhost/termos é ignorado
// e o toque não faz nada. Lá a página pública abre no navegador do sistema; no site, em nova aba.
export function LegalLink({ path, className, children }: { path: string; className?: string; children: ReactNode }) {
  function open(e: React.MouseEvent<HTMLAnchorElement>) {
    if (!Capacitor.isNativePlatform()) return;
    e.preventDefault();
    void Browser.open({ url: siteUrl(path), presentationStyle: "popover" });
  }

  return (
    <a className={className} href={path} target="_blank" rel="noreferrer" onClick={open}>
      {children}
    </a>
  );
}
