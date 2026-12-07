# PLAN — Roadmap do Produto

Para detalhes técnicos de cada item, consulte [SPEC.md](./SPEC.md).

---

## Concluído — Frontend local (sem backend)

- [x] Globe 3D com adaptação dark/light mode
- [x] Roteiro por dia (hardcoded em `data.ts` — trip demo Rio/2026)
- [x] Checklist de lugares (persiste em localStorage)
- [x] Divisão de gastos entre amigos (persiste em localStorage)
- [x] Fotos durante a viagem (persiste em IndexedDB local)
- [x] Modo ao Vivo — geolocalização com roteiro do dia
- [x] Mapa interativo (Leaflet) com todos os pins do roteiro
- [x] Galeria de memórias estáticas
- [x] PWA instalável (manifest + Workbox)
- [x] Dark/light mode persistido
- [x] Bottom nav responsivo

---

## Fase 1 — Infraestrutura do Projeto

- [x] SPEC.md — especificação técnica
- [x] PLAN.md — este arquivo
- [x] CLAUDE.md — regras para o Claude
- [x] .gitignore (raiz)
- [x] .claudeignore
- [x] .claude/agents/ (backend-dev, frontend-dev, db-architect)
- [x] Schema SQL completo em `supabase/migrations/`
- [x] `package.json` do backend com dependências iniciais

---

## Fase 2 — Auth + Grupos + Convites

- [x] Configurar Google OAuth no Supabase dashboard
- [x] Criar tabelas: `profiles`, `trips`, `trip_members`, `invites`
- [x] Trigger automático: criar `profiles` row no signup
- [x] Tela de login (Google OAuth)
- [x] Tela de criação de trip (nome, origem, destino, datas)
- [x] Sistema de convites: gerar link com token único
- [x] Tela de aceitação de convite (`/invite/{token}`)
- [x] Supabase SDK instalado no frontend (`@supabase/supabase-js`)

---

## Fase 3 — Dados Compartilhados em Tempo Real

- [x] Fotos: migrar de IndexedDB → Supabase Storage + tabela `photos`
- [x] Fotos: Realtime subscription para o grupo ver uploads em tempo real
- [x] Gastos: migrar de localStorage → tabela `expenses`
- [ ] Checklist: migrar de localStorage → tabela `checklist_items`
- [ ] Todos os dados filtrados por `trip_id` (isolados por grupo)

---

## Fase 4 — Localização em Tempo Real

- [x] Criptografia AES-256 da lat/lng no cliente antes de enviar
- [x] Publicar localização na tabela `locations` a cada 30s (opt-in)
- [x] Supabase Realtime: receber posição dos amigos
- [x] UI: mostrar membros do grupo no mapa (Leaflet) em tempo real
- [ ] Trigger Postgres: remover localização após 5 min sem update

---

## Fase 5 — Backend Node.js + Busca de Passagens

- [x] Setup: Express + TypeScript + Prisma + JWT middleware
- [x] Prisma schema apontando para Supabase Postgres
- [ ] Upstash Redis para cache
- [ ] `GET /flights/search` — integração Amadeus API
  - Campos: origem (IATA), destino (IATA), data, nº de passageiros
  - Autocomplete de aeroportos no frontend
  - Resultados: preço, escalas, duração, companhia
- [x] Tela de busca de passagens no frontend

---

## Fase 6 — Inteligência Artificial

- [x] `POST /ai/suggest` — roteiro sugerido com base em destino/interesses/orçamento
- [x] `POST /ai/chat` — chat contextual com dados reais da trip
- [x] Tela de IA no frontend (chat + sugestões)
- [ ] Ação: aceitar sugestão da IA → adiciona ao checklist da trip

---

## MVP — entrega em 20/12/2026

Pedido do Heitor em 06/12/2026 (áudio). Situação conferida no código nesse dia.

