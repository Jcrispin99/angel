import { useEffect, useState } from "react";
import {
  Home as HomeIcon,
  Gift,
  HeartHandshake,
  Trophy,
  Settings2,
  LogOut,
  Sparkles,
  RefreshCw,
  X,
} from "lucide-react";
import { request, loadSession } from "./api";
import Auth from "./Auth";
import { Home, Recipient } from "./Dashboard";
import Gifts from "./Gifts";
import Nominations from "./Nominations";
import Admin from "./Admin";
import { Brand, Button, Confirmation } from "./shared";

const NAVIGATION = [
  { id: "home", label: "Inicio", icon: HomeIcon },
  { id: "gifts", label: "Mis regalos", icon: Gift },
  { id: "recipient", label: "Mi amigo secreto", icon: HeartHandshake },
  { id: "nominations", label: "Nominaciones y votos", icon: Trophy },
];

function NavItem({ item, current, navigate }) {
  const Icon = item.icon;
  return (
    <button
      className={`nav-item ${current === item.id ? "active" : ""}`}
      aria-current={current === item.id ? "page" : undefined}
      onClick={() => navigate(item.id)}
    >
      <Icon size={19} />
      <span>{item.label}</span>
    </button>
  );
}

function Shell({ state, page, navigate, children, act, busy, refresh }) {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Brand />
        <div className="sidebar-label">NUESTRA NAVIDAD</div>
        <nav aria-label="Navegación principal">
          {NAVIGATION.map((item) => (
            <NavItem
              key={item.id}
              item={item}
              current={page}
              navigate={navigate}
            />
          ))}
          {state.me.is_staff && (
            <NavItem
              item={{ id: "admin", label: "Organizar evento", icon: Settings2 }}
              current={page}
              navigate={navigate}
            />
          )}
        </nav>
        <div className="sidebar-wish">
          <Sparkles size={21} />
          <p>
            La alegría se multiplica
            <br />
            cuando se comparte.
          </p>
          <span>FELICES FIESTAS</span>
        </div>
        <div className="profile">
          <span className="avatar">{state.me.name.slice(0, 1)}</span>
          <div>
            <strong>{state.me.name}</strong>
            <small>
              {state.me.is_staff ? "Organizador" : "Parte del equipo"}
            </small>
          </div>
          <button
            className="icon-button"
            aria-label="Cerrar sesión"
            disabled={busy}
            onClick={() => act("logout", {})}
          >
            <LogOut size={18} />
          </button>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <span>
            <span className="status-dot" />
            {state.event.name}
          </span>
          <button className="refresh" disabled={busy} onClick={refresh}>
            <RefreshCw size={15} />
            <span>Actualizar</span>
          </button>
        </header>
        <main className="main-content" id="main">
          {children}
        </main>
        <footer className="app-footer">
          IKOO · Celebrar también es compartir.
          <span>Hecho con espíritu navideño ✧</span>
        </footer>
      </div>
    </div>
  );
}

function Content({ page, state, act, ask, busy, navigate }) {
  if (page === "gifts")
    return (
      <Gifts
        key={JSON.stringify(state.gifts)}
        state={state}
        act={act}
        busy={busy}
      />
    );
  if (page === "recipient") return <Recipient state={state} />;
  if (page === "nominations")
    return <Nominations state={state} act={act} ask={ask} busy={busy} />;
  if (page === "admin" && state.me.is_staff)
    return <Admin state={state} act={act} ask={ask} busy={busy} />;
  return <Home state={state} navigate={navigate} />;
}

function Notice({ notice, close }) {
  if (!notice) return null;
  return (
    <div
      className={`notice ${notice.error ? "error" : "success"}`}
      role={notice.error ? "alert" : "status"}
    >
      <span>{notice.text}</span>
      <button aria-label="Cerrar mensaje" onClick={close}>
        <X size={18} />
      </button>
    </div>
  );
}

function AppContent({
  session,
  state,
  busy,
  refresh,
  page,
  navigate,
  act,
  ask,
}) {
  if (!session)
    return (
      <div className="loading-page">
        <Brand />
        <p>Preparando un poquito de magia…</p>
        <Button secondary disabled={busy} onClick={refresh}>
          Volver a intentar
        </Button>
      </div>
    );
  if (!state) return <Auth event={session.event} act={act} busy={busy} />;
  return (
    <Shell
      state={state}
      page={page}
      navigate={navigate}
      act={act}
      busy={busy}
      refresh={refresh}
    >
      <Content
        page={page}
        state={state}
        act={act}
        ask={ask}
        busy={busy}
        navigate={navigate}
      />
    </Shell>
  );
}

export default function App() {
  const [session, setSession] = useState(null);
  const [state, setState] = useState(null);
  const [page, setPage] = useState("home");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const [dialog, setDialog] = useState(null);

  async function reload() {
    const next = await loadSession();
    const data = next.authenticated ? await request("state") : null;
    setSession(next);
    setState(data);
  }
  async function refresh() {
    setBusy(true);
    try {
      await reload();
    } catch {
      setNotice({
        error: true,
        text: "No pudimos conectar. Revisa la conexión e intenta de nuevo.",
      });
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    refresh();
  }, []);

  async function act(path, data, message) {
    setBusy(true);
    setNotice(null);
    try {
      await request(path, data);
      await reload();
      if (["login", "worker-login", "register", "logout"].includes(path))
        setPage("home");
      if (message) setNotice({ error: false, text: message });
      return true;
    } catch (error) {
      setNotice({ error: true, text: error.message });
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function confirm() {
    await dialog.action();
    setDialog(null);
  }
  function navigate(next) {
    setPage(next);
    setNotice(null);
  }

  return (
    <>
      <a className="skip-link" href="#main">
        Saltar al contenido
      </a>
      <Notice notice={notice} close={() => setNotice(null)} />
      <AppContent
        session={session}
        state={state}
        busy={busy}
        refresh={refresh}
        page={page}
        navigate={navigate}
        act={act}
        ask={setDialog}
      />
      <Confirmation
        dialog={dialog}
        busy={busy}
        close={() => setDialog(null)}
        confirm={confirm}
      />
    </>
  );
}
