# Lista de dados e plano de vazamento

Conferido no banco de produção em 18/12/2026. Atualizar sempre que entrar tabela, coluna ou serviço novo.

Responsável (encarregado de dados): Heitor, pelo e-mail zord.ia20@gmail.com até a ZordIA ter domínio próprio.

---

## 1. Que dados guardamos

| Onde fica | O que é | Quem vê | Até quando |
|---|---|---|---|
| Supabase Auth (`auth.users`) | E-mail, senha cifrada ou login do Google | Só o servidor | Até excluir a conta |
| `profiles` | Nome, apelido, usuário, foto, chave Pix | Membros das viagens em comum (o e-mail não) | Até excluir a conta; o nome fica nos gastos de viagens com outros até a viagem ser apagada |
| `profiles_private` | Telefone, CPF (opcional), e-mail de emergência, data de nascimento | Só a própria pessoa | Até excluir a conta |
| `locations` + `trip_secrets` | Posição ao vivo (cifrada) e a chave da viagem | Membros, só enquanto ela compartilha | Apagada ao parar de compartilhar ou ao excluir a conta |
| `photos` + arquivo `trip-photos` (privado) | Fotos da viagem e legenda | Membros da viagem | Até apagar a foto, a viagem ou a conta |
| Arquivo `avatars` (público) | Foto de perfil | Qualquer um com o link | Até trocar a foto ou excluir a conta |
| `trips`, `trip_members`, `invites` | Viagem, origem, destino, datas, hospedagem, quem participa, convites | Membros da viagem | Até apagar a viagem |
| `itinerary_items`, `itinerary_votes`, `checklist_items`, `photo_likes` | Roteiro, votos, checklist, curtidas | Membros da viagem | Até apagar a viagem ou a conta |
| `expenses`, `settlements`, `budget_items` | Gastos, quem pagou, quem deve a quem | Membros da viagem | Até apagar a viagem |
| `consents` | Quais termos e autorizações a pessoa aceitou, e quando | Só a própria pessoa | O prazo que a lei exigir, mesmo depois de excluir a conta |
| `marketing_contacts` | Nome e e-mail de quem autorizou contato depois de sair | Só o servidor | Até a pessoa pedir para parar |
| `reports`, `user_blocks` | Denúncias e bloqueios | Só o servidor e quem bloqueou | Até resolver a denúncia; bloqueio até desfazer |
| `search_cache` | Resultados de busca de lugares e voos (sem dado de pessoa) | Só o servidor | 7 dias (lugares), 30 minutos (voos) |

Dados mais sensíveis (se vazarem, é risco alto): **CPF, data de nascimento, telefone, localização, fotos e chave Pix**.

## 2. Para onde os dados saem

| Serviço | O que recebe | Onde |
|---|---|---|
| Supabase | Tudo da tabela acima | São Paulo |
| Vercel | Os pedidos do app passam pelo servidor (não guarda) | São Paulo (gru1) |
| OpenAI | O que a pessoa manda ao assistente (texto, foto, nota, documento) e os dados da viagem para responder; só com a autorização da IA | Estados Unidos |
| SerpApi | Termos de busca de lugares e voos (cidade, datas, aeroportos) | Estados Unidos |
| Google | Login, para quem entra com o Google | Estados Unidos |
| Mapas (OpenStreetMap, Photon, OSRM) | Endereços buscados, pontos de rota, posição aproximada ao tocar em "usar minha localização" | Europa |

## 3. O que conferir de tempos em tempos

- **Localização sem limpeza agendada.** A posição é apagada quando a pessoa para de compartilhar. Se o app fechar antes, a linha fica guardada, embora ninguém mais a veja depois de 10 minutos. A função `delete_stale_locations` existe, mas nada a chama, porque o banco não tem `pg_cron`. Em 18/12 havia 0 linhas guardadas. Decidir com o Heitor: ligar o `pg_cron` ou chamar a limpeza pelo servidor.
- **A chave da localização fica no mesmo banco** (`trip_secrets`). A cifra protege contra quem lê a tabela pelo app, mas não contra uma cópia do banco inteiro. Por isso o vazamento do banco conta como vazamento de localização.
- **Vercel não aparece na política de privacidade.** A tarefa de 06/01 (atualizar termos) já inclui isso.

