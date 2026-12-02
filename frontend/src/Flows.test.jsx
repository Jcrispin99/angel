import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import Admin from "./Admin";
import Nominations from "./Nominations";
import { Recipient, dateLabel } from "./Dashboard";
import { Confirmation } from "./shared";

let state, act, ask;
beforeEach(() => {
  state = {
    event: {
      name: "Navidad",
      date: "2026-12-23",
      budget: "50.00",
      registration: "open",
      voting: "nominations",
    },
    me: { participant_id: 1, approved: true },
    participants: [
      { id: 1, name: "Ana" },
      { id: 2, name: "Luis" },
      { id: 3, name: "Carla" },
    ],
    roster: [
      {
        id: 1,
        name: "Ana",
        username: "ana",
        email: "ana@example.com",
        approved: false,
        gift_count: 3,
      },
    ],
    categories: [
      {
        id: 1,
        title: "Mejor compañero",
        approved: true,
        my_vote: null,
        nominees: [
          { id: 1, nomination_id: 5, name: "Ana" },
          { id: 2, nomination_id: 6, name: "Luis" },
        ],
      },
    ],
  };
  act = vi.fn().mockResolvedValue(true);
  ask = vi.fn();
});

it("proposes a category and nominates only people not already nominated", async () => {
  render(<Nominations state={state} act={act} ask={ask} busy={false} />);
  fireEvent.change(screen.getByLabelText("Nombre de la categoría"), {
    target: { value: "El más alegre" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Proponer" }));
  await waitFor(() =>
    expect(screen.getByLabelText("Nombre de la categoría")).toHaveValue(""),
  );
  expect(act).toHaveBeenCalledWith(
    "categories",
    { title: "El más alegre" },
    expect.any(String),
  );
  expect(
    screen.queryByRole("option", { name: "Luis" }),
  ).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Nominar a un compañero"), {
    target: { value: "Carla" },
  });
  fireEvent.click(screen.getByRole("option", { name: "Carla" }));
  fireEvent.click(screen.getByRole("button", { name: "Nominar", exact: true }));
  await waitFor(() =>
    expect(screen.getByLabelText("Nominar a un compañero")).toHaveValue(""),
  );
  expect(act).toHaveBeenCalledWith(
    "nominate",
    { category_id: 1, participant_id: 3 },
    expect.any(String),
  );
});

it("asks before an irreversible vote, forbids self voting, and shows a recorded vote", async () => {
  state.event.voting = "open";
  const { rerender } = render(
    <Nominations state={state} act={act} ask={ask} busy={false} />,
  );
  expect(screen.getByRole("button", { name: /Ana/ })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: /Luis/ }));
  const dialog = ask.mock.calls[0][0];
  expect(dialog.message).toContain("definitivo");
  await dialog.action();
  expect(act).toHaveBeenCalledWith(
    "vote",
    { nomination_id: 6 },
    expect.any(String),
  );
  state.categories[0].my_vote = 6;
  rerender(<Nominations state={state} act={act} ask={ask} busy={false} />);
  expect(screen.getByRole("button", { name: /Luis/ })).toBeDisabled();
  expect(screen.getByText("Ya registraste tu voto")).toBeVisible();
  expect(screen.queryByText(/votos$/)).not.toBeInTheDocument();
});

it("shows results only in the published phase and hides proposal controls for pending users", () => {
  state.event.voting = "published";
  state.me.approved = false;
  state.categories[0].winners = [2];
  state.categories[0].nominees[0].votes = 0;
  state.categories[0].nominees[1].votes = 2;
  render(<Nominations state={state} act={act} ask={ask} busy={false} />);
  expect(screen.getByText("2 votos")).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Proponer" }),
  ).not.toBeInTheDocument();
  expect(screen.getByText(/el organizador debe aprobar/)).toBeVisible();
});

