import { useCallback, useState, type ReactNode } from "react";
import { useOpenPanel } from "../hooks/useExpandable";
import { useBackLayer } from "../hooks/useBackLayer";
import { useAuth } from "../hooks/useAuth";
import { useTrip } from "../hooks/useTrip";
import { useTripBalance } from "../hooks/useTripBalance";
import { useTripRows } from "../hooks/useTripRows";
import { supabase } from "../lib/supabase";
import { buildPixPayload } from "../lib/pix";
import { formatDay, memberLabel, toDayString, type Trip } from "../lib/trip-context";
import type { ExpenseDraft, TripBalance } from "../lib/api";
import { LancamentoRapido } from "./LancamentoRapido/LancamentoRapido";
import { brl, moneyText, parseMoney } from "../lib/money";
import { ConfirmarApagar } from "./ConfirmarApagar/ConfirmarApagar";
import { Icon } from "./Icon";

const CATEGORIAS = ["Comida", "Atração", "Transporte", "Hospedagem", "Compras", "Bebida", "Outros"];

interface Person {
  id: string;
  label: string;
  pixKey: string | null;
}

interface ExpenseItem {
  id: string;
  descricao: string;
  valor: number;
  categoria: string;
  pagadorId: string;
  participantes: string[];
  data: string;
  dia: string;
  canEdit: boolean;
}

interface SettlementItem {
  id: string;
  from: string;
  to: string;
  amount: number;
  confirmed: boolean;
}

interface NewExpense {
  descricao: string;
  valor: number;
  categoria: string;
  pagadorId: string;
  participantes: string[];
  data: string;
}

interface SettlementActions {
  pay: (to: string, amount: number) => Promise<void>;
  confirm: (id: string) => Promise<void>;
  cancel: (id: string) => Promise<void>;
}

// ─── Tela de gastos (mesma interface para a viagem demo e a viagem real) ──────

interface ViewProps {
  people: Person[];
  // Excluíram a conta: entram nas contas antigas, não em gasto novo
  former: Person[];
  gastos: ExpenseItem[];
  // null = o backend ainda não respondeu
  balance: TripBalance | null;
  balanceError: string | null;
  onRetryBalance: () => void;
  acertos?: SettlementItem[];
  me?: string | null;
  pixDescription?: string;
  onAdd: (g: NewExpense) => Promise<void> | void;
  onEdit: (id: string, g: NewExpense) => Promise<void> | void;
  onRemove: (id: string) => Promise<void> | void;
  actions?: SettlementActions;
  renderQuickEntry?: (fill: (d: ExpenseDraft) => void) => ReactNode;
}

