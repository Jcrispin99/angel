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
      <p>Participa con tu DNI y comparte tus deseos de Navidad.</p>
      <Button disabled={!open} onClick={() => setMode("register")}>
        Crear mi cuenta <ArrowRight size={18} />
      </Button>
      <Button secondary onClick={() => setMode("worker-login")}>
        Ya tengo cuenta
      </Button>
      {!open && (
        <p className="small-note">
          Las inscripciones están cerradas. Los participantes pueden seguir
          ingresando.
        </p>
      )}
      <p className="auth-switch">
        <button onClick={() => setMode("login")}>Acceso administrador</button>
      </p>
      <div className="auth-note">✧ Hecho para celebrar en equipo</div>
    </>
  );
}

function AdminCredentials() {
  return (
    <>
      <Field
        label="Usuario"
        name="username"
        autoComplete="username"
        required
        maxLength={150}
      />
      <Field
        label="Contraseña"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        maxLength={128}
      />
    </>
  );
}

const FORM_COPY = {
  register: {
    title: "Crea tu cuenta",
    description:
      "Tu DNI de 8 dígitos y tu nombre completo. El organizador confirmará tu inscripción.",
    submit: "Registrarme",
  },
  "worker-login": {
    title: "Bienvenido de nuevo",
    description: "Ingresa el DNI con el que te registraste.",
    submit: "Entrar",
  },
  login: {
    title: "Acceso del administrador",
    description: "Usa tu usuario y contraseña para organizar la celebración.",
    submit: "Entrar",
  },
};

function DniField() {
  return (
    <Field
      label="DNI"
      name="dni"
      inputMode="numeric"
      autoComplete="off"
      pattern="[0-9]{8}"
      minLength={8}
      maxLength={8}
      placeholder="8 dígitos"
      required
    />
  );
}

function RegistrationFields() {
  return (
    <>
      <DniField />
      <Field
        label="Nombres"
        name="first_name"
        autoComplete="given-name"
        maxLength={80}
        required
      />
      <Field
        label="Apellidos"
        name="last_name"
        autoComplete="family-name"
        maxLength={80}
        required
      />
    </>
  );
}

const FIELDS = {
  register: RegistrationFields,
  "worker-login": DniField,
  login: AdminCredentials,
};

function AccountForm({ mode, setMode, busy, act }) {
  const copy = FORM_COPY[mode];
  const Fields = FIELDS[mode];
  async function submit(e) {
    e.preventDefault();
    await act(mode, Object.fromEntries(new FormData(e.currentTarget)));
  }
  return (
    <>
      <button className="back-link" onClick={() => setMode("welcome")}>
        <ArrowLeft size={15} /> Volver
      </button>
      <span className="eyebrow">NUESTRA NAVIDAD</span>
      <h2>{copy.title}</h2>
      <p>{copy.description}</p>
      <form onSubmit={submit} className="form-stack">
        <Fields />
        <Button disabled={busy} type="submit">
          {busy ? "Un momento…" : copy.submit}
          <ArrowRight size={18} />
        </Button>
      </form>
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
