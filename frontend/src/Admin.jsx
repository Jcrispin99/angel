import { CalendarDays, Shuffle, Users, Trophy, Settings2 } from "lucide-react";
import { Badge, Button, Field, PageTitle } from "./shared";

function EventSettings({ state, act, busy }) {
  async function save(e) {
    e.preventDefault();
    await act(
      "settings",
      Object.fromEntries(new FormData(e.currentTarget)),
      "Datos de la celebración actualizados.",
    );
  }
  return (
    <section className="card">
      <div className="section-heading">
        <h2>
          <Settings2 size={20} /> La celebración
        </h2>
      </div>
      <form onSubmit={save} className="settings-form">
        <Field
          label="Nombre del evento"
          name="name"
          defaultValue={state.event.name}
          required
          maxLength={100}
        />
        <Field
          label="Fecha del intercambio"
          name="exchange_date"
          type="date"
          defaultValue={state.event.date || ""}
        />
        <Field
          label="Presupuesto en soles"
          name="budget"
          type="number"
          min="0"
          step="0.01"
          max="999999.99"
          defaultValue={state.event.budget}
          required
        />
        <Button
          secondary
          disabled={busy || state.event.registration !== "open"}
          type="submit"
        >
          Guardar datos
        </Button>
      </form>
    </section>
  );
}

function drawSummary(roster) {
  const pending = roster.filter((person) => person.approved && !person.drawn);
  return {
    drawn: roster.filter((person) => person.drawn).length,
    ready: pending.filter((person) => person.gift_count === 3).length,
    missing: pending.filter((person) => person.gift_count < 3).length,
  };
}

function RegistrationButton({ open, act, ask, busy }) {
  if (open)
    return (
      <Button
        secondary
        disabled={busy}
        onClick={() =>
          ask({
            title: "¿Cerrar las inscripciones?",
            message:
              "Nadie más podrá crear una cuenta. Quienes ya están inscritos pueden completar sus regalos y entrar en el próximo sorteo. Podrás reabrirlas cuando quieras.",
            action: () =>
              act(
                "event",
                { action: "close-registration" },
                "Inscripciones cerradas.",
              ),
          })
        }
      >
        Cerrar inscripciones
      </Button>
    );
  return (
    <Button
      secondary
      disabled={busy}
      onClick={() =>
        act(
          "event",
          { action: "reopen-registration" },
          "Inscripciones abiertas.",
        )
      }
    >
      Reabrir inscripciones
    </Button>
  );
}

function RegistrationControls({ state, act, ask, busy }) {
  const open = state.event.registration === "open";
  const { drawn, ready, missing } = drawSummary(state.roster);
  function requestDraw() {
    ask({
      title: "¿Sortear a los listos?",
      message: `Se sortearán ${ready} personas entre sí. Las parejas ya sorteadas no cambian y cada nueva asignación es definitiva.`,
      action: () =>
        act(
          "draw",
          {},
          "¡Sorteo realizado! Las personas sorteadas ya pueden ver a su amigo secreto.",
        ),
    });
  }
  return (
    <section className="card control-card">
      <CalendarDays />
      <h2>El intercambio</h2>
      <p>
        Sortea a quienes estén aprobados y tengan sus tres regalos. Repite el
        sorteo para sumar a quienes lleguen después.
      </p>
      <Badge muted={!open}>
        {open ? "Inscripciones abiertas" : "Inscripciones cerradas"}
      </Badge>
      <p className="small-note">
        {`${drawn} en el sorteo · ${ready} listos para sortear · ${missing} sin sus tres regalos`}
      </p>
      {ready === 1 && (
        <p className="small-note">
          Hay 1 persona lista: espera a otra persona para sortearla sin cambiar
          las parejas anteriores.
        </p>
      )}
      <div className="button-row">
        <Button disabled={busy || ready < 2} onClick={requestDraw}>
          <Shuffle size={17} /> Sortear a los listos
        </Button>
        <RegistrationButton open={open} act={act} ask={ask} busy={busy} />
      </div>
    </section>
  );
}

