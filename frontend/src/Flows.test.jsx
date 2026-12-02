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
import Gifts from "./Gifts";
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
    gifts: [],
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

function rosterPerson(id, name, extra) {
  return {
    id,
    name,
    username: `dni${id}`,
    email: null,
    approved: true,
    gift_count: 3,
    drawn: false,
    ...extra,
  };
}

it("organizer draws ready people in rounds without closing registrations", async () => {
  state.roster = [
    rosterPerson(1, "Ana", { drawn: true }),
    rosterPerson(2, "Luis"),
    rosterPerson(3, "Carla"),
    rosterPerson(4, "María", { gift_count: 1 }),
  ];
  const { rerender } = render(
    <Admin state={state} act={act} ask={ask} busy={false} />,
  );
  expect(
    screen.getByText(
      "1 en el sorteo · 2 listos para sortear · 1 sin sus tres regalos",
    ),
  ).toBeVisible();
  const row = (name) => screen.getByRole("row", { name: new RegExp(name) });
  expect(row("Ana")).toHaveTextContent("En el sorteo");
  expect(row("Luis")).toHaveTextContent("Listo para sortear");
  expect(row("María")).toHaveTextContent("Faltan regalos");
  expect(
    within(row("Ana")).getByRole("button", { name: "Retirar aprobación" }),
  ).toBeDisabled();
  expect(
    within(row("Luis")).getByRole("button", { name: "Retirar aprobación" }),
  ).toBeEnabled();
  fireEvent.click(screen.getByRole("button", { name: "Sortear a los listos" }));
  const dialog = ask.mock.calls.at(-1)[0];
  expect(dialog.message).toContain("2 personas");
  expect(dialog.message).toContain("no cambian");
  await dialog.action();
  expect(act).toHaveBeenCalledWith("draw", {}, expect.any(String));
  state.event.registration = "closed";
  state.roster[1].drawn = true;
  state.roster[2].drawn = true;
  state.roster[3].gift_count = 3;
  rerender(<Admin state={state} act={act} ask={ask} busy={false} />);
  expect(
    screen.getByRole("button", { name: "Sortear a los listos" }),
  ).toBeDisabled();
  expect(screen.getByText(/espera a otra persona/)).toBeVisible();
  fireEvent.click(
    screen.getByRole("button", { name: "Reabrir inscripciones" }),
  );
  expect(act).toHaveBeenCalledWith(
    "event",
    { action: "reopen-registration" },
    expect.any(String),
  );
});

it("organizer publishes voting results once", async () => {
  state.event.voting = "open";
  const { rerender } = render(
    <Admin state={state} act={act} ask={ask} busy={false} />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Publicar resultados" }));
  await ask.mock.calls.at(-1)[0].action();
  expect(act).toHaveBeenCalledWith(
    "event",
    { action: "publish-results" },
    expect.any(String),
  );
  state.event.voting = "published";
  rerender(<Admin state={state} act={act} ask={ask} busy={false} />);
  expect(
    screen.queryByRole("button", { name: "Publicar resultados" }),
  ).not.toBeInTheDocument();
});

it("tells people without a secret friend why they are still waiting", () => {
  const view = (me, gifts) => (
    <Recipient
      state={{ ...state, me: { ...state.me, ...me }, gifts, recipient: null }}
    />
  );
  const threeGifts = [{}, {}, {}];
  const { rerender } = render(view({ approved: false }, threeGifts));
  expect(
    screen.getByText("Tu participación está por confirmarse"),
  ).toBeVisible();
  rerender(view({ approved: true }, [{}]));
  expect(screen.getByText("Completa tus tres regalos")).toBeVisible();
  rerender(view({ approved: true }, threeGifts));
  expect(screen.getByText("Estás en lista de espera")).toBeVisible();
  expect(screen.getByText(/próximo sorteo/)).toBeVisible();
  rerender(view({ approved: false, participant_id: null }, []));
  expect(screen.getByText("Estás como organizador")).toBeVisible();
});

it("keeps a gift list editable until its owner is drawn, even with registrations closed", () => {
  state.event.registration = "closed";
  state.gifts = [];
  state.recipient = null;
  const { rerender } = render(<Gifts state={state} act={act} busy={false} />);
  expect(
    screen.getByRole("button", { name: "Guardar mis regalos" }),
  ).toBeEnabled();
  state.gifts = [{ title: "Un libro", description: "", url: "" }];
  state.recipient = { name: "Luis", gifts: [] };
  rerender(<Gifts state={state} act={act} busy={false} />);
  expect(
    screen.queryByRole("button", { name: "Guardar mis regalos" }),
  ).not.toBeInTheDocument();
  expect(screen.getByText(/tu amigo secreto ya la está usando/)).toBeVisible();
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
  const { rerender } = render(<Recipient state={state} />);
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
