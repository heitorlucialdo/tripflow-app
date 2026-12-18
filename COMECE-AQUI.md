# Comece aqui — entrada no TripFlow

Guia para quem entra no projeto (feito em 17/12/2026 para a volta do Kimura). Leia na ordem.

## 1. Onde está cada coisa

| Arquivo | Para quê |
|---|---|
| [PLAN.md](./PLAN.md) | O plano até as lojas, tarefa por tarefa. É o que se executa. |
| [CLAUDE.md](./CLAUDE.md) | Regras de trabalho e de código. O Claude Code lê sozinho. |
| [SPEC.md](./SPEC.md) | Arquitetura: banco, segurança (RLS), backend, telas. |
| [PRODUCT.md](./PRODUCT.md) | Para quem é o app, tom e regras de design. |
| `.claude/hooks/proxima-tarefa.sh` | O "harness": abre cada sessão do Claude mostrando a próxima tarefa do plano. |
| `.claude/agents/` | Agentes de apoio do Claude (frontend, backend, banco). |
| `app/` | O app: React 19 + Vite, embrulhado pelo Capacitor 9 para iOS (`app/ios`) e Android (`app/android`). |
| `backend/` | API: Node + Express + Prisma, publicada na Vercel. |
| `supabase/migrations/` | Migrações do banco, numeradas. A próxima é a 027. |

**Meta:** App Store e Google Play em **25/01/2027**. O Google exige 14 dias de teste fechado antes, então a versão Android de teste precisa sair até 28/12.

## 2. O que já foi feito

O histórico completo, com cada arquivo alterado, está nos commits:

- No navegador: https://github.com/heitorlucialdo/tripflow-app/commits/main
- No terminal: `git log --stat` (tudo) ou `git log --since=2026-12-16 --stat` (desde o plano de lançamento)

Resumo por data:

- **24 e 25/11** — visual "voo noturno" e PWA; menu lateral e perfil; IA, busca de passagens, Como Vai e localização compartilhada (trabalho do Kimura, juntado no main em 25/11); deploy na Vercel; roteiro com IA, criação de viagem em passos, globo com a rota e votação dos passeios.
- **30/11** — visual "cartão de embarque" aplicado em todas as telas.
- **03/12** — criação de viagem com uma pergunta por tela; lugares com foto e preço; saiu a viagem de exemplo (o app não tem mais dado falso).
- **07/12** — galeria de fotos do grupo, rotas entre lugares, consentimento LGPD, exclusão de conta, chat da IA com foto/PDF/Word, estimativa de custo, assistente Renata, home nova.
- **11/12** — "quem deve para quem" calculado no servidor; editar viagens, gastos e horários; botão voltar do celular; telas sem internet.
- **14/12** — bibliotecas com falha de segurança atualizadas (Zod 4); CPF virou opcional.
- **16/12** — plano de lançamento e harness; Node 24; Capacitor 9 com os projetos iOS e Android; app instalado sem o service worker do PWA.
- **17/12** — app rodando no simulador do iPhone; login do Google pelo navegador do sistema (volta por `br.com.zordia.tripflow://login`); API liberada para o app instalado; links de convite apontando para o site; página pública de exclusão de conta; denunciar e bloquear (migração 025); permissão antes de usar a IA (migração 026); entalhe do iPhone, textos das permissões, localização nativa; revisão das telas no celular; voz pelo reconhecimento do próprio celular.

O que falta está no [PLAN.md](./PLAN.md): Fase 2 (simulador e celular) em diante.

## 3. O que instalar

1. **Git** e acesso ao repositório (o usuário GLKimura já é colaborador).
2. **Node 24** pelo nvm: `nvm install` dentro da pasta do projeto lê o `.nvmrc`. O Capacitor 9 não roda no Node 20.
3. **Claude Code** (terminal, app ou extensão do VS Code).
4. **Android Studio** — Windows, Mac ou Linux. Já traz o Java e o SDK do Android. Abrir uma vez e deixar baixar o SDK.
5. **Xcode** (só no Mac) — para o iPhone. Abrir uma vez, aceitar a licença e entrar com o Apple ID em *Xcode > Settings > Accounts*.

