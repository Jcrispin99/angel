import { useState } from "react";
import { Check, Link, Gift } from "lucide-react";
import { Button, Empty, Field, GiftLinks, PageTitle } from "./shared";

function blankGift() {
  return { title: "", description: "", url: "" };
}

function GiftEditor({ gift, index, update }) {
  return (
    <section className="card gift-editor">
      <div className="gift-editor-heading">
        <span className="number">0{index + 1}</span>
        <span>UN DESEO PARA NAVIDAD</span>
        <Gift size={22} />
      </div>
      <Field
        label={`Regalo ${index + 1}`}
        placeholder="Ese libro que tanto quieres…"
        value={gift.title}
        onChange={(e) => update(index, "title", e.target.value)}
        maxLength={100}
        required
      />
      <label className="field">
        <span>
          Unos detalles <small>opcional</small>
        </span>
        <textarea
          placeholder="Color, talla, modelo o lo que quieras contar"
          value={gift.description}
          onChange={(e) => update(index, "description", e.target.value)}
          maxLength={300}
          rows={3}
        />
      </label>
      <Field
        label={`Enlace del regalo ${index + 1} (opcional)`}
        type="url"
        placeholder="https://tienda.com/tu-regalo"
        value={gift.url}
        onChange={(e) => update(index, "url", e.target.value)}
        maxLength={1000}
      />
    </section>
  );
}

export default function Gifts({ state, act, busy }) {
  const [gifts, setGifts] = useState(() =>
    Array.from({ length: 3 }, (_, index) => state.gifts[index] || blankGift()),
  );
  function update(index, field, value) {
    setGifts((previous) =>
      previous.map((gift, position) =>
        position === index ? { ...gift, [field]: value } : gift,
      ),
    );
  }
  async function save(e) {
    e.preventDefault();
    await act("gifts", { gifts }, "Tus tres regalos quedaron guardados.");
  }
  if (!state.me.participant_id)
    return (
      <section className="card">
        <Empty title="Estás como organizador">
          Tu cuenta administra la celebración. Los trabajadores completan sus
          listas desde sus propias cuentas.
        </Empty>
      </section>
    );
  return (
    <>
      <PageTitle
        eyebrow="UNA PISTA PARA TU AMIGO SECRETO"
        title="Mis tres deseos"
      >
        Tres alternativas que te harían ilusión. Tu amigo secreto elegirá una.
      </PageTitle>
      <div className="info-strip">
        <Link size={18} />
        <span>
          Presupuesto sugerido: <strong>S/ {state.event.budget}</strong>. Puedes
          añadir un enlace para que sea más fácil encontrarlo.
        </span>
      </div>
      {state.event.registration === "open" ? (
        <form onSubmit={save}>
          <div className="gift-grid">
            {gifts.map((gift, index) => (
              <GiftEditor
                key={index}
                gift={gift}
                index={index}
                update={update}
              />
            ))}
          </div>
          <div className="save-bar">
            <p>Podrás editar tu lista hasta el cierre de inscripciones.</p>
            <Button disabled={busy} type="submit">
              <Check size={18} />
              {busy ? "Guardando…" : "Guardar mis regalos"}
            </Button>
          </div>
        </form>
      ) : (
        <section className="card">
          <p className="small-note">
            Las listas están cerradas para preparar el intercambio.
          </p>
          <GiftLinks gifts={state.gifts} />
        </section>
      )}
    </>
  );
}
