# PLAN — TripFlow nas lojas (Android e iOS)

**Meta:** publicar na App Store e no Google Play em **25/01/2027**, cobrando, com LGPD e segurança em ordem.
Plano refeito em 16/12/2026. O plano antigo está no histórico do git; o que sobrou dele está em "Fora do plano".

**Como ler cada tarefa:** `prioridade · prazo · quem · tarefa — detalhe`

- **P0**: trava o lançamento. Sem ela não publica.
- **P1**: importante. Fazer antes do lançamento se der tempo.
- **P2**: pode ficar para depois do lançamento.
- **Quem**: Heitor, Claude, Heitor e Claude, ou Equipe (decisões de negócio do Heitor com a turma dele). "Claude" é trabalho de código feito com o Claude Code, por quem pegar a tarefa: o Heitor ou o Kimura (de volta ao projeto desde 17/12).

**Regras do plano** (valem para o Claude e para quem trabalhar no projeto):

1. Seguir a ordem das fases. Dentro da fase, primeiro P0, depois P1.
2. Ao terminar, marcar `[x]` e trocar o detalhe por "feito em DD/MM" e o que ficou pendente.
3. Ideia ou pedido novo que não está aqui vai para "Fora do plano" e só entra se o Heitor mandar.
4. Tarefa travada esperando o Heitor: avisar e passar para a próxima que não depende dele.
5. Duas pessoas no mesmo plano: antes de programar, `git pull --rebase`, trocar `[ ]` por `[~]` com "Com Heitor desde DD/MM" ou "Com Kimura desde DD/MM" no começo do detalhe, fazer commit e push só dessa marcação. Tarefa com `[~]` de outra pessoa não se pega. Ao terminar, `[~]` vira `[x]`.

---

## Como o site vira app

O app continua sendo o mesmo React de hoje. O **Capacitor** coloca esse app dentro de uma "casca" nativa, uma para Android e outra para iOS. Não precisa reescrever nada.

- **iOS, com o Xcode** (já instalado: Xcode 27.3)
  1. `npx cap open ios` abre o projeto no Xcode.
  2. Escolher um iPhone do simulador no topo da janela e apertar ▶. O app abre no simulador do Mac.
  3. iPhone de verdade: ligar no cabo, ativar o Modo Desenvolvedor no iPhone, escolher ele no topo e apertar ▶. Funciona com Apple ID grátis, mas a instalação vence em 7 dias.
  4. Depois da conta paga: em *Signing & Capabilities*, escolher o time da ZordIA.
  5. Enviar: *Product > Archive > Distribute App > App Store Connect*. Em minutos aparece no TestFlight para testar e depois vai para análise.
- **Android, com o Android Studio** (falta instalar; o Xcode não faz Android)
  1. `npx cap open android` abre o projeto.
  2. ▶ roda no emulador ou num Android ligado no cabo.
  3. Enviar: *Build > Generate Signed App Bundle* gera o arquivo `.aab` que vai para o Google Play.
  4. A chave de assinatura fica guardada fora do GitHub, com cópia segura.

**Atenção ao identificador do app** (ex.: `br.com.zordia.nomedoapp`): depois que o app é criado nas lojas ele nunca mais muda. Por isso ele espera o nome novo. Até lá usamos um provisório só no computador.

---

## Quanto custa

Valores pesquisados em 14 e 16/12/2026. Real calculado com dólar a R$ 5,50, só como exemplo.

**Para abrir**

| Item | Valor | Observação |
|---|---|---|
| Apple Developer | US$ 99 por ano (≈ R$ 545) | Conta da empresa ZordIA |
| Google Play | US$ 25 uma vez (≈ R$ 138) | Conta da empresa ZordIA |
| Número D-U-N-S | Grátis | Pedir pela página da Apple. Não pagar intermediários |
| Domínio .com.br | R$ 40 por ano | No registro.br |
| E-mail no domínio | ≈ R$ 33 por pessoa por mês | Google Workspace Business Starter no plano anual (R$ 39 no mensal) |
| Contador e advogado | Pedir orçamento | Advogado só para revisar termos e política |

**Todo mês, depois de abrir**

