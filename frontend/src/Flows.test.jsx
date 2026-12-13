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
      { id: 1, name: "Ana", approved: true },
      { id: 2, name: "Luis", approved: true },
      { id: 3, name: "Carla", approved: true },
      { id: 4, name: "Paola", approved: false },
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
    draw_rules: [],
    draft: [],
    draft_everyone: false,
    categories: [
      {
        id: 1,
        title: "Mejor compañero",
        approved: true,
        my_vote: null,
        votes: 3,
        nominees: [
          { id: 1, name: "Ana" },
          { id: 2, name: "Luis" },
        ],
      },
    ],
  };
  act = vi.fn().mockResolvedValue(true);
  ask = vi.fn();
});

it("proposes a category and nominates anyone but oneself, even someone already nominated", async () => {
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
  fireEvent.change(screen.getByLabelText("Elige a un compañero"), {
    target: { value: "a" },
  });
  expect(screen.queryByRole("option", { name: "Ana" })).not.toBeInTheDocument();
  expect(screen.getByRole("option", { name: "Carla" })).toBeVisible();
  expect(
    screen.queryByRole("option", { name: "Paola" }),
  ).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Elige a un compañero"), {
    target: { value: "Luis" },
  });
  fireEvent.click(screen.getByRole("option", { name: "Luis" }));
  fireEvent.click(screen.getByRole("button", { name: "Nominar", exact: true }));
  const dialog = ask.mock.calls.at(-1)[0];
  expect(dialog.title).toContain("Luis");
  expect(dialog.message).toContain("cuenta como tu voto");
  expect(dialog.message).toContain("definitiv");
  await dialog.action();
  expect(act).toHaveBeenCalledWith(
    "nominate",
    { category_id: 1, participant_id: 2 },
    expect.any(String),
  );
});

