import { Gift, Sparkles, ArrowUpRight, Check } from "lucide-react";

export function Brand() {
  return (
    <div className="brand">
      <span className="brand-icon">
        <Gift size={23} />
      </span>
      <span>
        ikoo<span className="brand-dot">.</span>
        <small>CELEBREMOS JUNTOS</small>
      </span>
    </div>
  );
}

export function Field({ label, ...props }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input {...props} />
    </label>
  );
}

export function Button({
  children,
  secondary = false,
  className = "",
  ...props
}) {
  return (
    <button
      className={`${secondary ? "button secondary" : "button"} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Empty({ title, children, icon: Icon = Sparkles }) {
  return (
    <div className="empty">
      <span className="empty-icon">
        <Icon size={30} />
      </span>
      <h3>{title}</h3>
      <p>{children}</p>
    </div>
  );
}

export function PageTitle({ eyebrow, title, children }) {
  return (
    <div className="page-title">
      <span className="eyebrow">{eyebrow}</span>
      <h1>{title}</h1>
      <p>{children}</p>
    </div>
  );
}

export function Badge({ children, muted = false }) {
  return <span className={`badge ${muted ? "muted" : ""}`}>{children}</span>;
}

export function GiftLinks({ gifts }) {
  return (
    <div className="gift-links">
      {gifts.map((gift, index) => (
        <article className="gift-link" key={index}>
          <span className="number">0{index + 1}</span>
          {gift.image && (
            <img
              className="gift-thumb"
              src={gift.image}
              alt={`Imagen de ${gift.title}`}
              loading="lazy"
            />
          )}
          <div>
            <h3>{gift.title}</h3>
            <p>{gift.description || "Un detalle elegido con ilusión."}</p>
            {gift.price && (
              <strong className="gift-price">S/ {gift.price}</strong>
            )}
          </div>
          {gift.url && (
            <a
              href={gift.url}
              target="_blank"
              rel="noopener noreferrer"
              className="external"
              aria-label={`Ver ${gift.title}`}
            >
              <ArrowUpRight size={20} />
            </a>
          )}
        </article>
      ))}
    </div>
  );
}

export function Confirmation({ dialog, busy, close, confirm }) {
  if (!dialog) return null;
  return (
    <div
      className="modal-backdrop"
      onKeyDown={(e) => {
        if (e.key === "Escape" && !busy) close();
      }}
    >
      <section
        className="modal card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
      >
        <span className="empty-icon">
          <Check />
        </span>
        <h2 id="confirm-title">{dialog.title}</h2>
        <p>{dialog.message}</p>
        <div className="button-row">
          <Button secondary disabled={busy} onClick={close} autoFocus>
            Cancelar
          </Button>
          <Button disabled={busy} onClick={confirm}>
            {busy ? "Procesando…" : "Confirmar"}
          </Button>
        </div>
      </section>
    </div>
  );
}

export function GiftArt() {
  return (
    <svg
      className="gift-art"
      viewBox="0 0 400 330"
      role="img"
      aria-label="Regalos navideños ilustrados con lazos y estrellas"
    >
      <ellipse
        cx="214"
        cy="290"
        rx="156"
        ry="16"
        fill="#1e4f3f"
        opacity=".08"
      />
      <g transform="rotate(-9 235 160)">
        <path d="M288 45l-50 91h29l-43 70h130l-44-70h29z" fill="#42725b" />
        <path d="M288 80v155" stroke="#1f4e3c" strokeWidth="4" />
        <path
          d="M260 138l28 15 25-25m-55 53l30 17 40-23"
          fill="none"
          stroke="#b0be8e"
          strokeWidth="3"
        />
        <path
          d="M280 39l7-15 7 15 16 2-12 11 3 16-14-8-14 8 3-16-12-11z"
          fill="#d3a15e"
        />
      </g>
      <g transform="rotate(7 245 232)">
        <rect x="187" y="186" width="118" height="99" rx="5" fill="#c47857" />
        <rect x="180" y="178" width="132" height="23" rx="4" fill="#d98b67" />
        <path d="M237 180v105" stroke="#f8dbb3" strokeWidth="18" />
        <path
          d="M245 179c-63-3-57-54-31-37 14 9 31 37 31 37zm0 0c48-6 56-45 30-38-17 4-30 38-30 38z"
          fill="none"
          stroke="#f8dbb3"
          strokeWidth="9"
          strokeLinejoin="round"
        />
      </g>
      <g transform="rotate(-7 133 237)">
        <rect x="66" y="196" width="125" height="94" rx="5" fill="#225442" />
        <rect x="60" y="185" width="137" height="25" rx="4" fill="#32634f" />
        <path d="M124 187v103" stroke="#e7bc76" strokeWidth="19" />
        <path
          d="M133 187c-65 0-67-49-39-40 16 5 39 40 39 40zm0 0c58-4 59-48 34-37-17 7-34 37-34 37z"
          fill="none"
          stroke="#e7bc76"
          strokeWidth="9"
          strokeLinejoin="round"
        />
      </g>
      <g fill="#b6854d">
        <path d="M87 58l4 13 13 4-13 4-4 13-4-13-13-4 13-4zM342 115l3 10 10 3-10 3-3 10-3-10-10-3 10-3zM170 49l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" />
        <circle cx="56" cy="139" r="3" />
        <circle cx="344" cy="224" r="3" />
        <circle cx="209" cy="86" r="3" />
      </g>
    </svg>
  );
}
