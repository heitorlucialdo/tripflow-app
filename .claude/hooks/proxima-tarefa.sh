#!/bin/bash
# Abre cada sessão do Claude mostrando onde o plano de lançamento parou (PLAN.md).
# Vale para o Heitor e para o Kimura: cada um vê o que está livre e o que o outro já pegou.
plan="${CLAUDE_PROJECT_DIR:-.}/PLAN.md"
[ -f "$plan" ] || exit 0

quem=$(git -C "${CLAUDE_PROJECT_DIR:-.}" config user.name 2>/dev/null)
case "$quem" in
  *[Kk]imura*) eu="Kimura" ;;
  *) eu="Heitor" ;;
esac

# Só as tarefas das fases; a seção "Fora do plano" fica de fora.
# [ ] livre, [~] em andamento com alguém, [x] feita.
tasks=$(awk '/^## Fora do plano/{exit} /^- \[[ x~]\] P[0-2] · /' "$plan")
total=$(printf '%s\n' "$tasks" | grep -c '^- \[')
done_n=$(printf '%s\n' "$tasks" | grep -c '^- \[x\]')
abertas=$(printf '%s\n' "$tasks" | grep '^- \[ \]' | sed -e 's/^- \[ \] //' -e 's/ — .*//')
andamento=$(printf '%s\n' "$tasks" | grep '^- \[~\]' | sed -E 's/^- \[~\] (.*) — .*(Com [A-Z][a-z]+ desde [0-9\/]+).*/\1 (\2)/')

echo "HARNESS TRIPFLOW: a regra principal é executar o PLAN.md na ordem (fases; dentro da fase, P0 antes de P1)."
echo "Não fazer nada fora do plano: pedido novo vai para \"Fora do plano\" e só entra se o Heitor mandar."
echo "Sessão do $eu. Antes de começar: git switch develop && git pull --rebase. Programar na fix (ou branch saída da develop), juntar na develop e abrir PR para a main; nunca commitar na main. Para pegar uma tarefa, marcar [~] \"Com $eu desde DD/MM\" na develop e dar push antes de programar."
echo "Progresso: $done_n de $total tarefas feitas."
echo
if [ -n "$andamento" ]; then
  echo "Em andamento (não pegar a do outro):"
  printf '%s\n' "$andamento" | sed 's/^/  - /'
  echo
fi
echo "Próximas tarefas P0 livres do Claude:"
printf '%s\n' "$abertas" | grep '^P0' | grep -E '· (Claude|Heitor e Claude|Kimura) ·' | head -4 | sed 's/^/  - /'
echo
echo "Esperando o Heitor ou a equipe (P0):"
printf '%s\n' "$abertas" | grep '^P0' | grep -E '· (Heitor|Equipe) ·' | head -4 | sed 's/^/  - /'