**1. Destravar (06 e 07/12)**
- [x] Supabase no ar; backend conecta pelo pooler (IPv4) em vez do endereço direto (só IPv6)
- [x] Chave nova da OpenAI e modelo `gpt-6-luna` (o `gpt-4.1-mini` desliga em 14/01/2027)
- [x] Banco conferido: tem todas as tabelas, colunas e funções que o app usa hoje
- [x] `015_perfis_so_do_grupo.sql` aplicada: e-mail e Pix só aparecem para quem viaja junto
- [x] Passagens: `SERPAPI_KEY` em `backend/.env`, plano grátis de 250 buscas por mês, dividido com a busca de lugares do chat

**2. Funcionalidades (08 a 13/12)**
- [x] Fotos: galeria do grupo no Supabase, com bucket privado e exclusão (falta testar com 2 contas)
- [x] Convite exige conta; saiu a entrada sem cadastro
- [x] Busca de lugar no roteiro com serviço reserva
- [x] Rotas: traçar caminho, distância e tempo entre os passeios do dia
- [ ] Lugares: serviço de mapas estável, com preço e horário reais
- [x] Chat da IA: aceita foto, PDF e Word; consulta lugares reais (nota, endereço, horário e preço quando existe)
- [x] Chat da IA: remover gasto e passeio, com botão de confirmação
- [x] `017_exclusao_ao_vivo.sql` aplicada: gasto, acerto, passeio ou orçamento apagado some na hora para o grupo (falta testar com 2 celulares)
- [ ] Voz: transcrever no servidor, para não depender do navegador
- [ ] Remover foto de perfil; editar gasto

**3. Conta e LGPD (14 e 15/12)**
- [x] Termos de uso e política de privacidade escritos (`app/src/lib/legal.ts`, públicos em `/termos` e `/privacidade`)
- [x] Responsável (ZordIA) e e-mail de contato nos textos
- [ ] Incluir o CNPJ da ZordIA nos textos; revisão de advogado
- [x] Tela de aceite antes de usar o app, com data e versão; novidades e ofertas é opção separada
- [x] `018_lgpd_aceite_e_identidade.sql` aplicada
- [x] `020_consentimento_localizacao.sql` aplicada: sem autorização o banco recusa a posição
- [x] Consentimento separado para localização; avisar que textos, fotos e PDFs vão para a OpenAI
- [x] Excluir conta e baixar meus dados (Perfil, aba Conta; `019_excluir_conta.sql` aplicada). Nos gastos fica só o nome; nome e e-mail para contato só de quem autorizou novidades (`marketing_contacts`)
- [ ] Testar a exclusão com uma conta de teste real, incluindo fotos
- [x] CPF e data de nascimento obrigatórios no primeiro acesso (decisão do Heitor, 07/12/2026)

**4. Testar e publicar (16 a 20/12)**
- [ ] Testar com 2 celulares: cadastro, Google, convite, votos, gastos e localização ao vivo
- [ ] Testar comprovante, PDF e áudio com a IA real
- [ ] Publicar app e backend com HTTPS; configurar variáveis e limite de gasto da IA
- [ ] Liberar o MVP por link (PWA instalável)

**5. Lojas (em paralelo)**
- [ ] Abrir contas Apple Developer e Google Play
- [ ] Empacotar com Capacitor (sem reescrever em Swift); localização em segundo plano exige parte nativa
- [ ] Permissões: pedir galeria, câmera, microfone e localização só na hora do uso, com o motivo de cada uma (exigência das lojas)
- [ ] Apple: exclusão de conta no app e login equivalente ao Google (ex.: Entrar com Apple)
- [ ] Google: conta pessoal nova exige 12 testadores por 14 dias seguidos

---

## Próximo passo — Cadastro completo e fluxo de entrada

Combinado com o Heitor em 03/12/2026. Ordem certa de quem abre o app:

1. **Cadastro / login** — quem já tem conta entra direto na etapa 3
2. **Convite?** — se a pessoa chegou por um link de convite, entra direto na viagem do grupo (pula a etapa 3)
3. **Criar a primeira viagem** (assistente em telas, já pronto) — com o botão "Pular, quero ver o app"
4. **App** — home da viagem; quem pulou cai na home sem viagem, com um cartão grande "Criar minha viagem"

Cadastro mais completo:
- [x] Campos: nome completo, e-mail, data de nascimento, CPF, senha (ou Google)
- [x] CPF: validar dígitos verificadores, único por conta, mostrar mascarado (***.456.789-**), nunca aparecer para outros membros do grupo
- [x] Data de nascimento: idade mínima (18 anos, ou definir regra para menores)
- [ ] Nome de usuário: checar disponibilidade enquanto digita; é o que aparece no grupo e nos convites
- [x] Banco: CPF e nascimento em `profiles_private`, só o próprio usuário lê
- [x] Banco: `021_nome_de_usuario.sql` aplicada em 07/12/2026 (`username` único e função `username_available`)
- [ ] Incluir `username` no Prisma
- [x] Quem entra com Google completa os campos que faltam numa tela depois do login
- [x] Tela "Meu perfil" para editar (CPF e data de nascimento só leitura depois de salvos, ou com confirmação)
- [x] LGPD: dizer na tela para que o CPF é usado, link para a política de privacidade, opção de apagar a conta
- [ ] Mesmo padrão visual do assistente de viagem (uma pergunta por tela, claro e escuro)

## Home de quem entra no app

Layout aprovado pelo Heitor e feito em 07/12/2026: `components/Home` (com viagem) e `components/BoasVindas` (sem viagem). O roteiro completo tem tela própria.
A viagem demo do Rio (data.ts, public/imgs, Hero, DayBlock, Galeria, Checklist, Ao Vivo) foi apagada em 03/12/2026.

- [x] Decidir com o Heitor o conteúdo da home (antes e depois de ter viagem)
- [x] Desenhar no padrão das referências em `referencias-ui/` (01 a 13): título em duas cores, cartões suaves, emojis, fotos reais dos lugares, botão fixo embaixo, claro e escuro
- [x] Usar foto real do destino (`cityPhoto` em app/src/lib/places.ts) e as fotos dos lugares do roteiro
- [x] Blocos: capa do destino, contagem de dias, próximo passeio, votos pendentes, saldo, convite
- [ ] Rever as telas que eram só da demo e não voltaram: lista "antes de ir", memórias, modo ao vivo

## Por último — Painel de status para os desenvolvedores

Pedido do Heitor em 07/12/2026, para fazer no final do MVP:
- [ ] Página visual no lugar do texto de `/health`, mostrando em tempo real se cada API e cada funcionalidade do app está funcionando (banco, login, fotos, IA, passagens, mapa, localização)
- [ ] Só desenvolvedores podem ver: checagem no backend, não só no app

## Backlog (futuro)

- [ ] Notificações push (Firebase FCM) — nova foto, nova localização
- [ ] Alertas de preço de passagens (cron job diário)
- [ ] Exportar álbum de fotos como ZIP
- [ ] Múltiplas trips por usuário (lista de trips na home)
- [ ] Modo offline robusto (sync quando voltar online)

---

## Pendências de Decisão

- [ ] **Nome do app** — "Viagem dos Amigos" é provisório/demo. Definir nome definitivo do produto antes de qualquer deploy público ou configuração de domínio
- [ ] **Globo 3D interativo com destino** — quando o usuário criar uma trip e informar o destino, marcar o pin correspondente no globo 3D da home. Requer: geocodificação do nome da cidade para lat/lng (ex: Nominatim/Google Geocoding), e adaptar o `GlobeHero` para receber pins dinâmicos além dos hardcoded (Cuiabá/Rio). Pensar no design visual do pin de destino