| Item | Valor | Por quê |
|---|---|---|
| Vercel Pro | US$ 20 por pessoa | O plano grátis não permite uso comercial |
| Supabase Pro | US$ 25 | Backup diário, não pausa, mais conexões e mais espaço para fotos |
| SerpApi | US$ 25 (1.000 buscas) | Busca de lugares e passagens. O grátis tem só 250 por mês |
| Mapas e rotas | US$ 30 a 40 no começo | MapTiler Flex, com limite de gasto. Comparado em 17/12, ver a tarefa da Fase 4 |
| IA (OpenAI) | Por uso, menos de 1 centavo de dólar por roteiro | Estimativa. Colocar teto de US$ 20 por mês no começo |
| RevenueCat | Grátis até US$ 2.500 por mês em vendas | Liga a compra nas duas lojas |
| Sentry | Grátis no começo | Avisa quando o app dá erro |

**Resumo:** cerca de **R$ 720 para abrir** (sem contador e advogado) e cerca de **US$ 70 + R$ 33 por mês** (≈ R$ 420) antes de mapas e IA.

**Taxa das lojas por venda:** Apple 15% no programa de pequenas empresas (10% + 5% do pagamento; até a inscrição ser aprovada são 21% + 5%). Google 15%. A venda entra como receita da ZordIA no Simples Nacional; o contador confirma a alíquota.

---

## Planos do app (cobrança)

**A equipe decide até 22/12.** Abaixo está a minha proposta para começar a conversa.

Regra das lojas: tudo que libera recurso dentro do app tem que ser comprado pelo sistema da Apple e do Google. O nosso servidor confere a compra antes de liberar. Pix e cartão por fora ficam para depois, porque a economia é pequena e a Apple exige relatório mensal.

| Plano | Preço | O que libera |
|---|---|---|
| **Grátis** | R$ 0 | 1 viagem, até 4 pessoas, roteiro com IA 1 vez, votos, gastos, convite e mapa. Chat da IA com limite (ex.: 10 mensagens por viagem) |
| **Passe da Viagem** | R$ 29,90 por viagem | Uma pessoa paga e libera o grupo todo até 30 dias depois da volta: até 20 pessoas, IA sem limite prático, refazer o roteiro, foto e PDF no chat, localização ao vivo, busca de passagens |
| **Anual** (P1, pode vir depois) | R$ 99,90 por ano | Passe em todas as viagens de quem paga |

- Cada passe rende **R$ 25,41** depois de 15% das lojas, antes dos impostos.
- **16 passes por mês** pagam os custos fixos de US$ 70.
- Referência: o Wanderlog cobra R$ 57,90 por mês ou de R$ 119,90 a R$ 399,90 por ano na App Store brasileira.
- Segunda renda sem taxa das lojas: comissão de hospedagem e passeios. Os botões de Booking e GetYourGuide já existem no app e faltam só os códigos de parceiro.

Três respostas que a equipe precisa dar: **por viagem ou assinatura**, **qual o preço** e **o que fica grátis**.

---

## Fase 0 — Contas e decisões (até 22/12)

