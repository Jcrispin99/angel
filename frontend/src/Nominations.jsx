import SearchSelect from "./SearchSelect";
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

function NominateForm({ category, state, act, ask, busy }) {
  const [selected, setSelected] = useState("");
  const candidates = state.participants.filter(
    (person) => person.approved && person.id !== state.me.participant_id,
  );
  function submit(e) {
    e.preventDefault();
    const person = candidates.find(({ id }) => String(id) === selected);
    if (!person) return;
    ask({
      title: `¿Nominar a ${person.name}?`,
      message: `Tu nominación en “${category.title}” cuenta como tu voto y es definitiva. Solo eliges a una persona por categoría.`,
      action: () =>
        act(
          "nominate",
          { category_id: category.id, participant_id: person.id },
          "Tu voto quedó registrado. ¡Gracias por participar!",
        ),
    });
  }
  return (
    <form onSubmit={submit} className="nominate-form">
      <SearchSelect
        label="Elige a un compañero"
        options={candidates.map((person) => ({
          value: String(person.id),
          label: person.name,
        }))}
        value={selected}
        onChange={setSelected}
        disabled={busy}
      />
      <Button secondary disabled={busy || !selected} type="submit">
        Nominar
      </Button>
    </form>
  );
}

function voteLabel(votes) {
  return `${votes} ${votes === 1 ? "voto" : "votos"}`;
}

function Nominees({ category, state }) {
  if (!category.nominees.length)
    return (
      <p className="small-note">
        Aún no hay nominados. ¡Dale la primera sorpresa a alguien!
      </p>
    );
  const published = state.event.voting === "published";
  return (
    <div className="nominees">
      {category.nominees.map((n) => (
        <div className="nominee-row" key={n.id}>
          <span className="avatar small">{n.name.slice(0, 1)}</span>
          <span>{n.name}</span>
          {published && (
            <strong>
              {voteLabel(n.votes)}{" "}
              {category.winners.includes(n.id) && <Trophy size={16} />}
            </strong>
          )}
        </div>
      ))}
    </div>
  );
}

function MyVote({ category }) {
  const chosen = category.nominees.find(({ id }) => id === category.my_vote);
  if (!chosen) return null;
  return (
    <p className="vote-note">
      <Check size={15} /> Tu voto: {chosen.name}
    </p>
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
      <Nominees category={category} state={state} />
      <MyVote category={category} />
      {state.event.voting === "nominations" &&
        category.approved &&
        state.me.approved &&
        !category.my_vote && (
          <NominateForm
            category={category}
            state={state}
            act={act}
            ask={ask}
            busy={busy}
          />
        )}
    </section>
  );
}

const TITLES = {
  nominations: "Todos tenemos algo especial.",
  published: "¡Un aplauso para el equipo!",
};
const DESCRIPTIONS = {
  nominations:
    "Propón premios y elige a un compañero por categoría. Tu nominación cuenta como tu voto: uno por persona, privado y definitivo.",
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
