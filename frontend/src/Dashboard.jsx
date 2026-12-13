import {
  ArrowRight,
  Gift,
  CalendarDays,
  Wallet,
  Users,
  CheckCircle2,
  LockKeyhole,
  Sparkles,
  Heart,
} from "lucide-react";
import { Badge, Button, Empty, GiftArt, GiftLinks, PageTitle } from "./shared";

export function dateLabel(date) {
  if (!date) return "Por confirmar";
  return new Intl.DateTimeFormat("es-PE", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00Z`));
}

function Step({ number, title, children, done }) {
  return (
    <div className={`step ${done ? "done" : ""}`}>
      <span className="step-number">
        {done ? <CheckCircle2 size={19} /> : number}
      </span>
      <div>
        <h3>{title}</h3>
        <p>{children}</p>
      </div>
    </div>
  );
}

export function Home({ state, navigate }) {
  const { me, event, gifts, participants, recipient } = state;
  return (
    <>
      <PageTitle
        eyebrow="UN MES PARA COMPARTIR"
        title={`Hola, ${me.name.split(" ")[0]} ✧`}
      >
        Qué bonito tenerte aquí. Hagamos de esta Navidad un gran recuerdo.
      </PageTitle>
      <section className="hero">
        <div className="hero-copy">
          <Badge>INTERCAMBIO NAVIDEÑO</Badge>
          <h2>
            Los mejores regalos
            <br />
            empiezan <em>contigo.</em>
          </h2>
          <p>
            Comparte tus tres deseos y prepárate para
            <br className="desktop-break" /> sorprender a alguien de nuestro
            equipo.
          </p>
          <Button onClick={() => navigate("gifts")}>
            Mis deseos de Navidad <ArrowRight size={17} />
          </Button>
        </div>
        <GiftArt />
      </section>
      <div className="stats">
        <article>
          <CalendarDays />
          <div>
            <span>Nos encontramos</span>
            <strong>{dateLabel(event.date)}</strong>
          </div>
        </article>
        <article>
          <Wallet />
          <div>
            <span>Presupuesto por regalo</span>
            <strong>S/ {event.budget}</strong>
          </div>
        </article>
        <article>
          <Users />
          <div>
            <span>Compartiendo la ilusión</span>
            <strong>
              {participants.filter((person) => person.approved).length}{" "}
              participantes
            </strong>
          </div>
        </article>
      </div>
      <div className="home-grid">
        <section className="card journey">
          <div className="section-heading">
            <h2>Así empieza la magia</h2>
            <span className="eyebrow">PASO A PASO</span>
          </div>
          <Step number="01" title="Tu lugar en el equipo" done={me.approved}>
            {me.approved
              ? "Tu participación está confirmada."
              : "El organizador revisará tu cuenta para confirmar que eres parte del equipo."}
          </Step>
          <Step
            number="02"
            title="Tres ideas, mucha ilusión"
            done={gifts.length === 3}
          >
            Empieza con una y completa las tres para entrar al sorteo.
          </Step>
          <Step
            number="03"
            title="Alguien especial te espera"
            done={Boolean(recipient)}
          >
            Después del sorteo, descubrirás a quién regalar.
          </Step>
        </section>
        <section className="community-card">
          <span className="community-icon">
            <Sparkles size={28} />
          </span>
          <span className="eyebrow">CADA PERSONA TIENE SU BRILLO</span>
          <h2>
            Los premios
            <br />
            de nuestro equipo
          </h2>
          <p>
            El más alegre, el mejor compañero…
            <br />
            Celebremos eso que nos hace únicos.
          </p>
          <button className="text-link" onClick={() => navigate("nominations")}>
            Ver nominaciones <ArrowRight size={17} />
          </button>
        </section>
      </div>
      <p className="closing-note">
        <Heart size={14} /> El mejor detalle siempre lleva un poquito de ti.
      </p>
    </>
  );
}

function waitingReason({ me, gifts }) {
  if (!me.participant_id)
    return [
      "Estás como organizador",
      "Tu cuenta administra la celebración y no participa en el sorteo.",
    ];
  if (!me.approved)
    return [
      "Tu participación está por confirmarse",
      "Cuando el organizador apruebe tu cuenta y completes tus tres regalos, entrarás en el próximo sorteo.",
    ];
  if (gifts.length < 3)
    return [
      "Completa tus tres regalos",
      "En cuanto tu lista esté completa, entrarás en el próximo sorteo que realice el organizador.",
    ];
  return [
    "Estás en lista de espera",
    "Tu lista está completa. Entrarás en el próximo sorteo que realice el organizador; las parejas ya sorteadas no cambian.",
  ];
}

function MissingGifts({ count }) {
  if (count === 3) return null;
  return (
    <p className="small-note">
      {count
        ? "Aún puede sumar opciones a su lista; vuelve a mirar más tarde."
        : "Aún no eligió sus regalos. Vuelve a mirar más tarde o sorpréndele con un detalle dentro del presupuesto."}
    </p>
  );
}

export function Recipient({ state }) {
  const [waitingTitle, waitingText] = waitingReason(state);
  return (
    <>
      <PageTitle eyebrow="GUARDA EL SECRETO" title="Tu amigo secreto">
        Un detalle elegido por ti puede hacerle el día a alguien.
      </PageTitle>
      {state.recipient ? (
        <section className="card recipient-card">
          <span className="empty-icon">
            <Gift size={34} />
          </span>
          <span className="eyebrow">TE TOCA SORPRENDER A</span>
          <h2>{state.recipient.name}</h2>
          <p>Estas son sus tres ideas. Elige una y ponle tu toque personal.</p>
          <GiftLinks gifts={state.recipient.gifts} />
          <MissingGifts count={state.recipient.gifts.length} />
          <p className="small-note">
            Presupuesto: S/ {state.event.budget} · Entrega:{" "}
            {dateLabel(state.event.date)}
            <br />
            La compra y entrega se coordinan fuera de la app.
          </p>
        </section>
      ) : (
        <section className="card">
          <Empty icon={LockKeyhole} title={waitingTitle}>
            {waitingText}
          </Empty>
        </section>
      )}
    </>
  );
}
