#!/bin/bash
# Abre cada sessão do Claude mostrando onde o plano de lançamento parou (PLAN.md).
plan="${CLAUDE_PROJECT_DIR:-.}/PLAN.md"
[ -f "$plan" ] || exit 0

# Só as tarefas das fases; a seção "Fora do plano" fica de fora.
tasks=$(awk '/^## Fora do plano/{exit} /^- \[[ x]\] P[0-2] · /' "$plan")
total=$(printf '%s\n' "$tasks" | grep -c '^- \[')
done_n=$(printf '%s\n' "$tasks" | grep -c '^- \[x\]')
abertas=$(printf '%s\n' "$tasks" | grep '^- \[ \]' | sed -e 's/^- \[ \] //' -e 's/ — .*//')

echo "HARNESS TRIPFLOW: a regra principal é executar o PLAN.md na ordem (fases; dentro da fase, P0 antes de P1)."
echo "Não fazer nada fora do plano: pedido novo vai para \"Fora do plano\" e só entra se o Heitor mandar."
echo "Progresso: $done_n de $total tarefas feitas."
echo
echo "Próximas tarefas P0 do Claude:"
printf '%s\n' "$abertas" | grep '^P0' | grep -E '· (Claude|Heitor e Claude) ·' | head -4 | sed 's/^/  - /'
echo
echo "Esperando o Heitor ou a equipe (P0):"
printf '%s\n' "$abertas" | grep '^P0' | grep -E '· (Heitor|Equipe) ·' | head -4 | sed 's/^/  - /'
