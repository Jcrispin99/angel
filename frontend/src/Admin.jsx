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

function RegistrationControls({ state, act, ask, busy }) {
  const phase = state.event.registration;
  function requestDraw() {
    ask({
      title: "¿Realizar el sorteo?",
      message:
        "Se asignará un destinatario a cada participante aprobado. Las asignaciones son definitivas y se mostrarán en privado a cada persona.",
      action: () =>
        act(
          "draw",
          {},
          "¡Sorteo realizado! Cada persona ya puede consultar a su amigo secreto.",
        ),
    });
  }
  function close() {
    ask({
      title: "¿Cerrar las inscripciones?",
      message:
        "Se cerrará el registro de cuentas y la edición de regalos. Podrás reabrir antes del sorteo.",
      action: () =>
        act(
          "event",
          { action: "close-registration" },
          "Inscripciones cerradas.",
        ),
    });
  }
  return (
    <section className="card control-card">
      <CalendarDays />
      <h2>El intercambio</h2>
      <p>
        Aprueba a los trabajadores y revisa que todos tengan tres regalos antes
        de sortear.
      </p>
      <Badge>
        {
          {
            open: "Inscripciones abiertas",
            closed: "Listos para el sorteo",
            drawn: "Sorteo realizado",
          }[phase]
        }
      </Badge>
      <div className="button-row">
        {phase === "open" && (
          <Button secondary disabled={busy} onClick={close}>
            Cerrar inscripciones
          </Button>
        )}
        {phase === "closed" && (
          <>
            <Button disabled={busy} onClick={requestDraw}>
              <Shuffle size={17} /> Realizar sorteo
            </Button>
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
              Reabrir
            </Button>
          </>
        )}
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

function Roster({ state, act, busy }) {
  const editable =
    state.event.registration === "open" && state.event.voting === "nominations";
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
              <tr key={person.id}>
                <td>
                  <strong>{person.name}</strong>
                  <small>
                    @{person.username} · {person.email}
                  </small>
                </td>
                <td>{person.gift_count}/3</td>
                <td>
                  <Badge muted={!person.approved}>
                    {person.approved ? "Aprobado" : "Pendiente"}
                  </Badge>
                </td>
                <td>
                  <button
                    className="table-action"
                    disabled={busy || !editable}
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