- [ ] P0 · 15/12 · Heitor · Pedir o número D-U-N-S da ZordIA — Em 18/12: a ZordIA ainda não tem CNPJ (está sendo aberto); o D-U-N-S só pode ser pedido depois dele. Nome, logo e preços também em espera. grátis, pela página da Apple. Antes, ver se a empresa já tem. Razão social e endereço iguais aos do CNPJ. A Apple fala em até 5 dias úteis e o Google em até 30.
- [ ] P0 · 18/12 · Equipe · Decidir o nome novo e conferir se está livre — App Store, Google Play, INPI e registro.br. Já existe um "TripFlow - AI Travel Planner" na App Store e tripflow.com.br tem dono. Depois, pedir a marca no INPI pela ZordIA.
- [ ] P0 · 18/12 · Heitor · Ter site e e-mail da ZordIA em domínio próprio — a Apple recusa rede social ou página quase vazia; o Google não aceita Gmail.
- [ ] P0 · 18/12 · Equipe · Mandar o logo ou a ideia do ícone — para o ícone e a tela de abertura do app.
- [ ] P0 · 19/12 · Heitor · Comprar o domínio do app — depois do nome. É ele que faz o link de convite abrir dentro do app.
- [ ] P0 · 22/12 · Equipe · Decidir os planos e preços — ver a seção "Planos do app".
- [ ] P0 · 22/12 · Heitor · Abrir a conta Apple Developer da empresa — assim que o D-U-N-S chegar. Quem abre precisa poder assinar pela empresa.
- [ ] P0 · 22/12 · Heitor · Abrir a conta do Google Play da empresa — assim que o D-U-N-S chegar. Pede site, telefone e e-mail da empresa.
- [ ] P1 · 16/12 · Heitor · Deixar o repositório do GitHub privado — hoje qualquer pessoa vê o código. Em espera: o Heitor tirou da lista em 28/12.
- [ ] P1 · 17/12 · Heitor · Falar com o contador da ZordIA — se a atividade da empresa cobre venda de app e como declarar o dinheiro da Apple e do Google.
- [ ] P1 · 18/12 · Equipe · Combinar por escrito a divisão com o Kimura — o app fica em nome da ZordIA.
- [ ] P1 · 18/12 · Heitor · Juntar 15 a 20 pessoas com Android para testar — são os testadores do plano B. O mínimo é 12.
- [x] P0 · 14/12 · Claude · Corrigir as bibliotecas com falhas conhecidas — feito em 14/12. Sobram 4 na ferramenta do banco (Prisma), sem contato com dados de usuários.
- [x] P0 · 14/12 · Claude · Tirar a obrigação do CPF — feito em 14/12 (migração 024).

## Fase 1 — Preparar o Mac (até 17/12)

- [x] P0 · 16/12 · Heitor · Instalar o Xcode — feito: Xcode 27.3 conferido em 16/12.
- [ ] P0 · 17/12 · Heitor · Abrir o Xcode uma vez e entrar com o Apple ID — aceitar a licença, instalar o iOS e o simulador quando ele oferecer, e entrar em *Xcode > Settings > Accounts*. A senha é você quem digita.
- [ ] P0 · 17/12 · Heitor · Baixar e instalar o Android Studio — ele já traz o Java que falta no Mac. Abrir uma vez e deixar baixar o SDK do Android.
- [x] P0 · 17/12 · Claude · Conferir as versões e preparar o Node — feito em 16/12: Node 24.24.0 instalado pelo nvm e deixado como padrão, `.nvmrc` com 24 na raiz, app e API compilando. Capacitor atual é o 9.2 (pede Node 24+). Xcode 27.3 e simulador iOS 27.2 conferidos.

## Fase 2 — App rodando no simulador e no celular (17 a 22/12)

