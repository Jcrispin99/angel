import { useState } from "react";
import { ArrowRight, Gift, Heart, Sparkles, ArrowLeft } from "lucide-react";
import { Brand, Button, Field, GiftArt } from "./shared";

function Welcome({ setMode, open }) {
  return (
    <>
      <span className="eyebrow">LA MAGIA LA PONES TÚ</span>
      <h2>
        Un pequeño detalle.
        <br />
        Una gran sonrisa.
      </h2>
      <p>
        Crea tu cuenta, comparte tus deseos y descubre a quién le alegrarás esta
        Navidad.
      </p>
      <Button disabled={!open} onClick={() => setMode("register")}>
        Crear mi cuenta <ArrowRight size={18} />
      </Button>
      <Button secondary onClick={() => setMode("login")}>
        Ya tengo cuenta
      </Button>
      {!open && (
        <p className="small-note">
          Las inscripciones están cerradas. Si ya participas, inicia sesión.
        </p>
      )}
      <div className="auth-note">
        <span>✧</span> Hecho para celebrar en equipo
      </div>
    </>
  );
}

function RegistrationFields() {
  return (
    <>
      <Field
        label="Nombre completo"
        name="name"
        autoComplete="name"
        maxLength={150}
        required
      />
      <Field
        label="Correo de trabajo"
        name="email"
        type="email"
        autoComplete="email"
        required
        maxLength={254}
      />
    </>
  );
}

function Credentials({ register }) {
  return (
    <>
      <Field
        label="Usuario"
        name="username"
        autoComplete="username"
        maxLength={150}
        required
      />
      <Field
        label="Contraseña"
        name="password"
        type="password"
        autoComplete={register ? "new-password" : "current-password"}
        minLength={register ? 8 : undefined}
        maxLength={128}
        required
      />
      {register && (
        <>
          <Field
            label="Repite tu contraseña"
            name="password_confirm"
            type="password"
            autoComplete="new-password"
            minLength={8}
            maxLength={128}
            required
          />
          <p className="small-note">
            Usa al menos 8 caracteres. Evita contraseñas comunes o solo números.
          </p>
        </>
      )}
    </>
  );
}

const FORM_COPY = {
  register: {
    eyebrow: "TU NAVIDAD EMPIEZA AQUÍ",
    title: "Crea tu cuenta",
    description: "Elige tu usuario y contraseña para participar.",
    submit: "Registrarme",
    prompt: "¿Ya tienes cuenta?",
    switchLabel: "Inicia sesión",
    switchTo: "login",
  },
  login: {
    eyebrow: "QUÉ BUENO VERTE",
    title: "Bienvenido de nuevo",
    description: "Entra para continuar con la celebración.",
    submit: "Entrar",
    prompt: "¿Primera vez por aquí?",
    switchLabel: "Regístrate",
    switchTo: "register",
  },
};

function AccountForm({ mode, setMode, busy, act }) {
  const register = mode === "register";
  const copy = FORM_COPY[mode];
  async function submit(e) {
    e.preventDefault();
    await act(mode, Object.fromEntries(new FormData(e.currentTarget)));
  }
  return (
    <>
      <button className="back-link" onClick={() => setMode("welcome")}>
        <ArrowLeft size={15} /> Volver
      </button>
      <span className="eyebrow">{copy.eyebrow}</span>
      <h2>{copy.title}</h2>
      <p>{copy.description}</p>
      <form onSubmit={submit} className="form-stack">
        {register && <RegistrationFields />}
        <Credentials register={register} />
        <Button disabled={busy} type="submit">
          {busy ? "Un momento…" : copy.submit}
          <ArrowRight size={18} />
        </Button>
      </form>
      <p className="auth-switch">
        {copy.prompt}{" "}
        <button onClick={() => setMode(copy.switchTo)}>
          {copy.switchLabel}
        </button>
      </p>
    </>
  );
}

export default function Auth({ event, act, busy }) {
  const [mode, setMode] = useState("welcome");
  return (
    <div className="auth-page">
      <header className="auth-header">
        <Brand />
        <span className="season">
          <Sparkles size={15} /> EDICIÓN NAVIDEÑA
        </span>
      </header>
      <main className="auth-layout">
        <section className="auth-story">
          <span className="eyebrow">
            <span className="tiny-line" /> COMPARTIR NOS ACERCA
          </span>
          <h1>
            La magia está
            <br />
            en <em>dar.</em>
          </h1>
          <p>
            Un regalo pensado con cariño.
            <br />
            Un compañero por sorprender.
            <br />
            Una Navidad para recordar.
          </p>
          <GiftArt />
          <div className="story-bottom">
            <span>
              <Gift size={17} /> Amigo secreto
            </span>
            <span>
              <Heart size={17} /> Buenos deseos
            </span>
            <span>
              <Sparkles size={17} /> Nuestro equipo
            </span>
          </div>
        </section>
        <section className="auth-card card">
          {mode === "welcome" ? (
            <Welcome setMode={setMode} open={event.registration === "open"} />
          ) : (
            <AccountForm mode={mode} setMode={setMode} busy={busy} act={act} />
          )}
        </section>
      </main>
      <footer className="auth-footer">
        Pequeños gestos, grandes momentos.
        <span>Con cariño, el equipo IKOO.</span>
      </footer>
    </div>
  );
}
