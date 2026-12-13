import { useState } from "react";
import { Shuffle } from "lucide-react";
import SearchSelect from "./SearchSelect";
import { Badge, Button } from "./shared";

export function drawSummary(roster) {
  const pending = roster.filter((person) => person.approved && !person.drawn);
  return {
    drawn: roster.filter((person) => person.drawn).length,
    ready: pending.filter((person) => person.gift_count === 3).length,
    missing: pending.filter((person) => person.gift_count < 3).length,
  };
}

const RULE_FORMS = [
  {
    kind: "avoid",
    title: "No deben tocarse",
    first: "Primera persona",
    second: "Segunda persona",
    hint: "Ninguna de las dos le regalará a la otra.",
  },
  {
    kind: "force",
    title: "Debe regalarle a",
    first: "Quién regala",
    second: "A quién le regala",
    hint: "Se cumple en la ronda en que ambas personas estén listas. Si dos personas deben regalarse entre ellas, juegan aparte del resto.",
  },
];

function ruleText(rule) {
  return rule.kind === "avoid"
    ? `${rule.giver.name} y ${rule.receiver.name} no deben tocarse`
    : `${rule.giver.name} debe regalarle a ${rule.receiver.name}`;
}

function RuleForm({ form, people, act, busy }) {
  const [first, setFirst] = useState("");
  const [second, setSecond] = useState("");
  const options = people.map((person) => ({
    value: String(person.id),
    label: person.name,
  }));
  async function submit(e) {
    e.preventDefault();
    const rule = {
      kind: form.kind,
      giver_id: Number(first),
      receiver_id: Number(second),
    };
    if (await act("add-draw-rule", rule, "Regla guardada.")) {
      setFirst("");
      setSecond("");
    }
  }
  return (
    <form className="rule-form" onSubmit={submit} aria-label={form.title}>
      <h3>{form.title}</h3>
      <p className="small-note">{form.hint}</p>
      <SearchSelect
        label={form.first}
        options={options}
        value={first}
        onChange={setFirst}
        disabled={busy}
      />
      <SearchSelect
        label={form.second}
        options={options.filter((option) => option.value !== first)}
        value={second}
        onChange={setSecond}
        disabled={busy}
      />
      <Button secondary type="submit" disabled={busy || !first || !second}>
        Agregar regla
      </Button>
    </form>
  );
}

function RuleList({ rules, act, busy }) {
  if (!rules.length)
    return (
      <p className="small-note">
        Sin reglas: el sorteo será totalmente al azar.
      </p>
    );
  return (
    <ul className="rule-list">
      {rules.map((rule) => (
        <li key={rule.id}>
          <span>{ruleText(rule)}</span>
          <button
            className="table-action danger"
            disabled={busy}
            aria-label={`Quitar regla: ${ruleText(rule)}`}
            onClick={() =>
              act("remove-draw-rule", { id: rule.id }, "Regla quitada.")
            }
          >
            Quitar
          </button>
        </li>
      ))}
    </ul>
  );
}

function DraftPairs({ draft }) {
  const [visible, setVisible] = useState(false);
  return (
    <>
      <button className="text-link" onClick={() => setVisible(!visible)}>
        {visible ? "Ocultar parejas" : "Ver parejas"}
      </button>
      {visible && (
        <ol className="draft-pairs">
          {draft.map(({ giver, receiver }) => (
            <li key={giver.id}>{`${giver.name} → ${receiver.name}`}</li>
          ))}
        </ol>
      )}
    </>
  );
}

function Draft({ draft, everyone, ready, missing, act, ask, busy }) {
  const preview = (all) =>
    act(
      "draw-preview",
      { everyone: all },
      "Borrador listo. Revísalo antes de publicar.",
    );
  function publish() {
    ask({
      title: "¿Publicar el sorteo?",
      message: `Se publicarán ${draft.length} asignaciones y cada persona verá a quién regalarle. Las parejas publicadas son definitivas.`,
      action: () =>
        act(
          "draw-publish",
          {},
          "¡Sorteo publicado! Cada persona ya puede ver a su amigo secreto.",
        ),
    });
  }
  if (!draft.length)
    return (
      <div className="draft">
        {ready === 1 && (
          <p className="small-note">
            Hay 1 persona lista: espera a otra persona para sortearla sin
            cambiar las parejas anteriores.
          </p>
        )}
        {missing > 0 && (
          <p className="small-note">
            {`Aprobados sin sus tres regalos: ${missing}. `}
            Puedes sortearlos ahora junto con los listos; después podrán llenar
            sus casillas vacías, pero no cambiar las que ya tienen.
          </p>
        )}
        <div className="button-row">
          <Button disabled={busy || ready < 2} onClick={() => preview(false)}>
            <Shuffle size={17} /> Previsualizar sorteo
          </Button>
          {missing > 0 && (
            <Button
              secondary
              disabled={busy || ready + missing < 2}
              onClick={() => preview(true)}
            >
              <Shuffle size={17} /> Sortear también a los que faltan
            </Button>
          )}
        </div>
      </div>
    );
  return (
    <div className="draft">
      <p>
        <strong>{`Borrador con ${draft.length} personas.`}</strong> Nadie más lo
        ve hasta que lo publiques.
        {everyone && " Incluye a quienes aún no completan sus regalos."}
      </p>
      <DraftPairs draft={draft} />
      <div className="button-row">
        <Button secondary disabled={busy} onClick={() => preview(everyone)}>
          <Shuffle size={17} /> Volver a sortear
        </Button>
        <Button disabled={busy} onClick={publish}>
          Publicar sorteo
        </Button>
      </div>
    </div>
  );
}

export default function DrawPlanner({ state, act, ask, busy }) {
  const people = state.roster.filter((person) => !person.drawn);
  const { ready, missing } = drawSummary(state.roster);
  return (
    <section className="card draw-planner">
      <div className="section-heading">
        <h2>
          <Shuffle size={20} /> Preparar el sorteo
        </h2>
        <Badge>{`${ready} listos`}</Badge>
      </div>
      <p className="small-note">
        Define reglas, previsualiza un borrador y publícalo cuando estés
        conforme. Las parejas ya publicadas no cambian; las reglas se aplican a
        quienes aún no están en el sorteo.
      </p>
      <div className="rule-grid">
        {RULE_FORMS.map((form) => (
          <RuleForm
            key={form.kind}
            form={form}
            people={people}
            act={act}
            busy={busy}
          />
        ))}
      </div>
      <RuleList rules={state.draw_rules} act={act} busy={busy} />
      <Draft
        draft={state.draft}
        everyone={state.draft_everyone}
        ready={ready}
        missing={missing}
        act={act}
        ask={ask}
        busy={busy}
      />
    </section>
  );
}