function GastosView({ people, former, gastos, balance, balanceError, onRetryBalance, acertos = [], me = null, pixDescription, onAdd, onEdit, onRemove, actions, renderQuickEntry }: ViewProps) {
  const ids = people.map(p => p.id);
  const everyone = [...people, ...former];
  const [tab, setTab]               = useState<"lista" | "novo" | "divisao">("lista");
  const [descricao, setDescricao]   = useState("");
  const [valor, setValor]           = useState("");
  const [categoria, setCategoria]   = useState(CATEGORIAS[0]);
  const [pagador, setPagador]       = useState(me && ids.includes(me) ? me : ids[0] ?? "");
  const [participantes, setPartic]  = useState<string[]>(ids);
  const [data, setData]             = useState(toDayString(new Date()));
  const [saving, setSaving]         = useState(false);
  const [error, setError]           = useState<string | null>(null);
  const [editing, setEditing]       = useState<ExpenseItem | null>(null);
  const [removing, setRemoving]     = useState<ExpenseItem | null>(null);
  const [openPanel, setPixOpen]     = useOpenPanel();
  const pixOpen = openPanel?.startsWith("pix:") ? openPanel.slice(4) : null;
  const [copied, setCopied]         = useState<string | null>(null);

  const nome = (id: string) => everyone.find(p => p.id === id)?.label ?? "Ex-membro";

  // Num gasto antigo, quem saiu do grupo continua na conta até alguém tirar
  const kept = editing ? [editing.pagadorId, ...editing.participantes].filter(id => !ids.includes(id)) : [];
  const choices: Person[] = [...people, ...[...new Set(kept)].map(id => ({ id, label: nome(id), pixKey: null }))];

  function clearForm() {
    setEditing(null);
    setDescricao(""); setValor(""); setCategoria(CATEGORIAS[0]); setPartic(ids);
    setPagador(me && ids.includes(me) ? me : ids[0] ?? "");
    setData(toDayString(new Date()));
    setError(null);
  }

  function startEdit(g: ExpenseItem) {
    setEditing(g);
    setDescricao(g.descricao); setValor(moneyText(g.valor)); setCategoria(g.categoria);
    setPagador(g.pagadorId); setPartic(g.participantes); setData(g.dia);
    setError(null);
    setTab("novo");
    window.scrollTo({ top: 0 });
  }

  // Sair da edição não pode deixar o gasto antigo preenchido como se fosse um novo
  function openTab(next: "lista" | "novo" | "divisao") {
    if (editing) clearForm();
    setTab(next);
  }

  useBackLayer(Boolean(editing), () => openTab("lista"));

  function fillFromDraft(d: ExpenseDraft) {
    setEditing(null);
    setDescricao(d.descricao);
    setValor(moneyText(d.valor));
    setCategoria(CATEGORIAS.includes(d.categoria) ? d.categoria : "Outros");
    if (ids.includes(d.pago_por)) setPagador(d.pago_por);
    const parts = d.participantes.filter(p => ids.includes(p));
    setPartic(parts.length > 0 ? parts : ids);
    if (/^\d{4}-\d{2}-\d{2}$/.test(d.data)) setData(d.data);
    setError(null);
    setTab("novo");
  }

  const valorNum = parseMoney(valor);

  async function addGasto() {
    if (!descricao.trim() || !valorNum || participantes.length === 0 || !pagador) return;
    setSaving(true); setError(null);
    try {
      const gasto = { descricao: descricao.trim(), valor: valorNum, categoria, pagadorId: pagador, participantes, data };
      if (editing) await onEdit(editing.id, gasto);
      else await onAdd(gasto);
      clearForm();
      setTab("lista");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível salvar.");
    } finally {
      setSaving(false);
    }
  }

  const closeRemoving = useCallback(() => setRemoving(null), []);

  async function run(fn: () => Promise<void> | void) {
    setError(null);
    try { await fn(); } catch (e) { setError(e instanceof Error ? e.message : "Algo deu errado."); }
  }

  async function copy(code: string, key: string) {
    await navigator.clipboard.writeText(code);
    setCopied(key);
    setTimeout(() => setCopied(null), 2000);
  }

  const transfers = balance?.transfers ?? [];
  const pendentes = acertos.filter(a => !a.confirmed);

  return (
    <section className="gastos-section">
      <div className="gastos-header">
        <div>
          <h2 className="gastos-title">Divisão de Gastos</h2>
          <p className="gastos-desc">Controle quanto cada um gastou e acerte por Pix</p>
        </div>
      </div>

      {renderQuickEntry?.(fillFromDraft)}

      <div className="gastos-resumo-bar">
        <div className="gastos-resumo-item">
          <span className="gastos-resumo-num">{balance ? brl(balance.total) : "..."}</span>
          <span className="gastos-resumo-label">Total gasto</span>
        </div>
        <div className="gastos-resumo-div" />
        <div className="gastos-resumo-item">
          <span className="gastos-resumo-num">{balance ? brl(balance.perPerson) : "..."}</span>
          <span className="gastos-resumo-label">Por pessoa</span>
        </div>
        <div className="gastos-resumo-div" />
        <div className="gastos-resumo-item">
          <span className="gastos-resumo-num">{gastos.length}</span>
          <span className="gastos-resumo-label">Lançamentos</span>
        </div>
      </div>

      <div className="gastos-tabs">
        <button className={`gastos-tab ${tab === "lista" ? "active" : ""}`}   onClick={() => openTab("lista")}>Lista</button>
        <button className={`gastos-tab ${tab === "novo" ? "active" : ""}`}    onClick={() => openTab("novo")}>Novo</button>
        <button className={`gastos-tab ${tab === "divisao" ? "active" : ""}`} onClick={() => openTab("divisao")}>Quem deve</button>
      </div>

      {error && <p className="gastos-vazio" style={{ color: "var(--sunset)" }}>{error}</p>}

      {tab === "lista" && (
        <div className="gastos-lista">
          {gastos.length === 0 && <p className="gastos-vazio">Nenhum gasto ainda. Adicione o primeiro!</p>}
          {gastos.map(g => (
            <div key={g.id} className="gasto-item">
              {/* A caixa comporta só a inicial; o nome da categoria vai na linha de detalhes. */}
              <div className="gasto-cat" aria-hidden="true">{g.categoria.charAt(0)}</div>
              <div className="gasto-info">
                <span className="gasto-desc">{g.descricao}</span>
                <span className="gasto-meta">
                  {g.categoria} · {g.data} · Pago por {nome(g.pagadorId)} · {g.participantes.length} {g.participantes.length === 1 ? "pessoa" : "pessoas"}
                </span>
              </div>
              <div className="gasto-right">
                <span className="gasto-valor">{brl(g.valor)}</span>
                {g.canEdit && (
                  <div className="gasto-acoes">
                  <button className="gasto-edit" onClick={() => startEdit(g)} aria-label={`Editar ${g.descricao}`}>Editar</button>
                  <button className="gasto-del" onClick={() => setRemoving(g)} title="Remover" aria-label="Remover gasto"><Icon name="close" size={14} /></button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {removing && (
        <ConfirmarApagar
          title={`Apagar "${removing.descricao}"?`}
          text={`O gasto de ${brl(removing.valor)} some para o grupo todo e as contas mudam. Não dá para desfazer.`}
          onConfirm={() => run(() => onRemove(removing.id))}
          onClose={closeRemoving}
        />
      )}

      {tab === "novo" && (
        <div className="gasto-form">
          {editing && <h3 className="divisao-sub">Editar gasto</h3>}
          <label className="gasto-label">
            Descrição
            <input className="gasto-input" placeholder="Ex: Almoço no Parque Lage" value={descricao}
              onChange={e => setDescricao(e.target.value)} maxLength={120} />
          </label>

          <div className="gasto-row">
            <label className="gasto-label" style={{ flex: 1 }}>
              Valor (R$)
              <input className="gasto-input" inputMode="decimal" maxLength={14} aria-describedby="gasto-valor-lido"
                placeholder="0,00" value={valor} onChange={e => setValor(e.target.value)} />
              <span id="gasto-valor-lido" style={valorNum === undefined ? { color: "var(--danger)" } : undefined}>
                {valorNum === undefined ? "Digite um valor como 80 ou 1.250,50." : valorNum ? brl(valorNum) : ""}
              </span>
            </label>
            <label className="gasto-label" style={{ flex: 1 }}>
              Categoria
              <select className="gasto-input" value={categoria} onChange={e => setCategoria(e.target.value)}>
                {CATEGORIAS.map(c => <option key={c}>{c}</option>)}
              </select>
            </label>
          </div>

          <div className="gasto-row">
            <label className="gasto-label" style={{ flex: 1 }}>
              Quem pagou?
              <select className="gasto-input" value={pagador} onChange={e => setPagador(e.target.value)}>
                {choices.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
              </select>
            </label>
            <label className="gasto-label" style={{ flex: 1 }}>
              Data
              <input className="gasto-input" type="date" value={data} onChange={e => setData(e.target.value)} />
            </label>
          </div>

          <div className="gasto-label">
            Dividir entre:
            <div className="gasto-participantes">
              {choices.map(p => (
                <label key={p.id} className={`gasto-check-label ${participantes.includes(p.id) ? "checked" : ""}`}>
                  <input
                    type="checkbox"
                    checked={participantes.includes(p.id)}
                    onChange={() => setPartic(prev => prev.includes(p.id) ? prev.filter(x => x !== p.id) : [...prev, p.id])}
                  />
                  {p.label}
                </label>
              ))}
            </div>
          </div>

          <button className="gasto-btn-add" onClick={addGasto}
            disabled={saving || !descricao.trim() || !valorNum || participantes.length === 0 || !pagador}>
            {saving ? "Salvando..." : editing ? "Salvar mudanças" : "✓ Adicionar gasto"}
          </button>
          {editing && <button className="gastos-tab" style={{ minHeight: 44 }} onClick={() => openTab("lista")} disabled={saving}>Cancelar</button>}
        </div>
      )}

      {tab === "divisao" && (
        <div className="divisao-wrap">
          {!balance && !balanceError && <p className="gastos-vazio">Calculando...</p>}
          {balanceError && (
            <p className="gastos-vazio" role="alert">
              {balanceError} <button className="gastos-tab active" onClick={onRetryBalance}>Tentar de novo</button>
            </p>
          )}

          {balance && transfers.length === 0 && balance.total === 0 && <p className="gastos-vazio">Adicione gastos para ver a divisão.</p>}
          {balance && transfers.length === 0 && balance.total > 0 && (
            <div className="divisao-ok">
              <span className="divisao-ok-icon">🎉</span>
              <p>Tudo quitado! Ninguém deve nada a ninguém.</p>
            </div>
          )}

          {transfers.length > 0 && (
            <>
              <p className="divisao-hint">Para quitar todas as contas, basta fazer as transferências abaixo:</p>
              {transfers.map(t => {
                const key = `${t.from}-${t.to}`;
                const credor = people.find(p => p.id === t.to);
                const pendente = pendentes.find(a => a.from === t.from && a.to === t.to);
                const pix = credor?.pixKey
                  ? buildPixPayload({ key: credor.pixKey, receiverName: credor.label, amount: t.amount, description: pixDescription })
                  : null;
                // Conta excluída não confirma pagamento: o app não tem como fechar esse acerto
                const semConta = former.some(p => p.id === t.from || p.id === t.to);
                const souDevedor = Boolean(actions && me === t.from && !semConta);

                return (
                  <div key={key} className="divisao-item" style={{ flexDirection: "column", alignItems: "stretch" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: ".75rem", flexWrap: "wrap" }}>
                      <span className="divisao-de">{nome(t.from)}</span>
                      <span className="divisao-arrow">→</span>
                      <span className="divisao-para">{nome(t.to)}</span>
                      <span className="divisao-val">{brl(t.amount)}</span>
                    </div>

                    {semConta && <p className="divisao-hint">Uma das pessoas excluiu a conta. Combinem esse valor fora do app.</p>}

                    {pendente && !semConta && (
                      <p className="divisao-hint">
                        {nome(t.from)} avisou que pagou {brl(pendente.amount)} · aguardando {nome(t.to)} confirmar
                      </p>
                    )}

                    {souDevedor && !pendente && (
                      <div style={{ display: "flex", gap: ".5rem", flexWrap: "wrap" }}>
                        {pix
                          ? <button className="gastos-tab active" style={{ flex: 1 }} onClick={() => setPixOpen(pixOpen === key ? null : `pix:${key}`)}>
                              Pagar com Pix
                            </button>
                          : <span className="divisao-hint" style={{ flex: 1 }}>{nome(t.to)} ainda não cadastrou chave Pix no perfil.</span>}
                        <button className="gastos-tab" style={{ flex: 1 }} onClick={() => run(() => actions!.pay(t.to, t.amount))}>
                          Já paguei
                        </button>
                      </div>
                    )}

                    {souDevedor && pix && pixOpen === key && !pendente && (
                      <div style={{ display: "flex", flexDirection: "column", gap: ".5rem" }}>
                        <p className="divisao-hint">Copie o código e cole na área Pix do seu banco (Pix copia e cola). O valor já vai preenchido.</p>
                        <code style={{ fontSize: ".72rem", wordBreak: "break-all", padding: ".6rem", borderRadius: 10, background: "var(--surface-2)", color: "var(--ink-2)" }}>
                          {pix}
                        </code>
                        <button className="gasto-btn-add" onClick={() => copy(pix, key)}>
                          {copied === key ? "Código copiado!" : "Copiar código Pix"}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </>
          )}

          {actions && pendentes.length > 0 && (
            <div className="divisao-por-pessoa">
              <h3 className="divisao-sub">Pagamentos aguardando confirmação</h3>
              {pendentes.map(a => (
                <div key={a.id} className="divisao-pessoa-row" style={{ flexWrap: "wrap" }}>
                  <span className="divisao-pessoa-nome">{nome(a.from)} → {nome(a.to)}</span>
                  <span className="divisao-pessoa-meta">{brl(a.amount)}</span>
                  {me === a.to && (
                    <span style={{ display: "flex", gap: ".4rem" }}>
                      <button className="gastos-tab active" onClick={() => run(() => actions.confirm(a.id))}>Recebi</button>
                      <button className="gastos-tab" onClick={() => run(() => actions.cancel(a.id))}>Não recebi</button>
                    </span>
                  )}
                  {me === a.from && (
                    <button className="gastos-tab" onClick={() => run(() => actions.cancel(a.id))}>Desfazer</button>
                  )}
                </div>
              ))}
            </div>
          )}

          {balance && balance.total > 0 && (
            <div className="divisao-por-pessoa">
              <h3 className="divisao-sub">Gasto total por pessoa</h3>
              {everyone.map(p => {
                const conta = balance.people.find(x => x.userId === p.id);
                const pagou = conta?.paid ?? 0;
                const consumiu = conta?.share ?? 0;
                const saldo = pagou - consumiu;
                return (
                  <div key={p.id} className="divisao-pessoa-row">
                    <span className="divisao-pessoa-nome">{p.label}</span>
                    <span className="divisao-pessoa-meta">pagou {brl(pagou)} · consumiu {brl(consumiu)}</span>
                    <span className={`divisao-pessoa-saldo ${saldo >= 0 ? "positivo" : "negativo"}`}>
                      {saldo >= 0 ? `+${brl(saldo)}` : `-${brl(Math.abs(saldo))}`}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

// ─── Viagem real: Supabase com atualização em tempo real ──────────────────────

interface ExpenseRow {
  id: string;
  description: string;
  amount: number | string;
  category: string;
  paid_by: string;
  participants: string[];
  date: string;
  created_by: string | null;
}

interface SettlementRow {
  id: string;
  from_user: string;
  to_user: string;
  amount: number | string;
  confirmed_at: string | null;
}

function TripGastos({ trip }: { trip: Trip }) {
  const { user } = useAuth();
  const { members, formerMembers, isAdmin } = useTrip();
  const me = user?.id ?? null;

  const { rows: expenses } = useTripRows<ExpenseRow>("expenses", trip.id, [
    { column: "date", ascending: false },
    { column: "created_at", ascending: false },
  ]);
  const { balance, error: balanceError, reload: reloadBalance } = useTripBalance(trip.id);
  const { rows: settlements } = useTripRows<SettlementRow>("settlements", trip.id, [{ column: "created_at" }]);

  const people: Person[] = members.map(m => ({ id: m.user_id, label: memberLabel(m), pixKey: m.pix_key }));
  const former: Person[] = formerMembers.map(m => ({ id: m.user_id, label: `${memberLabel(m)} (conta excluída)`, pixKey: null }));

  async function check(promise: PromiseLike<{ error: unknown }>, msg: string) {
    const { error } = await promise;
    if (error) throw new Error(msg);
  }

  const actions: SettlementActions = {
    pay: (to, amount) => check(
      supabase.from("settlements").insert({ trip_id: trip.id, from_user: me, to_user: to, amount }),
      "Não foi possível registrar o pagamento.",
    ),
    confirm: id => check(
      supabase.from("settlements").update({ confirmed_at: new Date().toISOString() }).eq("id", id),
      "Não foi possível confirmar.",
    ),
    cancel: id => check(
      supabase.from("settlements").delete().eq("id", id),
      "Não foi possível desfazer.",
    ),
  };

  if (people.length === 0) return <section className="gastos-section"><p className="gastos-vazio">Carregando o grupo...</p></section>;

  return (
    <GastosView
      key={people.map(p => p.id).join(",")}
      people={people}
      former={former}
      me={me}
      pixDescription={trip.name}
      balance={balance}
      balanceError={balanceError}
      onRetryBalance={reloadBalance}
      gastos={expenses.map(e => ({
        id: e.id,
        descricao: e.description,
        valor: Number(e.amount),
        categoria: e.category,
        pagadorId: e.paid_by,
        participantes: e.participants,
        data: formatDay(e.date, { day: "2-digit", month: "2-digit" }),
        dia: e.date,
        canEdit: isAdmin || me === e.paid_by || me === e.created_by,
      }))}
      acertos={settlements.map(s => ({
        id: s.id, from: s.from_user, to: s.to_user, amount: Number(s.amount), confirmed: Boolean(s.confirmed_at),
      }))}
      onAdd={g => check(
        supabase.from("expenses").insert({
          trip_id: trip.id,
          description: g.descricao,
          amount: g.valor,
          category: g.categoria,
          paid_by: g.pagadorId,
          participants: g.participantes,
          date: g.data,
          created_by: me,
        }),
        "Não foi possível salvar o gasto.",
      )}
      onEdit={async (id, g) => {
        const { data, error } = await supabase.from("expenses").update({
          description: g.descricao,
          amount: g.valor,
          category: g.categoria,
          paid_by: g.pagadorId,
          participants: g.participantes,
          date: g.data,
        }).eq("id", id).select("id");
        // Sem permissão, o RLS não dá erro: só não altera nada
        if (error || !data?.length) throw new Error("Não foi possível salvar o gasto.");
      }}
      onRemove={id => check(supabase.from("expenses").delete().eq("id", id), "Não foi possível remover.")}
      actions={actions}
      renderQuickEntry={fill => <LancamentoRapido tripId={trip.id} onDraft={fill} />}
    />
  );
}

export function Gastos() {
  const { activeTrip } = useTrip();
  return activeTrip ? <TripGastos trip={activeTrip} /> : null;
}