it("after nominating shows the person's single vote and hides live counts", () => {
  state.categories[0].my_vote = 2;
  render(<Nominations state={state} act={act} ask={ask} busy={false} />);
  expect(screen.getByText("Tu voto: Luis")).toBeVisible();
  expect(
    screen.queryByLabelText("Elige a un compañero"),
  ).not.toBeInTheDocument();
  expect(screen.queryByText(/votos/)).not.toBeInTheDocument();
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
  expect(
    screen.queryByRole("button", { name: "Abrir votación" }),
  ).not.toBeInTheDocument();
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

it("organizer prepares rounds from the panel without closing registrations", async () => {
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
  expect(
    screen.getByRole("heading", { name: "Preparar el sorteo" }),
  ).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Previsualizar sorteo" }));
  expect(act).toHaveBeenCalledWith(
    "draw-preview",
    { everyone: false },
    expect.any(String),
  );
  state.event.registration = "closed";
  state.roster[1].drawn = true;
  state.roster[2].drawn = true;
  state.roster[3].gift_count = 3;
  rerender(<Admin state={state} act={act} ask={ask} busy={false} />);
  expect(
    screen.getByRole("button", { name: "Previsualizar sorteo" }),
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

it("organizer rejects only pending registrations, after confirming", async () => {
  state.roster = [
    rosterPerson(1, "Ana", { approved: false, gift_count: 1 }),
    rosterPerson(2, "Luis"),
  ];
  render(<Admin state={state} act={act} ask={ask} busy={false} />);
  const row = (name) => screen.getByRole("row", { name: new RegExp(name) });
  expect(
    within(row("Luis")).queryByRole("button", { name: "Rechazar" }),
  ).not.toBeInTheDocument();
  fireEvent.click(within(row("Ana")).getByRole("button", { name: "Rechazar" }));
  const dialog = ask.mock.calls.at(-1)[0];
  expect(dialog.title).toContain("Ana");
  expect(dialog.message).toContain("eliminará");
  await dialog.action();
  expect(act).toHaveBeenCalledWith(
    "reject-participant",
    { id: 1 },
    expect.any(String),
  );
});

it("organizer sees participation and publishes results once", async () => {
  const { rerender } = render(
    <Admin state={state} act={act} ask={ask} busy={false} />,
  );
  expect(screen.getByText("2 nominados · 3 votos · Aprobada")).toBeVisible();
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

it("lists every registered colleague beside the gift form", () => {
  render(<Gifts state={state} act={act} busy={false} />);
  const list = screen.getByRole("complementary", { name: /Inscritos/ });
  expect(within(list).getAllByRole("listitem")).toHaveLength(4);
  expect(within(list).getByText("4")).toBeVisible();
  expect(within(list).getByText("(tú)")).toBeVisible();
  const paola = within(list).getByText("Paola").closest("li");
  expect(paola).toHaveTextContent("Por confirmar");
  expect(within(list).getByText("Luis").closest("li")).not.toHaveTextContent(
    "Por confirmar",
  );
});

function sentGifts() {
  const [path, body] = act.mock.calls.at(-1);
  expect(path).toBe("gifts");
  return JSON.parse(body.get("payload")).gifts;
}

it("lets a worker start with one gift and shows how many the draw still needs", () => {
  const blank = {
    title: "",
    description: "",
    url: "",
    price: "",
    remove_image: false,
  };
  state.gifts = [
    { slot: 2, title: "Taza", description: "", url: "", price: null },
  ];
  render(<Gifts state={state} act={act} busy={false} />);
  expect(screen.getByLabelText("Regalo 1")).toHaveValue("");
  expect(screen.getByLabelText("Regalo 1")).not.toBeRequired();
  expect(screen.getByLabelText("Regalo 2")).toHaveValue("Taza");
  expect(screen.getByText(/Llevas 1 de 3/)).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Guardar mis regalos" }));
  expect(sentGifts()).toEqual([blank, { ...blank, title: "Taza" }, blank]);
});

it("shows a saved gift image and lets its owner remove it", () => {
  state.gifts = [
    {
      slot: 1,
      title: "Taza",
      description: "",
      url: "",
      price: null,
      image: "/media/gifts/taza.webp",
    },
  ];
  render(<Gifts state={state} act={act} busy={false} />);
  expect(screen.getByRole("img", { name: "Imagen de Taza" })).toHaveAttribute(
    "src",
    "/media/gifts/taza.webp",
  );
  fireEvent.click(screen.getByLabelText("Quitar imagen del regalo 1"));
  fireEvent.click(screen.getByRole("button", { name: "Guardar mis regalos" }));
  expect(sentGifts()[0].remove_image).toBe(true);
});

it("keeps a gift list editable until its owner is drawn, even with registrations closed", () => {
  state.event.registration = "closed";
  state.gifts = [];
  state.recipient = null;
  const { rerender } = render(<Gifts state={state} act={act} busy={false} />);
  expect(
    screen.getByRole("button", { name: "Guardar mis regalos" }),
  ).toBeEnabled();
  state.gifts = [1, 2, 3].map((slot) => ({
    slot,
    title: `Regalo ${slot}`,
    description: "",
    url: "",
  }));
  state.recipient = { name: "Luis", gifts: [] };
  rerender(<Gifts state={state} act={act} busy={false} />);
  expect(
    screen.queryByRole("button", { name: "Guardar mis regalos" }),
  ).not.toBeInTheDocument();
  expect(screen.getByText(/tu amigo secreto ya la está usando/)).toBeVisible();
});

it("lets a drawn person fill the empty slots while the filled ones stay fixed", () => {
  state.gifts = [
    { slot: 2, title: "Taza", description: "", url: "", price: null },
  ];
  state.recipient = { name: "Luis", gifts: [] };
  render(<Gifts state={state} act={act} busy={false} />);
  expect(screen.getByLabelText("Regalo 2")).toBeDisabled();
  expect(screen.getByLabelText("Regalo 1")).toBeEnabled();
  expect(screen.getByLabelText("Regalo 3")).toBeEnabled();
  expect(screen.getByText(/Ya estás en el sorteo/)).toBeVisible();
  fireEvent.change(screen.getByLabelText("Regalo 1"), {
    target: { value: "Libro" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Guardar mis regalos" }));
  expect(sentGifts().map(({ title }) => title)).toEqual(["Libro", "Taza", ""]);
});

it("tells the secret friend when the list is still empty or incomplete", () => {
  state.recipient = { name: "Luis", gifts: [] };
  const { rerender } = render(<Recipient state={state} />);
  expect(screen.getByText(/Aún no eligió sus regalos/)).toBeVisible();
  state.recipient.gifts = [{ title: "Taza", description: "", url: "" }];
  rerender(<Recipient state={state} />);
  expect(screen.getByText(/Aún puede sumar opciones/)).toBeVisible();
  state.recipient.gifts = [1, 2, 3].map((n) => ({ title: `Regalo ${n}` }));
  rerender(<Recipient state={state} />);
  expect(screen.queryByText(/Aún/)).not.toBeInTheDocument();
});

it("can approve categories, with no changes possible after results are published", () => {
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
  state.event.voting = "published";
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
        price: "45.90",
        image: "/media/gifts/libro.webp",
      },
      { title: "Una taza", description: "", url: "", price: null },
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
  expect(screen.getByText("S/ 45.90")).toBeVisible();
  expect(screen.getAllByRole("img", { name: /^Imagen de/ })).toHaveLength(1);
  expect(
    screen.getByRole("img", { name: "Imagen de Un libro" }),
  ).toHaveAttribute("src", "/media/gifts/libro.webp");
  expect(screen.getAllByText(/^S\/ /)).toHaveLength(1);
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