## 4. Configurar e rodar

```bash
git clone https://github.com/heitorlucialdo/tripflow-app.git
cd tripflow-app
nvm install
cd app && npm install
cd ../backend && npm install
```

**Senhas e chaves:** nenhuma está no GitHub. O Heitor passa por um canal privado, nunca em grupo:

- `app/.env.local` — `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_BACKEND_URL`
- `backend/.env` — copiar de `backend/.env.example` e preencher
- `app/.env.native` já vem no repositório (só o endereço público da API)

**Rodar:**

| O quê | Comando |
|---|---|
| API local | `cd backend && npm run dev` |
| App no navegador | `cd app && npm run dev` |
| App no Android (abre o Android Studio, depois ▶) | `cd app && npm run android` |
| App no iPhone (abre o Xcode, depois ▶) | `cd app && npm run ios` |
| Conferir tipos antes do commit | `cd app && npx tsc -b` |

## 5. Como trabalhar a dois

O GitHub é o único canal entre a sessão do Heitor e a do Kimura. O que não está no PLAN.md ou num commit, a outra pessoa não sabe.

1. Começo de sessão: `git pull --rebase`.
2. O harness mostra o que está livre e o que está "em andamento" com o outro.
3. **Pegar tarefa:** no PLAN.md, trocar `[ ]` por `[~]` e pôr "Com Kimura desde DD/MM." no começo do detalhe. Commit e push **só disso** antes de programar. Tarefa `[~]` do outro não se pega.
4. **Terminar:** `[~]` vira `[x]` com "feito em DD/MM" e o que ficou pendente, no mesmo commit da mudança. `git pull --rebase` e push.
5. Ideia fora do plano vai para "Fora do plano" e só entra se o Heitor mandar.
6. Migração de banco, chaves, contas das lojas e dinheiro: só com OK do Heitor.

Regras de código que mais pegam: sem dado de exemplo no app, sem `any`, sem emoji no código, sem `console.log`, CSS Modules em componente novo, nunca `prisma db push` (o banco muda só por migração em `supabase/migrations`, testada com ROLLBACK antes). O resto está no [CLAUDE.md](./CLAUDE.md).

## 6. Prompt para o seu Claude Code

Abra o Claude Code dentro da pasta `tripflow-app`, aceite confiar na pasta (é isso que liga o harness) e cole:

```text
Você vai trabalhar no TripFlow comigo (Kimura) e com o Heitor, cada um com o seu Claude Code, no mesmo plano.
Antes de qualquer coisa:
1. Rode git pull --rebase.
2. Leia COMECE-AQUI.md, CLAUDE.md e PLAN.md inteiros. SPEC.md e PRODUCT.md quando a tarefa pedir.
3. Confira o meu ambiente com o item 3 e 4 do COMECE-AQUI.md (Node 24, dependências, .env) e me diga o que falta, sem instalar nada sem me perguntar.
Depois, siga o harness: a tarefa é sempre a próxima livre do PLAN.md, na ordem das fases, P0 antes de P1.
Para pegar uma tarefa, marque [~] "Com Kimura desde DD/MM." no PLAN.md, faça o commit só disso e me peça o push antes de programar. Nunca pegue tarefa [~] do Heitor.
Ao terminar, marque [x] com "feito em DD/MM" e o que ficou pendente, no mesmo commit da mudança.
Migração de banco, chave, conta ou dinheiro: pare e me diga para eu falar com o Heitor.
Fale comigo em português, curto e simples.
```

## 7. Por onde começar

As tarefas de Android são as que mais destravam agora, porque o Mac do Heitor ainda não tem o Android Studio:

- **Rodar no emulador Android** (Fase 2) e testar ali o login do Google e a voz.
- **Enviar a versão Android para teste fechado** (Fase 3, até 28/12) — depende da conta do Google Play da ZordIA.

Combine com o Heitor antes de pegar, e marque `[~]` no plano.