- [x] P0 · 18/12 · Claude · Instalar o Capacitor e criar os projetos Android e iOS — feito em 16/12: Capacitor 9.2.0 instalado, `app/ios` e `app/android` criados com o identificador provisório `br.com.zordia.tripflow`, iOS compilando para o simulador. Comandos novos em `app/`: `npm run cap:sync`, `npm run ios` e `npm run android`. Chave de assinatura do Android bloqueada no `.gitignore`. Pendente: compilar o Android quando o Android Studio estiver instalado e desligar o service worker do PWA dentro do app instalado (fica para a tarefa do simulador).
- [x] P0 · 19/12 · Heitor e Claude · Rodar no simulador do iPhone pelo Xcode e no emulador Android — primeira vez juntos, passo a passo. iPhone feito em 17/12: abre na tela de login no iPhone 18 Pro (iOS 27.2). No iOS 27 a primeira abertura depois de instalar fica branca uns 30 s (falha conhecida do WebKit); as seguintes abrem em uns 4 s. Android feito em 17/12 sem o Android Studio: com o Java 21 do Homebrew (`JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home`) e o SDK que já estava no Mac, `./gradlew assembleDebug` em `app/android` compila e o app abre na tela de login no emulador. Falta: o Heitor rodar uma vez pelo Xcode (Cmd + R). Em 19/12 (madrugada): o Heitor compilou pelo Xcode com Cmd+R e o app foi instalado no simulador, mas ficou parado com tela preta porque o depurador do Xcode pausou o app. Falta: clicar em Continue (Ctrl+Cmd+Y) no Xcode e ver o app abrir. Retomar no sábado 19/12 às 15h30. Feito em 28/12: o Heitor rodou pelo Xcode (Cmd+R e Continue) e o app abriu no simulador com a viagem dele. Dica: se a tela ficar preta, o Xcode pausou o app; clicar em Continue (Ctrl+Cmd+Y).
- [x] P0 · 20/12 · Claude · Corrigir os links de convite e de e-mail — feito em 17/12: no app instalado o link de convite e o do e-mail de confirmação apontam para o site público (`app/src/lib/site-url.ts`); no site nada muda. Pendente: quando sair o domínio próprio, trocar o endereço em `site-url.ts` e fazer o link abrir direto no app (Universal Links e App Links), que precisa do domínio. A volta do login do Google fica na tarefa do login do Google.
- [x] P0 · 20/12 · Claude · Liberar o app instalado na API (CORS) — feito em 17/12: a API aceita o site, `capacitor://localhost` (iPhone) e `https://localhost` (Android); qualquer outro endereço continua bloqueado e as rotas continuam pedindo login. Pendente: só vale na API no ar depois do push.
- [x] P0 · 21/12 · Claude · Refazer o login do Google para o app instalado — o Google bloqueia login dentro da janela embutida. Código pronto em 17/12: no app o login abre no navegador do sistema e volta por `br.com.zordia.tripflow://login` com PKCE (`app/src/lib/native-auth.ts`); no site nada muda. Testado no simulador: a tela do Google abre e, ao cancelar, o app volta para o login. Em 17/12 o Heitor cadastrou `br.com.zordia.tripflow://**` nas Redirect URLs do Supabase e entrou com o Google de verdade no simulador do iPhone: funcionou. Feito em 18/12: no emulador Android o Heitor entrou com o Google pelo Chrome e o app voltou logado na viagem dele. A foto do perfil aparecia quebrada no Android: o Google recusa (429) a foto quando o pedido vem de `https://localhost`; corrigido em 18/12 com `referrerPolicy="no-referrer"` nas fotos de perfil e iniciais no lugar se a foto falhar.
- [x] P0 · 21/12 · Claude · Criar a página web para pedir exclusão da conta — feito em 17/12: página pública em `/excluir-conta` (sem login), com os passos no app e no site, o pedido por e-mail e o que é apagado e o que fica, conferido com a migração 019. Pendente: o advogado revisar o prazo de 15 dias e o "prazo que a lei exigir" dos aceites (tarefa da Fase 4); usar o endereço no Google Play Console na Fase 3.
- [x] P0 · 22/12 · Claude · Criar denunciar e bloquear — feito em 17/12: migração 025 aplicada (tabelas `reports` e `user_blocks` com RLS, 20 casos testados). Denunciar na foto aberta, em cada membro do grupo e em cada resposta e sugestão de roteiro da IA; bloquear e desbloquear no grupo; lista de bloqueados em Perfil > Conta; fotos de quem você bloqueou somem para você. Pendente: o Heitor testar no app logado; alguém olhar a tabela `reports` no painel do Supabase uma vez por dia (a tela promete análise em até 24 horas); textos dos termos e da política entram na tarefa de 06/01.
- [x] P0 · 22/12 · Claude · Pedir permissão antes de usar a IA — feito em 17/12: migração 026 aplicada (aceite do tipo `ai`). A pergunta aparece no primeiro uso da IA e diz que vai para a OpenAI, nos EUA, e o que é enviado; liga e desliga em Perfil > Conta; o servidor barra com 403 as 5 rotas de IA sem autorização. Quem já usava vai ver a pergunta uma vez. Pendente: o Heitor testar logado; texto da política na tarefa de 06/01.
- [ ] P0 · 22/12 · Claude · Ícone e tela de abertura — com o logo que a equipe mandar.
- [ ] P1 · 22/12 · Heitor e Claude · Instalar no seu iPhone pelo cabo — grátis, antes da conta paga.
- [x] P1 · 22/12 · Claude · Trocar o recurso de voz — o reconhecimento do navegador não é garantido no app instalado. Feito em 17/12: no app instalado o microfone usa o reconhecimento do próprio celular (plugin `@capacitor-community/speech-recognition`, em `app/src/lib/native-speech.ts`); no site nada muda. Conferido no simulador do iPhone: pede as permissões do iOS com os nossos textos e, se o reconhecimento falha, avisa em vez de reabrir o microfone sem parar. Pendente: o simulador não tem o modelo de voz em português, então a transcrição em si só dá para ver no iPhone de verdade (cabo, 22/12) e no Android de verdade. No emulador Android em 18/12: pede a permissão do microfone com o aviso do Android, abre o "Pode falar" e usa o reconhecimento do Google; o emulador não tem o som do Mac ligado, então não chega voz. Detalhe visto: o cronômetro conta o tempo em que a permissão ficou aberta.
- [x] P1 · 22/12 · Claude · Revisar as telas no celular — teclado cobrindo campo, área do entalhe, textos longos, telas vazias e de erro. Usa as partes úteis das skills do Expo, como combinado em 11/12. Em andamento desde 17/12. Corrigido: entalhe (`viewport-fit=cover`), links de Termos e Privacidade no app, servidor apontando para o localhost no app instalado (`app/.env.native`), aviso de "Instale o TripFlow" aparecendo dentro do app, conteúdo passando por baixo do relógio ao rolar, menu lateral por baixo do entalhe, lua do tema sumindo em cima do globo, botão de fechar foto embaixo do relógio (não dava para tocar), capa da home com destino ou nome longo subindo por cima do menu, barra de baixo solta no meio da tela com o teclado aberto, cidade cortada em Passagens ("Navegantes (NV"), letras no lugar de ícones (✕, ×, ‹, ›, ⇄), formulário de gasto sem margem e com a data vazando da tela, nomes de "Dividir entre" ilegíveis no modo escuro, espaço vazio dobrado no topo de Passagens, nomes colados na borda em "Quem deve", emojis no anexo do roteiro. Modo escuro, Votação, Fotos, Renata, Passagens, Como Vai, Grupo, Minhas viagens, criação de viagem, tela sem internet e links externos (WhatsApp e Maps abrem fora do app) conferidos. Gastos (lançar, editar, apagar, quem deve, saldo na home) e anexo no roteiro conferidos com dados de teste, apagados depois. Feito em 17/12. Pendente: trocar os emojis que ainda fazem papel de ícone em Mapa, Home, Roteiro, Gastos, Lugar, Orçamento, Perfil e Aceite (fazer junto com o ícone do app). No simulador o primeiro toque depois de uma pausa às vezes se perde (até no "Permitir" do iOS); conferir no celular de verdade em 08/01. Login, cadastro e teclado conferidos.

