// Depois de uma recusa, nenhum site consegue abrir a pergunta de novo: só a pessoa libera, nos ajustes.
export function locationBlockedMessage(): string {
  const ua = navigator.userAgent;
  if (/iphone|ipad|ipod/i.test(ua)) {
    const browser = /CriOS/.test(ua) ? "Chrome" : /FxiOS/.test(ua) ? "Firefox" : /EdgiOS/.test(ua) ? "Edge" : "Sites do Safari";
    return `O iPhone bloqueou a localização. Abra Ajustes > Privacidade e Segurança > Serviços de Localização, ligue, toque em ${browser} e escolha "Durante o Uso". Depois volte e toque de novo.`;
  }
  if (/android/i.test(ua)) {
    return "O celular bloqueou a localização. Toque no ícone ao lado do endereço do site, abra Permissões e libere a Localização. No app instalado, segure o ícone do TripFlow e abra as informações do app.";
  }
  return "O navegador bloqueou a localização. Clique no ícone ao lado do endereço do site e libere a Localização.";
}
