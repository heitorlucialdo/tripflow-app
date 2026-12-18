# CLAUDE.md — Regras de Trabalho

## Regra principal — executar o PLAN.md

O objetivo agora é publicar o app na App Store e no Google Play em 25/01/2027. O passo a passo está no [PLAN.md](./PLAN.md).

- Trabalhar só na próxima tarefa aberta do plano, na ordem das fases; dentro da fase, P0 antes de P1.
- Pedido ou ideia fora do plano: anotar em "Fora do plano" e perguntar ao Heitor antes de fazer qualquer coisa.
- Ao terminar uma tarefa: marcar `[x]` no PLAN.md com "feito em DD/MM" e o que ficou pendente, no mesmo commit da mudança.
- Tarefa que depende do Heitor (contas, pagamentos, senhas, decisões): avisar o que falta e seguir para a próxima que não depende dele.
- Toda sessão começa com o resumo do plano gerado por `.claude/hooks/proxima-tarefa.sh`.

## Trabalho em dupla — Heitor e Kimura

Desde 17/12 o Heitor e o Kimura trabalham no mesmo plano, cada um com o seu Claude Code. O GitHub é o único canal entre as duas sessões: o que não está no PLAN.md ou num commit, a outra sessão não sabe.

- Branches (desde 18/12): `main` é o que está no ar e só recebe PR; `develop` junta o trabalho dos dois; `homolog` é para testar mudança de infra antes da `main`; `fix` (ou uma branch curta saída da `develop`) é onde se programa. Nunca commitar direto na `main`.
- Começo de sessão: `git switch develop && git pull --rebase` antes de qualquer coisa, e criar ou atualizar a branch de trabalho a partir da `develop`.
- Pegar tarefa: trocar `[ ]` por `[~]` e pôr "Com <nome> desde DD/MM." no começo do detalhe; commit só disso na `develop` e pedir ao usuário o push antes de programar. Nunca pegar tarefa `[~]` de outra pessoa.
- Terminar: `[~]` vira `[x]` no mesmo commit da mudança. Depois: `git pull --rebase` na `develop`, merge local da branch de trabalho na `develop` e, sem conflito, push da `develop` e PR da `develop` para a `main` (`gh pr create --base main --head develop`). Com conflito, parar e mostrar ao usuário.
- Mudança de infra (banco, Vercel, variáveis, CORS, dependências, Capacitor): antes da `main`, merge da `develop` na `homolog`, push, testar no endereço de teste da Vercel da `homolog`, e só depois o PR para a `main`.
- Merge do PR na `main`: só com o OK do usuário.
- Migração de banco, chave, conta ou dinheiro: só com OK do Heitor, mesmo na sessão do Kimura.
- Guia de entrada e histórico do que já foi feito: [COMECE-AQUI.md](./COMECE-AQUI.md).

## Stack

React 19 + Vite PWA (`app/`) | Node.js 20 + Express + Prisma (`backend/`) | Supabase Postgres + Auth + Storage + Realtime

Arquitetura completa → [SPEC.md](./SPEC.md)
Roadmap e o que falta → [PLAN.md](./PLAN.md)

---

## Estrutura de Pastas

```
app/src/
  components/   componentes React (PascalCase)
  hooks/        hooks customizados (prefixo `use`)
  lib/          clientes: supabase.ts, api.ts
  pages/        telas completas (Login, Trip, etc.)

backend/src/
  routes/       handlers Express por recurso
  middleware/   auth JWT, rate limit, error handler
  services/     lógica de negócio (flights, ai, crypto)
  lib/          prisma.ts, redis.ts, supabase-admin.ts

supabase/migrations/   SQL migrations numeradas (001_, 002_, ...)
```

---

## Convenções de Código

- Sem comentários óbvios — só comentar o "porquê" quando não é evidente
- Sem emojis em código, mensagens de erro ou logs
- Sem abstrações prematuras — três cópias similares antes de extrair
- Sem `any` em TypeScript — sempre tipar explicitamente
- Componentes React: PascalCase. Hooks: camelCase com `use`. Arquivos: kebab-case para utilitários
- CSS: CSS Modules para componentes novos (padrão já estabelecido no projeto)
- Sem `console.log` em produção — usar o logger do backend

---

## Regras de Segurança

- Nunca expor `SUPABASE_SERVICE_KEY` ou chaves Amadeus/Anthropic no frontend
- Todo endpoint do backend verifica o JWT Supabase antes de processar
- Nunca usar `localStorage` para dados de grupo — esses dados vão para o Supabase
- Localização sempre criptografada antes de sair do cliente (AES-256)
- Erros de API nunca expõem stack trace — logar internamente, retornar mensagem genérica
- RLS habilitado em todas as tabelas — checar `SPEC.md` para as políticas

---

## O que NÃO Fazer

- **Sem dados de exemplo (mock) no app** — a viagem demo do Rio foi removida; todo conteúdo vem do Supabase ou da IA
- **Não criar arquivos `.md`** sem que o usuário peça explicitamente
- **Não instalar dependências** sem confirmar com o usuário
- **Não usar `localStorage`** para dados que precisam ser compartilhados entre usuários
- **Não fazer `git push`** sem o usuário pedir explicitamente

---

## Variáveis de Ambiente

Frontend (`app/.env.local`):
```
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
VITE_BACKEND_URL=
```

Backend (`backend/.env`):
```
DATABASE_URL=          # Supabase Postgres connection string
SUPABASE_URL=
SUPABASE_SERVICE_KEY=  # Nunca expor no frontend
AMADEUS_CLIENT_ID=
AMADEUS_CLIENT_SECRET=
ANTHROPIC_API_KEY=
UPSTASH_REDIS_URL=
UPSTASH_REDIS_TOKEN=
LOCATION_ENCRYPTION_SECRET=
```
