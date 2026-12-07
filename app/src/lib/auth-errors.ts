import { isAuthError } from "@supabase/supabase-js";

// O Supabase responde em inglês; aqui ficam os casos que a pessoa consegue resolver sozinha
const MESSAGES: Record<string, string> = {
  invalid_credentials: "E-mail ou senha incorretos.",
  email_not_confirmed: "Falta confirmar seu e-mail. Abra a mensagem que enviamos e toque no link. Olhe também no spam.",
  user_already_exists: "Este e-mail já tem conta. Toque em Entrar.",
  email_exists: "Este e-mail já tem conta. Toque em Entrar.",
  email_address_invalid: "Confira o e-mail digitado.",
  validation_failed: "Confira o e-mail digitado.",
  weak_password: "Escolha uma senha mais forte.",
  over_email_send_rate_limit: "Muitos e-mails enviados agora. Espere alguns minutos e tente de novo.",
  over_request_rate_limit: "Muitas tentativas. Espere alguns minutos e tente de novo.",
};

export function authErrorMessage(err: unknown, fallback: string): string {
  return (isAuthError(err) && err.code && MESSAGES[err.code]) || fallback;
}