## Fase 3 — Primeira versão de teste (23 a 28/12)

- [ ] P0 · 28/12 · Heitor e Claude · Enviar a versão Android para teste fechado — pode ir sem cobrança.
- [ ] P0 · 28/12 · Heitor e Claude · Enviar a versão iOS para o TestFlight — pelo Xcode: *Archive > Distribute*.
- [ ] P0 · 28/12 · Heitor · Se a conta da empresa não saiu, acionar o plano B — conta pessoal no Google, que exige 12 testadores por 14 dias seguidos começando até 04/01.

## Fase 4 — Cobrança, servidor e segurança (26/12 a 08/01)

**Cobrança**
- [ ] P0 · 29/12 · Heitor · Preencher banco, impostos e contrato de venda nas duas lojas — sem isso a compra não funciona nem no teste.
- [ ] P0 · 02/01 · Heitor e Claude · Criar os produtos de venda nas lojas e no RevenueCat — com os preços que a equipe decidir.
- [ ] P0 · 06/01 · Claude · Construir a compra no app — tela de planos, compra, restaurar compra, e o servidor confere antes de liberar.
- [ ] P1 · 04/01 · Heitor · Entrar no programa de pequenas empresas da Apple — a comissão cai para 10% (+5% do pagamento).
- [ ] P2 · 08/01 · Heitor · Pedir os códigos de parceiro do Booking e do GetYourGuide — não trava o lançamento.

