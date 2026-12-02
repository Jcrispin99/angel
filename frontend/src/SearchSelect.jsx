import { useId, useRef, useState } from "react";
import { Search, X } from "lucide-react";

function normalized(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es")
    .trim();
}

function ChoiceList({ id, options, active, value, choose }) {
  return (
    <ul id={id} role="listbox" className="search-options">
      {options.map((option, index) => (
        <li
          key={option.value}
          id={`${id}-${index}`}
          role="option"
          aria-selected={value === option.value}
          className={active === index ? "highlighted" : ""}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => choose(option)}
        >
          {option.label}
        </li>
      ))}
    </ul>
  );
}

function handleNavigation(event, controls) {
  const { open, options, active, setActive, setOpen, choose, close } = controls;
  if (event.key === "Escape") {
    close();
    return;
  }
  if (event.key === "Enter" && open) {
    event.preventDefault();
    if (options[active]) choose(options[active]);
    return;
  }
  const direction = { ArrowDown: 1, ArrowUp: -1 }[event.key];
  if (!direction) return;
  event.preventDefault();
  setOpen(true);
  const next = open ? active + direction : 0;
  setActive(Math.max(0, Math.min(options.length - 1, next)));
}

function selectedLabel(options, value) {
  return options.find((option) => option.value === value)?.label ?? "";
}

export default function SearchSelect({
  label,
  options,
  value,
  onChange,
  disabled = false,
}) {
  const id = useId();
  const input = useRef(null);
  const [query, setQuery] = useState(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const matches = options.filter((option) =>
    normalized(option.label).includes(normalized(query ?? "")),
  );
  function close() {
    setOpen(false);
    setQuery(null);
  }
  function choose(option) {
    onChange(option.value);
    close();
  }
  function change(event) {
    setQuery(event.target.value);
    onChange("");
    setActive(0);
    setOpen(true);
  }
  function clear() {
    onChange("");
    setQuery("");
    setActive(0);
    setOpen(true);
    input.current.focus();
  }
  return (
    <div className="field search-select" onBlur={close}>
      <label htmlFor={id}>{label}</label>
      <div className="search-input-wrap">
        <Search size={16} />
        <input
          id={id}
          ref={input}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={`${id}-options`}
          aria-activedescendant={
            open && matches[active] ? `${id}-options-${active}` : undefined
          }
          autoComplete="off"
          disabled={disabled}
          placeholder="Escribe para buscar y seleccionar…"
          value={query ?? selectedLabel(options, value)}
          onChange={change}
          onFocus={() => {
            setOpen(true);
            setActive(0);
          }}
          onKeyDown={(event) =>
            handleNavigation(event, {
              open,
              options: matches,
              active,
              setActive,
              setOpen,
              choose,
              close,
            })
          }
        />
        {value && (
          <button
            type="button"
            className="search-clear"
            aria-label={`Limpiar ${label}`}
            disabled={disabled}
            onMouseDown={(event) => event.preventDefault()}
            onClick={clear}
          >
            <X size={16} />
          </button>
        )}
      </div>
      {open && (
        <div className="search-dropdown">
          <ChoiceList
            id={`${id}-options`}
            options={matches}
            active={active}
            value={value}
            choose={choose}
          />
          {matches.length === 0 && (
            <p className="search-empty" role="status">
              No hay coincidencias.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