---

## 4. Plano de vazamento

Vale para qualquer acesso indevido, perda ou exposição de dado de pessoa: chave vazada, banco copiado, foto aberta para quem não devia, bug que mostra dado de outro grupo.

### Prazos

- **ANPD e as pessoas afetadas:** em até **3 dias úteis** depois de saber, quando o caso puder causar risco ou dano relevante (Resolução CD/ANPD nº 15/2024). Agente de pequeno porte tem o prazo em dobro, **6 dias úteis** (Resolução CD/ANPD nº 2/2022). Na dúvida, usar 3.
- **Registro do incidente:** guardar por pelo menos 5 anos, mesmo que não precise comunicar.

### Passo a passo

**1. Conter (na primeira hora)**
- Trocar a chave que vazou, ou todas, se não souber qual:
  - Supabase: a service key e a senha do banco;
  - OpenAI, SerpApi e `LOCATION_ENCRYPTION_SECRET`;
  - depois, atualizar as variáveis na Vercel e publicar de novo.
- Se o problema for no código, voltar a versão anterior na Vercel (Instant Rollback).
- Se for preciso, desconectar todo mundo: no Supabase, trocar o JWT secret.
- Não apagar logs: eles são a prova do que aconteceu.

**2. Entender (até o fim do dia 1)**
- O que vazou: que tabelas e colunas (usar a lista da seção 1).
- De quantas pessoas e de quais.
- Desde quando, e se ainda está aberto.
- Fontes: logs do Supabase (API, Auth e Postgres), logs da Vercel e o histórico do GitHub.

**3. Decidir se comunica (dia 1 ou 2)**
Comunicar quando houver algum destes:
- dado da lista "mais sensíveis";
- muitas pessoas afetadas;
- chance de golpe (por exemplo e-mail junto com chave Pix).

Não precisa comunicar quando o dado estava cifrado e a chave não vazou, ou quando foi só resultado de busca. Mesmo nesses casos, registrar.

**4. Comunicar (até o dia 3 útil)**
- **ANPD:** formulário de comunicação de incidente no site da ANPD (gov.br/anpd). Informar:
  - o que aconteceu;
  - quais dados foram atingidos;
  - quantas pessoas;
  - os riscos para elas;
  - o que já foi feito e o que ainda será feito;
  - o contato do responsável;
  - se passou do prazo, o motivo.
- **Pessoas afetadas:** e-mail para cada uma (modelo abaixo) e um aviso no app.

**5. Registrar e corrigir**
- Anotar no registro de incidentes (seção 5): data, o que foi, quem foi afetado, o que foi feito e se comunicou.
- Corrigir a causa e testar.
- Atualizar este documento.

### Modelo de e-mail para as pessoas

> Assunto: Aviso sobre seus dados no TripFlow
>
> Oi, [nome]. No dia [data] descobrimos [o que aconteceu, em uma frase]. Foram atingidos: [dados]. Não foram atingidos: [dados].
>
> O que já fizemos: [medidas]. O que recomendamos: [por exemplo: desconfie de mensagens pedindo Pix em nome do grupo; troque a senha se usa a mesma em outro lugar].
>
> Dúvidas: zord.ia20@gmail.com. — Equipe TripFlow

### Contatos de emergência

| Quem | Para quê |
|---|---|
| Heitor | Decide e comunica |
| Kimura | Troca de chaves e correção do código |
| Suporte Supabase (painel, Support) | Logs e ajuda no banco |
| Suporte Vercel (painel, Help) | Logs e rollback |

---

## 5. Registro de incidentes

| Data | O que foi | Pessoas afetadas | O que fizemos | Comunicou a ANPD? |
|---|---|---|---|---|
| — | Nenhum até 18/12/2026 | — | — | — |
