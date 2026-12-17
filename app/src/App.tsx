import { useState, useCallback, useEffect } from "react";
import { Mapa } from "./components/Mapa";
import { MinhasFotos } from "./components/MinhasFotos";
import { Gastos } from "./components/Gastos";
import { BottomNav } from "./components/BottomNav";
import { MenuLateral } from "./components/MenuLateral/MenuLateral";
import { InstallPrompt } from "./components/InstallPrompt";
import { Home } from "./components/Home/Home";
import { TripHero } from "./components/TripHero/TripHero";
import { RoteiroViagem } from "./components/RoteiroViagem/RoteiroViagem";
import { Orcamento } from "./components/Orcamento/Orcamento";
import type { Tab } from "./components/BottomNav";
import { Routes, Route, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "./hooks/useAuth";
import { useTrip } from "./hooks/useTrip";
import { ThemeToggle } from "./components/ThemeToggle";
import { Login } from "./pages/Login/Login";
import { SplashScreen } from "./components/SplashScreen/SplashScreen";
import { Cadastro } from "./pages/Cadastro/Cadastro";
import { NovaSenha } from "./pages/NovaSenha/NovaSenha";
import { Passagens } from "./pages/Passagens/Passagens";
import { Perfil } from "./pages/Perfil/Perfil";
import { Grupo } from "./pages/Grupo/Grupo";
import { NovaViagem } from "./pages/NovaViagem/NovaViagem";
import { Votacao } from "./pages/Votacao/Votacao";
import { EstiloRoteiro } from "./components/EstiloRoteiro/EstiloRoteiro";
import { AssistenteRoteiro } from "./components/AssistenteRoteiro/AssistenteRoteiro";
import { Sheet } from "./components/Sheet/Sheet";
import { Viagens } from "./pages/Viagens/Viagens";
import { Aceite } from "./pages/Aceite/Aceite";
import { SemConexao } from "./components/SemConexao/SemConexao";
import { Legal } from "./pages/Legal/Legal";
import { useOnboarding } from "./hooks/useOnboarding";
import { Convite } from "./pages/Convite/Convite";
import { ComoVai } from "./components/ComoVai/ComoVai";
import { Assistente } from "./components/Assistente/Assistente";
import { readPendingInvite } from "./lib/trip-context";
import { BoasVindas } from "./components/BoasVindas/BoasVindas";
import { useBackLayer } from "./hooks/useBackLayer";
import "./App.css";

const TABS: Tab[] = ["home", "roteiro", "fotos", "gastos", "mapa", "votacao", "orcamento", "passagens"];

function initialTab(): Tab {
  const param = new URLSearchParams(window.location.search).get("tab");
  return TABS.find((t) => t === param) ?? "home";
}

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const isInvite = location.pathname.startsWith("/convite/");

  const [showSplash, setShowSplash]   = useState(!isInvite);
  const handleSplashFinish = useCallback(() => setShowSplash(false), []);

  const [tab, setTab]                 = useState<Tab>(initialTab);
  const [menuOpen, setMenuOpen]       = useState(false);
  const [showPerfil, setShowPerfil]   = useState(false);
  const [showGrupo, setShowGrupo]     = useState(false);
  const [showViagens, setShowViagens] = useState(false);
  const [showComoVai, setShowComoVai] = useState(false);
  const [showAssistente, setShowAssistente] = useState(false);
  const { user, loading, unreachable, signOut } = useAuth();
  const onboarding                    = useOnboarding(user?.id ?? null);
  const [showNova, setShowNova]       = useState(false);
  const [showEstilo, setShowEstilo]   = useState(false);
  const [showAjuste, setShowAjuste]   = useState(false);

  function openTab(t: Tab) {
    setTab(t);
    window.scrollTo({ top: 0 });
  }

  useBackLayer(Boolean(user) && tab !== "home", () => openTab("home"));

  const { activeTrip, loading: tripsLoading, loadFailed, reloadTrips } = useTrip();

  // Quem clicou num convite e foi fazer login volta para o convite depois.
  useEffect(() => {
    if (!user || isInvite) return;
    const token = readPendingInvite();
    if (token) navigate(`/convite/${token}`, { replace: true });
  }, [user, isInvite, navigate]);

  // A internet voltou: refaz só o que falhou, sem a pessoa precisar tocar em nada
  const { step: onboardingStep, refresh: refreshOnboarding } = onboarding;
  useEffect(() => {
    const onOnline = () => {
      if (unreachable) window.location.reload();
      if (onboardingStep === "error") refreshOnboarding();
      if (loadFailed) reloadTrips();
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [unreachable, onboardingStep, refreshOnboarding, loadFailed, reloadTrips]);

  // Trocou de viagem ou de datas: o dia aberto na tela pode nem existir mais
  const tripKey = activeTrip ? `${activeTrip.id}:${activeTrip.start_date}:${activeTrip.end_date}` : "";

  const openCreateTrip = useCallback(() => { setShowViagens(false); setShowNova(true); }, []);

  const handleTab = useCallback((t: Tab) => {
    if (t === "grupo") { setShowGrupo(true); return; }
    setTab(t);
  }, []);

  if (location.pathname === "/termos")      return <Legal doc="termos" />;
  if (location.pathname === "/privacidade") return <Legal doc="privacidade" />;
  if (location.pathname === "/excluir-conta") return <Legal doc="exclusao" />;

  if (showSplash) return <SplashScreen onFinish={handleSplashFinish} />;

  // Espera as viagens carregarem para não piscar a demo antes da viagem real.
  if (loading || (user && (tripsLoading || onboarding.step === "loading"))) return (
    <div style={{ minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--night)" }}>
      <div style={{ width: 32, height: 32, border: "3px solid var(--line-strong)", borderTopColor: "var(--sky)", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
    </div>
  );

  // Vale também para quem chega por convite: ninguém entra numa viagem sem aceitar os termos.
  if (user && onboarding.step === "error") return (
    <SemConexao
      message="Não foi possível carregar sua conta. Confira a internet e tente de novo."
      onRetry={async () => { await Promise.all([onboarding.refresh(), reloadTrips()]); }}
      onSignOut={signOut}
    />
  );
  if (user && (onboarding.step === "terms" || onboarding.step === "identity")) return (
    <Aceite
      key={user.id}
      name={(user.user_metadata?.full_name as string | undefined) ?? null}
      email={user.email ?? ""}
      step={onboarding.step}
      onSaved={async () => {
        // Acabou de se cadastrar: segue para a primeira viagem, a não ser que já tenha uma ou venha de convite
        if (onboarding.step === "identity" && !activeTrip && !isInvite && !readPendingInvite()) setShowNova(true);
        await onboarding.refresh();
      }}
      onSignOut={signOut}
    />
  );

  if (isInvite) return (
    <Routes>
      <Route path="/convite/:token" element={<Convite />} />
    </Routes>
  );

  // Atalho só para ver a interface sem Supabase: VITE_SKIP_LOGIN=true no .env.local, e só em desenvolvimento.
  const skipLogin = import.meta.env.DEV && import.meta.env.VITE_SKIP_LOGIN === "true";

  // Recarregar em vez de só tentar: depois de uma falha, o cliente do Supabase recusa novas tentativas por até 1 minuto
  if (!user && unreachable) return (
    <SemConexao
      message="Sem internet. Sua conta e suas viagens estão salvas; é só conectar e tentar de novo."
      onRetry={async () => window.location.reload()}
    />
  );

  if (!user && !skipLogin) return (
    <Routes>
      <Route path="/login"       element={<Login />} />
      <Route path="/cadastro"    element={<Cadastro />} />
      <Route path="/nova-senha"  element={<NovaSenha />} />
      <Route path="*"            element={<Navigate to="/login" replace />} />
    </Routes>
  );

  if (user && loadFailed && !activeTrip) return (
    <SemConexao
      message="Não foi possível carregar suas viagens. Elas continuam salvas; confira a internet e tente de novo."
      onRetry={reloadTrips}
      onSignOut={signOut}
    />
  );

  if (showNova) return (
    <NovaViagem
      onClose={() => setShowNova(false)}
      canSkip={!activeTrip}
      onDone={() => { setShowNova(false); setTab("home"); window.scrollTo({ top: 0 }); }}
    />
  );

  return (
    <>
      {/* Hamburguer — top-left, sempre visível */}
      <button
        className="menu-btn"
        onClick={() => setMenuOpen(true)}
        aria-label="Abrir menu"
      >
        <span /><span /><span />
      </button>

      <ThemeToggle />

      {/* Menu lateral */}
      <MenuLateral
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        onOpenHome={() => openTab("home")}
        onOpenPerfil={() => setShowPerfil(true)}
        onOpenGrupo={() => setShowGrupo(true)}
        onOpenComoVai={() => setShowComoVai(true)}
        onOpenVotacao={() => openTab("votacao")}
        onOpenFotos={() => openTab("fotos")}
        onOpenViagens={() => setShowViagens(true)}
        onOpenPassagens={() => { setTab("passagens"); window.scrollTo({ top: 0 }); }}
      />

      {tab === "passagens" && <div className="tab-page"><Passagens key={activeTrip?.id ?? "sem-viagem"} /></div>}

      {!activeTrip && tab !== "passagens" && (
        <BoasVindas
          name={(user?.user_metadata?.full_name as string | undefined) ?? null}
          onCreate={openCreateTrip}
          onFlights={() => openTab("passagens")}
        />
      )}

      {activeTrip && (
        <>
          {tab === "home" && (
            <Home
              key={activeTrip.id}
              trip={activeTrip}
              onInvite={() => setShowGrupo(true)}
              onRoteiro={() => openTab("roteiro")}
              onVotar={() => openTab("votacao")}
              onGastos={() => openTab("gastos")}
              onMontarRoteiro={() => setShowEstilo(true)}
            />
          )}
          {tab === "roteiro" && (
            <>
              <TripHero
                trip={activeTrip}
                onBack={() => openTab("home")}
                onInvite={() => setShowGrupo(true)}
                onBudget={() => openTab("orcamento")}
                onChangeItinerary={() => setShowEstilo(true)}
                onAskAI={() => setShowAjuste(true)}
              />
              <RoteiroViagem key={tripKey} trip={activeTrip} onAskAI={() => setShowAjuste(true)} />
              <footer className="site-footer">TripFlow · {activeTrip.name}</footer>
            </>
          )}
          {tab === "gastos"    && <div className="tab-page"><Gastos /></div>}
          {tab === "mapa"      && <div className="tab-page"><Mapa key={`mapa-${tripKey}`} /></div>}
          {tab === "orcamento" && <div className="tab-page"><Orcamento trip={activeTrip} /></div>}
          {tab === "votacao"   && <Votacao key={tripKey} trip={activeTrip} onOpenRoteiro={() => openTab("roteiro")} />}
          {tab === "fotos"     && <div className="tab-page"><MinhasFotos key={activeTrip.id} trip={activeTrip} /></div>}

          <BottomNav tab={tab} setTab={handleTab} onAssistant={() => setShowAssistente(true)} />
        </>
      )}
      <InstallPrompt />

      {showPerfil   && <Perfil onClose={() => setShowPerfil(false)} />}
      {showGrupo    && <Grupo  onClose={() => setShowGrupo(false)} onOpenViagens={() => setShowViagens(true)} />}
      {showViagens  && (
        <Viagens
          onCreateNew={openCreateTrip}
          onClose={() => { setShowViagens(false); setTab("home"); }}
        />
      )}
      {showComoVai  && (
        <ComoVai
          onClose={() => setShowComoVai(false)}
          onGo={t => openTab(t === "home" ? "roteiro" : t)}
          onOpenViagens={() => setShowViagens(true)}
        />
      )}
      {activeTrip && showEstilo && (
        <Sheet title="Mudar roteiro" onClose={() => setShowEstilo(false)}>
          <EstiloRoteiro trip={activeTrip} replacing onDone={() => setShowEstilo(false)} />
        </Sheet>
      )}
      {activeTrip && showAjuste && <AssistenteRoteiro trip={activeTrip} onClose={() => setShowAjuste(false)} />}
      {showAssistente && <Assistente onClose={() => setShowAssistente(false)} onOpenViagens={() => setShowViagens(true)} />}
    </>
  );
}