**Servidor**
- [ ] P0 · 30/12 · Heitor · Confirmar se a conta da empresa precisa dos 14 dias de teste — o painel do Google mostra. Se precisar, 12 pessoas entram até 04/01.
- [ ] P0 · 29/12 · Heitor · Passar a Vercel para o plano Pro — o grátis não permite uso comercial.
- [ ] P0 · 29/12 · Heitor · Passar o Supabase para o plano Pro — backup diário e mais limites. Urgente: em 28/12 o projeto grátis estava pausado por 7 dias sem uso e o app ficou fora do ar para todos (o Heitor restaurou). No Pro ele não pausa.
- [ ] P0 · 04/01 · Heitor e Claude · Contratar mapas, rotas e busca de endereços — eu comparo os preços antes. Comparação feita em 17/12 (preços nas páginas oficiais): hoje o app usa 5 serviços comunitários sem garantia (desenho do mapa do OpenStreetMap, busca no Photon e no Nominatim, rotas no FOSSGIS e no servidor de demonstração do OSRM); a regra do Nominatim proíbe o autocompletar que o app faz. Opções que fazem as três coisas e permitem uso comercial: **MapTiler Flex** US$ 30/mês (500 mil pedidos, permite guardar as coordenadas no banco, tem limite de gasto; rota conta como 8 pedidos) e **Stadia Standard** US$ 80/mês (7,5 milhões de créditos; o Starter de US$ 20 não deixa guardar coordenadas no banco, e o app guarda). Google e Mapbox saem: cobram para guardar o resultado e não combinam com o mapa atual. Geoapify não diz se pode guardar. Estimativa: até umas 1.500 pessoas ativas por mês o MapTiler sai em US$ 30 a 40; acima disso o Stadia Standard fica mais barato. Recomendação: começar no MapTiler Flex com limite de gasto de US$ 60 e rever com o uso real. Falta: o Heitor decidir e criar a conta; depois eu troco os endereços em `app/src/lib/places.ts` e `app/src/lib/rotas.ts` e junto as rotas do dia num pedido só (economiza 5 vezes).
- [~] P1 · 30/12 · Heitor e Claude · Aumentar a busca de lugares e guardar resultados por cidade — Com Heitor desde 18/12. Evita pagar duas vezes pela mesma busca. Em 18/12: o cache das buscas da SerpApi ficava só na memória de cada instância da Vercel e sumia a toda hora. Código pronto (`backend/src/lib/cache.ts`): guarda na tabela `search_cache` do Supabase (migração 028, só o servidor acessa), com a memória na frente; lugares de uma cidade valem 7 dias, passagens 30 minutos. Sem a tabela continua funcionando como antes. Testado com tabela temporária e a migração testada com ROLLBACK. Migração 028 aplicada em 18/12 com o OK do Heitor (tabela criada, RLS ligado, o app não lê). O cache passa a valer quando este código chegar na `main`. Falta: o Heitor decidir o plano maior da SerpApi.
- [x] P1 · 30/12 · Claude · Contar o limite de uso por conta — hoje um grupo no mesmo Wi-Fi divide o limite. Feito em 18/12 (`backend/src/middleware/rate-limit.ts`): 120 pedidos por minuto por conta em todas as rotas com login, e só um teto de 600 por minuto por IP (cabe o grupo no Wi-Fi do hotel e segura enxurrada de tokens falsos). Testado: três contas no mesmo IP com 120 cada, o IP só barra depois de 600. Pendente: na Vercel a contagem fica na memória de cada instância do servidor; para contar igual em todas, guardar no Redis (Upstash) quando for ligado.
- [ ] P1 · 30/12 · Heitor e Claude · Ligar avisos de erro e teto de gasto — Sentry e teto na OpenAI, Vercel e Supabase.
- [ ] P1 · 30/12 · Heitor e Claude · Enviar os e-mails do app pelo domínio novo — e testar a chegada no Gmail e no Outlook.