function VotingControls({ state, act, ask, busy }) {
  const phase = state.event.voting;
  function change() {
    const opening = phase === "nominations";
    ask({
      title: opening ? "¿Abrir la votación?" : "¿Publicar los resultados?",
      message: opening
        ? "Se cerrarán las categorías y nominaciones. Los participantes podrán emitir un voto definitivo por categoría."
        : "Se cerrarán los votos y se mostrarán los resultados a todo el equipo.",
      action: () =>
        act(
          "event",
          { action: opening ? "open-voting" : "publish-results" },
          opening ? "La votación está abierta." : "Resultados publicados.",
        ),
    });
  }
  return (
    <section className="card control-card">
      <Trophy />
      <h2>Los premios</h2>
      <p>
        Aprueba categorías, espera las nominaciones y luego invita al equipo a
        votar.
      </p>
      <Badge>
        {
          {
            nominations: "Recibiendo nominaciones",
            open: "Votación abierta",
            published: "Resultados publicados",
          }[phase]
        }
      </Badge>
      {phase !== "published" && (
        <div className="button-row">
          <Button secondary disabled={busy} onClick={change}>
            {phase === "nominations" ? "Abrir votación" : "Publicar resultados"}
          </Button>
        </div>
      )}
    </section>
  );
}

function drawStatus(person) {
  if (!person.approved) return { label: "Pendiente", muted: true };
  if (person.drawn) return { label: "En el sorteo", muted: false };
  if (person.gift_count < 3) return { label: "Faltan regalos", muted: true };
  return { label: "Listo para sortear", muted: false };
}

function RosterRow({ person, state, act, busy }) {
  const status = drawStatus(person);
  const locked =
    person.approved && (person.drawn || state.event.voting !== "nominations");
  return (
    <tr>
      <td>
        <strong>{person.name}</strong>
        <small>
          @{person.username} · {person.email}
        </small>
      </td>
      <td>{person.gift_count}/3</td>
      <td>
        <Badge muted={status.muted}>{status.label}</Badge>
      </td>
      <td>
        <button
          className="table-action"
          disabled={busy || locked}
          onClick={() =>
            act(
              "approve-participant",
              { id: person.id, approved: !person.approved },
              "Participación actualizada.",
            )
          }
        >
          {person.approved ? "Retirar aprobación" : "Aprobar"}
        </button>
      </td>
    </tr>
  );
}

function Roster({ state, act, busy }) {
  return (
    <section className="card">
      <div className="section-heading">
        <h2>
          <Users size={20} /> Participantes
        </h2>
        <Badge>{state.roster.length} registrados</Badge>
      </div>
      <p className="small-note">
        Verifica que cada cuenta corresponda a un trabajador. Solo los aprobados
        entran al sorteo y pueden votar.
      </p>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Trabajador</th>
              <th>Regalos</th>
              <th>Estado</th>
              <th>Acción</th>
            </tr>
          </thead>
          <tbody>
            {state.roster.map((person) => (
              <RosterRow
                key={person.id}
                person={person}
                state={state}
                act={act}
                busy={busy}
              />
            ))}
          </tbody>
        </table>
        {state.roster.length === 0 && (
          <p className="small-note">
            Todavía no hay trabajadores inscritos. Comparte el enlace de la
            aplicación.
          </p>
        )}
      </div>
    </section>
  );
}

function CategoryReview({ state, act, busy }) {
  return (
    <section className="card">
      <div className="section-heading">
        <h2>
          <Trophy size={20} /> Revisar categorías
        </h2>
      </div>
      {state.categories.map((category) => (
        <div className="review-row" key={category.id}>
          <div>
            <strong>{category.title}</strong>
            <small>
              {category.nominees.length} nominados ·{" "}
              {category.approved ? "Aprobada" : "Pendiente"}
            </small>
          </div>
          <Button
            secondary
            disabled={busy || state.event.voting !== "nominations"}
            onClick={() =>
              act(
                "approve-category",
                { id: category.id, approved: !category.approved },
                "Categoría actualizada.",
              )
            }
          >
            {category.approved ? "Retirar aprobación" : "Aprobar"}
          </Button>
        </div>
      ))}
      {!state.categories.length && (
        <p className="small-note">
          Las categorías propuestas por el equipo aparecerán aquí.
        </p>
      )}
    </section>
  );
}

export default function Admin({ state, act, ask, busy }) {
  return (
    <>
      <PageTitle
        eyebrow="PANEL DEL ORGANIZADOR"
        title="Todo listo para celebrar."
      >
        Gestiona el intercambio y los premios del equipo desde un solo lugar.
      </PageTitle>
      <div className="admin-stack">
        <EventSettings state={state} act={act} busy={busy} />
        <div className="control-grid">
          <RegistrationControls state={state} act={act} ask={ask} busy={busy} />
          <VotingControls state={state} act={act} ask={ask} busy={busy} />
        </div>
        <Roster state={state} act={act} busy={busy} />
        <CategoryReview state={state} act={act} busy={busy} />
        <p className="small-note">
          Para restablecer contraseñas o administrar accesos, visita la{" "}
          <a href="/admin/">administración de cuentas</a>.
        </p>
      </div>
    </>
  );
}
