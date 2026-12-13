import { useState } from "react";
import { Check, Link, Gift, Users } from "lucide-react";
import { Badge, Button, Empty, Field, GiftLinks, PageTitle } from "./shared";

function editableGift(gift = {}) {
  return {
    title: gift.title || "",
    description: gift.description || "",
    url: gift.url || "",
    price: gift.price ?? "",
    image: gift.image || null,
    file: null,
    remove_image: false,
  };
}

function giftUpload(gifts) {
  const body = new FormData();
  const fields = gifts.map(
    ({ title, description, url, price, remove_image }) => ({
      title,
      description,
      url,
      price,
      remove_image,
    }),
  );
  body.append("payload", JSON.stringify({ gifts: fields }));
  gifts.forEach(
    (gift, index) => gift.file && body.append(`image_${index + 1}`, gift.file),
  );
  return body;
}

function ImagePicker({ gift, index, update }) {
  const number = index + 1;
  return (
    <div className="gift-image-field">
      {gift.image && !gift.remove_image && !gift.file && (
        <img
          className="gift-thumb large"
          src={gift.image}
          alt={`Imagen de ${gift.title}`}
        />
      )}
      <label className="field">
        <span>{`Imagen del regalo ${number} (opcional)`}</span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => update(index, "file", e.target.files[0] || null)}
        />
      </label>
      <p className="small-note">
        {gift.file
          ? `Nueva imagen: ${gift.file.name}`
          : "JPG, PNG o WebP · máximo 5 MB"}
      </p>
      {gift.image && (
        <label className="check-field">
          <input
            type="checkbox"
            checked={gift.remove_image}
            onChange={(e) => update(index, "remove_image", e.target.checked)}
          />
          <span>{`Quitar imagen del regalo ${number}`}</span>
        </label>
      )}
    </div>
  );
}

function GiftEditor({ gift, index, update, fixed }) {
  return (
    <fieldset className="card gift-editor" disabled={fixed}>
      <div className="gift-editor-heading">
        <span className="number">0{index + 1}</span>
        <span>
          {fixed ? "FIJO · TU AMIGO SECRETO YA LO VE" : "UN DESEO PARA NAVIDAD"}
        </span>
        <Gift size={22} />
      </div>
      <Field
        label={`Regalo ${index + 1}`}
        placeholder="Ese libro que tanto quieres…"
        value={gift.title}
        onChange={(e) => update(index, "title", e.target.value)}
        maxLength={100}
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
      <Field
        label={`Monto del regalo ${index + 1} en S/ (opcional)`}
        type="number"
        min="0"
        max="999999.99"
        step="0.01"
        inputMode="decimal"
        placeholder="Ej. 45.90"
        value={gift.price}
        onChange={(e) => update(index, "price", e.target.value)}
      />
      <ImagePicker gift={gift} index={index} update={update} />
    </fieldset>
  );
}

function saveNote(count, drawn) {
  return drawn
    ? "Ya estás en el sorteo. Puedes llenar tus casillas vacías; las que ya guardaste quedan fijas porque tu amigo secreto las está usando."
    : `Llevas ${count} de 3 regalos guardados. Podrás editar tu lista hasta que entres al sorteo.`;
}

function Registered({ participants, me }) {
  return (
    <aside className="card registered" aria-labelledby="registered-title">
      <div className="section-heading">
        <h2 id="registered-title">
          <Users size={19} /> Inscritos
        </h2>
        <Badge>{participants.length}</Badge>
      </div>
      <ul>
        {participants.map((person) => (
          <li key={person.id}>
            <span className="avatar small">{person.name.slice(0, 1)}</span>
            <span className="registered-name">
              {person.name}
              {person.id === me.participant_id && <small>(tú)</small>}
            </span>
            {!person.approved && <Badge muted>Por confirmar</Badge>}
          </li>
        ))}
      </ul>
    </aside>
  );
}

export default function Gifts({ state, act, busy }) {
  const [gifts, setGifts] = useState(() =>
    Array.from({ length: 3 }, (_, index) =>
      editableGift(state.gifts.find(({ slot }) => slot === index + 1)),
    ),
  );
  function update(index, field, value) {
    setGifts((previous) =>
      previous.map((gift, position) =>
        position === index ? { ...gift, [field]: value } : gift,
      ),
    );
  }
  const drawn = Boolean(state.recipient);
  const fixed = drawn ? state.gifts.map(({ slot }) => slot) : [];
  async function save(e) {
    e.preventDefault();
    await act("gifts", giftUpload(gifts), "Tus regalos quedaron guardados.");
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
        Empieza con uno y completa los tres para entrar al sorteo. Tu amigo
        secreto elegirá uno.
      </PageTitle>
      <div className="info-strip">
        <Link size={18} />
        <span>
          Presupuesto sugerido: <strong>S/ {state.event.budget}</strong>. Puedes
          añadir un enlace para que sea más fácil encontrarlo.
        </span>
      </div>
      <div className="gifts-layout">
        <div>
          {fixed.length < 3 ? (
            <form onSubmit={save}>
              <div className="gift-grid">
                {gifts.map((gift, index) => (
                  <GiftEditor
                    key={index}
                    gift={gift}
                    index={index}
                    update={update}
                    fixed={fixed.includes(index + 1)}
                  />
                ))}
              </div>
              <div className="save-bar">
                <p>{saveNote(state.gifts.length, drawn)}</p>
                <Button disabled={busy} type="submit">
                  <Check size={18} />
                  {busy ? "Guardando…" : "Guardar mis regalos"}
                </Button>
              </div>
            </form>
          ) : (
            <section className="card">
              <p className="small-note">
                Tu lista quedó fija porque tu amigo secreto ya la está usando.
              </p>
              <GiftLinks gifts={state.gifts} />
            </section>
          )}
        </div>
        <Registered participants={state.participants} me={state.me} />
      </div>
    </>
  );
}