**App e LGPD**
- [ ] P0 · 04/01 · Claude · Adicionar Entrar com Apple — regra da Apple para apps que têm login do Google.
- [ ] P0 · 06/01 · Heitor e Claude · Atualizar termos e política — razão social, CNPJ e endereço da ZordIA, Vercel, compra e desistência em 7 dias. Incluir: tolerância zero com conteúdo ofensivo, denúncia e bloqueio nos termos (Apple 1.2); denúncias guardadas na política; IA só com autorização, que pode ser retirada em Perfil > Conta.
- [ ] P0 · 06/01 · Heitor · Passar os textos por um advogado — envio de dados ao exterior, ECA Digital e SerpApi.
- [x] P0 · 06/01 · Heitor e Claude · Manter o app só para maiores de 18 — loja, termos e cadastro dizendo o mesmo. Conferido em 18/12: os termos ("18 anos ou mais") e a política (nascimento serve para confirmar os 18) já dizem isso; a tela de cadastro explica o motivo e o banco recusa nascimento de menor (`save_identity` devolve `underage`); ninguém usa o app sem informar o nascimento, inclusive quem entra com o Google. Pendente: marcar 18+ na classificação das duas lojas (tarefa dos formulários, 09/01) e, na revisão dos termos de 06/01, dizer que conta de menor descoberta é apagada.
- [x] P1 · 04/01 · Claude · Pedir cada permissão só na hora do uso — câmera, fotos, microfone e localização, com o motivo escrito. Adiantado em 17/12 na revisão das telas: os textos de motivo no iPhone (sem eles a câmera fechava o app e a localização era negada sem perguntar) e as permissões no Android. Conferido no simulador: a localização pergunta com o motivo e o mapa acha a pessoa. Em 17/12, com o OK do Heitor, entrou o plugin oficial `@capacitor/geolocation`: no app a localização vem do sistema e sumiu o segundo pedido "localhost deseja usar a sua localização" (conferido no simulador). Testado no emulador Android em 19/12: nada é pedido ao abrir o app; microfone pede no toque e, se recusado, explica como liberar. Corrigido: (1) o Mapa pedia a localização assim que abria — agora abre no destino e só pede no toque em "Onde estou" (se a pessoa já deu a permissão, continua abrindo nela); (2) no Android o botão da nota abria só a galeria — agora a câmera abre a câmera (pedindo a permissão nessa hora) e um botão ao lado abre a galeria; foi preciso declarar a câmera no manifesto (`<queries>`), senão o Android 11+ não enxerga o app de câmera. Pendente: conferir o compartilhamento ao vivo num celular de verdade (tarefa de testes de 08/01).
- [x] P1 · 08/01 · Claude · Escrever a lista de dados e o plano de vazamento — o aviso à ANPD tem prazo de 3 dias úteis (em dobro para pequeno porte). Feito em 18/12 em `docs/dados-e-vazamento.md`: o que guardamos (tirado do banco real), para onde sai, passo a passo de vazamento com prazos, modelo de e-mail e registro de incidentes. Achados: a posição de quem fecha o app sem parar o compartilhamento fica guardada (ninguém vê depois de 10 min), porque a limpeza `delete_stale_locations` nunca é chamada (o banco não tem `pg_cron`); resolvido em 28/12 com a migração 029 (o banco apaga a cada 15 min a posição com prazo vencido). Pendente: trocar o e-mail de contato quando houver domínio.

**Segurança e testes**
- [x] P0 · 08/01 · Claude · Revisar a segurança de ponta a ponta — tentar ler dados de outro grupo, testar arquivos enviados, procurar chaves expostas. Feito em 17/12, testado no banco real em transação desfeita: sem login e logado sem viagem não se vê nada; nenhuma das 4 pessoas reais vê dado de viagem alheia; 12 tentativas de escrever em viagem alheia ou virar admin bloqueadas; todas as rotas da API exigem login e conferem o grupo; nenhuma chave no código, no histórico do git nem no app publicado (só a chave pública do Supabase). Achados: e-mail de todos do grupo visível para quem entra por convite, e bucket de avatares público sem limite de tipo e tamanho; correção na migração 027 e no app. Migração 027 aplicada em 17/12 com o OK do Heitor, depois de conferir o site novo no ar; Home, Grupo e Perfil conferidos no simulador com a conta real. Pendente: `npm audit fix` no backend (5 avisos, todos na ferramenta do Prisma usada só no build), com o OK do Heitor.
- [~] P0 · 08/01 · Claude · Simular 100 pessoas logadas — Com Heitor desde 17/12. Em ambiente separado, com IA e busca simuladas. Scripts prontos em 17/12 em `backend/loadtest` (copiar a estrutura do banco sem dados, criar 100 pessoas em 20 viagens, rodar e medir; recusam rodar contra o banco real). Falta: o Heitor criar um projeto de teste no Supabase e preencher `backend/.env.loadtest`; depois rodar o ensaio, o teste de 100 e corrigir o que der errado. Em espera: o Heitor tirou da lista em 28/12.
- [ ] P0 · 05/01 · Heitor e Claude · Instalar pelo TestFlight num iPhone real.
- [ ] P0 · 08/01 · Heitor e Claude · Testar tudo em Android e iPhone reais — convite, login, voto, gasto, foto, localização, internet ruim, compra, reembolso e exclusão da conta.
- [ ] P1 · 29/12 · Heitor · Ligar a verificação em duas etapas em todas as contas — GitHub, Vercel, Supabase, OpenAI, Google, Apple e domínio.
- [ ] P1 · 08/01 · Heitor e Claude · Testar a volta de um backup.