it("organizer approves a person, saves the event and confirms closing registrations", async () => {
  render(<Admin state={state} act={act} ask={ask} busy={false} />);
  fireEvent.click(
    within(screen.getByRole("row", { name: /Ana/ })).getByRole("button", {
      name: "Aprobar",
      exact: true,
    }),
  );
  expect(act).toHaveBeenCalledWith(
    "approve-participant",
    { id: 1, approved: true },
    expect.any(String),
  );
  fireEvent.change(screen.getByLabelText("Presupuesto en soles"), {
    target: { value: "80.00" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Guardar datos" }));
  expect(act).toHaveBeenCalledWith(
    "settings",
    { name: "Navidad", exchange_date: "2026-12-23", budget: "80.00" },
    expect.any(String),
  );
  fireEvent.click(screen.getByRole("button", { name: "Cerrar inscripciones" }));
  await ask.mock.calls.at(-1)[0].action();
  expect(act).toHaveBeenCalledWith(
    "event",
    { action: "close-registration" },
    expect.any(String),
  );
  fireEvent.click(screen.getByRole("button", { name: "Abrir votación" }));
  await ask.mock.calls.at(-1)[0].action();
  expect(act).toHaveBeenCalledWith(
    "event",
    { action: "open-voting" },
    expect.any(String),
  );
});

it("organizer draws only after closing and can publish voting results", async () => {
  state.event.registration = "closed";
  state.event.voting = "open";
  state.roster[0].approved = true;
  const { rerender } = render(
    <Admin state={state} act={act} ask={ask} busy={false} />,
  );
  expect(screen.getByRole("button", { name: "Guardar datos" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Realizar sorteo" }));
  await ask.mock.calls.at(-1)[0].action();
  expect(act).toHaveBeenCalledWith("draw", {}, expect.any(String));
  fireEvent.click(screen.getByRole("button", { name: "Reabrir", exact: true }));
  expect(act).toHaveBeenCalledWith(
    "event",
    { action: "reopen-registration" },
    expect.any(String),
  );
  fireEvent.click(screen.getByRole("button", { name: "Publicar resultados" }));
  await ask.mock.calls.at(-1)[0].action();
  expect(act).toHaveBeenCalledWith(
    "event",
    { action: "publish-results" },
    expect.any(String),
  );
  state.event = { ...state.event, registration: "drawn", voting: "published" };
  rerender(<Admin state={state} act={act} ask={ask} busy={false} />);
  expect(
    screen.queryByRole("button", { name: "Realizar sorteo" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Publicar resultados" }),
  ).not.toBeInTheDocument();
});

it("can approve categories, with no changes possible after voting opens", () => {
  state.categories[0].approved = false;
  const { rerender } = render(
    <Admin state={state} act={act} ask={ask} busy={false} />,
  );
  const row = screen.getByText("Mejor compañero").closest(".review-row");
  fireEvent.click(within(row).getByRole("button", { name: "Aprobar" }));
  expect(act).toHaveBeenCalledWith(
    "approve-category",
    { id: 1, approved: true },
    expect.any(String),
  );
  state.event.voting = "open";
  rerender(<Admin state={state} act={act} ask={ask} busy={false} />);
  expect(within(row).getByRole("button", { name: "Aprobar" })).toBeDisabled();
});

it("shows gift links only after assignment and opens them safely in another tab", () => {
  const { rerender } = render(
    <Recipient state={{ ...state, recipient: null }} />,
  );
  expect(screen.getByText("La sorpresa está por llegar")).toBeVisible();
  state.recipient = {
    name: "Luis",
    gifts: [
      {
        title: "Un libro",
        description: "En español",
        url: "https://example.com",
      },
      { title: "Una taza", description: "", url: "" },
    ],
  };
  rerender(<Recipient state={state} />);
  expect(
    screen.getByRole("heading", { name: "Luis", exact: true }),
  ).toBeVisible();
  expect(screen.getByRole("link", { name: "Ver Un libro" })).toHaveAttribute(
    "rel",
    "noopener noreferrer",
  );
  expect(screen.getByRole("link", { name: "Ver Un libro" })).toHaveAttribute(
    "href",
    "https://example.com",
  );
  expect(dateLabel("2026-12-23")).toContain("23 de diciembre");
});

it("confirmation lets the user cancel and disables submission while saving", () => {
  const close = vi.fn(),
    confirm = vi.fn();
  const dialog = { title: "¿Confirmar?", message: "La acción es definitiva." };
  const { rerender } = render(
    <Confirmation
      dialog={dialog}
      busy={false}
      close={close}
      confirm={confirm}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(close).toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Confirmar" }));
  expect(confirm).toHaveBeenCalled();
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  expect(close).toHaveBeenCalledTimes(2);
  rerender(
    <Confirmation
      dialog={dialog}
      busy={true}
      close={close}
      confirm={confirm}
    />,
  );
  expect(screen.getByRole("button", { name: "Procesando…" })).toBeDisabled();
});
