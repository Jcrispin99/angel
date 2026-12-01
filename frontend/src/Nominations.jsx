import { useState } from "react";
import { Plus, Trophy, Check, Vote } from "lucide-react";
import { Badge, Button, Empty, Field, PageTitle } from "./shared";

function Proposal({ act, busy }) {
  const [title, setTitle] = useState("");
  async function submit(e) {
    e.preventDefault();
    if (await act("categories", { title }, "Propuesta enviada al organizador."))
      setTitle("");
  }
  return (
    <form className="proposal card" onSubmit={submit}>
      <div>
        <h2>¿Se te ocurre un premio?</h2>
        <p>Propón una categoría con cariño y buen humor.</p>
      </div>
      <Field
        label="Nombre de la categoría"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Por ejemplo: El más galán"
        maxLength={80}
        required
      />
      <Button type="submit" disabled={busy}>
        <Plus size={17} /> Proponer
      </Button>
    </form>
  );
}

function NominateForm({ category, participants, act, busy }) {
  const [selected, setSelected] = useState("");
  const candidates = participants.filter(
    (person) => !category.nominees.some((nominee) => nominee.id === person.id),
  );
  async function submit(e) {
    e.preventDefault();
    if (
      await act(
        "nominate",
        { category_id: category.id, participant_id: Number(selected) },
        "Nominación guardada.",
      )
    )
      setSelected("");
  }
  return (
    <form onSubmit={submit} className="nominate-form">
      <label className="field">
        <span>Nominar a un compañero</span>
        <select
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
          required
        >
          <option value="">Selecciona una persona</option>
          {candidates.map((person) => (
            <option key={person.id} value={person.id}>
              {person.name}
            </option>
          ))}
        </select>
      </label>
      <Button secondary disabled={busy || !selected} type="submit">
        Nominar
      </Button>
    </form>
  );
}

function VoteChoice({ nominee, category, me, ask, act, busy }) {
  const chosen = category.my_vote === nominee.nomination_id;
  function choose() {
    ask({
      title: `¿Votar por ${nominee.name}?`,
      message: `Tu voto para “${category.title}” es definitivo. Solo puedes votar una vez en esta categoría.`,
      action: () =>
        act(
          "vote",
          { nomination_id: nominee.nomination_id },
          "Tu voto quedó registrado. ¡Gracias por participar!",
        ),
    });
  }
  return (
    <button
      className={`vote-choice ${chosen ? "chosen" : ""}`}
      disabled={
        busy ||
        Boolean(category.my_vote) ||
        nominee.id === me.participant_id ||
        !me.approved
      }
      onClick={choose}
    >
      <span className="avatar small">{nominee.name.slice(0, 1)}</span>
      <span>
        {nominee.name}
        {nominee.id === me.participant_id && <small>Ese eres tú</small>}
      </span>
      {chosen ? <Check size={19} /> : <span className="radio-circle" />}
    </button>
  );
}

function Nominees({ category, state, ask, act, busy }) {
  if (!category.nominees.length)
    return (
      <p className="small-note">
        Aún no hay nominados. ¡Dale la primera sorpresa a alguien!
      </p>
    );
  if (state.event.voting === "open")
    return (
      <div className="nominees">
        {category.nominees.map((n) => (
          <VoteChoice
            key={n.id}
            nominee={n}
            category={category}
            me={state.me}
            ask={ask}
            act={act}
            busy={busy}
          />
        ))}
      </div>
    );
  return (
    <div className="nominees">
      {category.nominees.map((n) => (
        <div className="nominee-row" key={n.id}>
          <span className="avatar small">{n.name.slice(0, 1)}</span>
          <span>{n.name}</span>
          {state.event.voting === "published" && (
            <strong>
              {n.votes} votos{" "}
              {category.winners.includes(n.id) && <Trophy size={16} />}
            </strong>
          )}
        </div>
      ))}
    </div>
  );
}

function CategoryCard({ category, state, act, ask, busy }) {
  return (
    <section className="card category-card">
      <div className="section-heading">
        <span className="award-icon">
          <Trophy size={22} />
        </span>
        <Badge muted={!category.approved}>
          {category.approved ? "Premio del equipo" : "Por aprobar"}
        </Badge>
      </div>
      <h2>{category.title}</h2>
      <Nominees
        category={category}
        state={state}
        ask={ask}
        act={act}
        busy={busy}
      />
      {category.my_vote && (
        <p className="vote-note">
          <Check size={15} /> Ya registraste tu voto
        </p>
      )}
      {state.event.voting === "nominations" &&
        category.approved &&
        state.me.approved && (
          <NominateForm
            category={category}
            participants={state.participants}
            act={act}
            busy={busy}
          />
        )}
    </section>
  );
}

const TITLES = {
  nominations: "Todos tenemos algo especial.",
  open: "Es momento de elegir.",
  published: "¡Un aplauso para el equipo!",
};
const DESCRIPTIONS = {
  nominations:
    "Propón premios y nomina a tus compañeros. Que no falte nadie por celebrar.",
  open: "Un voto por categoría. Elige con cariño: tu voto es privado y definitivo.",
  published:
    "Estos son los resultados. En caso de empate, compartimos el reconocimiento.",
};

export default function Nominations({ state, act, ask, busy }) {
  const phase = state.event.voting;
  return (
    <>
      <PageTitle eyebrow="LOS PREMIOS DEL EQUIPO" title={TITLES[phase]}>
        {DESCRIPTIONS[phase]}
      </PageTitle>
      {!state.me.approved && (
        <div className="info-strip">
          <Vote size={18} /> Para nominar y votar, el organizador debe aprobar
          tu participación.
        </div>
      )}
      {phase === "nominations" && state.me.approved && (
        <Proposal act={act} busy={busy} />
      )}
      <div className="category-grid">
        {state.categories.map((category) => (
          <CategoryCard
            key={category.id}
            category={category}
            state={state}
            act={act}
            ask={ask}
            busy={busy}
          />
        ))}
      </div>
      {!state.categories.length && (
        <section className="card">
          <Empty icon={Trophy} title="Cada equipo tiene sus estrellas">
            Aquí aparecerán las categorías para nominar y celebrar a tus
            compañeros.
          </Empty>
        </section>
      )}
    </>
  );
}