## Fase 5 — Envio para as lojas (09 a 20/01)

- [ ] P0 · 09/01 · Heitor e Claude · Montar a página nas lojas — nome, descrição, ícone, telas reais, categoria, link de suporte e de privacidade.
- [ ] P0 · 09/01 · Heitor e Claude · Responder os formulários de privacidade e idade — declarar localização, fotos, compras e IA, igual à política.
- [ ] P0 · 10/01 · Heitor e Claude · Criar uma conta de teste para os revisores — com viagem pronta e passe liberado.
- [ ] P0 · 11/01 · Heitor · Enviar para a Apple, com a compra junto — escolher publicação manual.
- [ ] P0 · 13/01 · Heitor · Enviar a versão final ao Google.
- [ ] P0 · 20/01 · Heitor e Claude · Corrigir o que as lojas pedirem — 5 dias de folga até o lançamento.

## Fase 6 — Lançamento (21 a 25/01)

- [ ] P1 · 22/01 · Heitor e Claude · Ensaiar — instalar pela loja, comprar um passe real e conferir a venda.
- [ ] P1 · 22/01 · Heitor · Deixar o atendimento pronto — e-mail respondido todo dia e respostas prontas para login, compra e reembolso.
- [ ] P0 · 25/01 · Heitor · Publicar nas duas lojas — de manhã, com os avisos de erro abertos.
- [ ] P1 · 25/01 · Claude · Acompanhar erros, vendas e gastos na primeira semana.

---

## Fora do plano (anotado, não fazer agora)

Só entra no plano se o Heitor mandar.

- Fazer a `homolog` funcionar na Vercel (visto em 18/12): as variáveis do `tripflow-api` estão só em Production, então toda versão de teste (Preview) sobe sem chave e responde 500 em tudo, até o `/health`. Precisa cadastrar as variáveis para Preview, de preferência apontando para um projeto de teste do Supabase (o mesmo do teste de carga) e não para o banco real. Depende do Heitor (chaves).
- Globo da viagem de volta (pedido em 17/12): usar o mesmo globo da tela sem viagem (`GlobeRotas`) mostrando a rota da partida até o destino. Ele saiu da tela da viagem com a home nova de 07/12. Heitor escolheu em 17/12: topo da home da viagem. Feito em 17/12 (viagem sem coordenadas continua com a foto). Falta conferir logado.
- Aviso por e-mail para a equipe a cada denúncia nova (anotado em 17/12). Hoje a tabela `reports` é olhada à mão no painel do Supabase.

- Painel de status para os desenvolvedores (pedido em 07/12, para o final)
- Login do Google nativo (plano B, perguntado em 17/12): lista de contas do celular em vez da janela do navegador. Sugestão: depois do lançamento; precisa de credenciais iOS e Android no Google Cloud e da chave de assinatura do Android
- Nome de usuário: checar disponibilidade enquanto digita; incluir `username` no Prisma
- Checklist de lugares no Supabase; trigger que apaga a localização após 5 min parado
- Remover foto de perfil
- Rever telas da demo que não voltaram: lista "antes de ir", memórias, modo ao vivo
- Aceitar sugestão da IA e mandar para o checklist
- Upstash Redis para cache
- Notificações push, alertas de preço de passagem, álbum em ZIP, modo offline completo

## Já feito antes deste plano

Login (Google e e-mail), cadastro completo, convites por link, viagens no Supabase, roteiro com IA, votação, gastos com acerto calculado no servidor, fotos do grupo, localização ao vivo criptografada com consentimento, mapa com rotas, chat da IA com foto, PDF e Word, busca de passagens, termos e política com aceite, baixar meus dados e excluir conta, home nova, app e API publicados na Vercel com HTTPS. Migrações aplicadas até a 026 (a próxima livre é a 027).
