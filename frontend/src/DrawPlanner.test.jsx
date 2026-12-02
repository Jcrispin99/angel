import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import DrawPlanner from "./DrawPlanner";

let state, act, ask;

function person(id, name, extra) {
  return { id, name, approved: true, gift_count: 3, drawn: false, ...extra };
}

beforeEach(() => {
  state = {
    roster: [
      person(1, "Ana"),
      person(2, "Luis"),
      person(3, "Carla", { drawn: true }),
      person(4, "Pedro", { approved: false, gift_count: 1 }),
    ],
    draw_rules: [],
    draft: [],
  };
  act = vi.fn().mockResolvedValue(true);
  ask = vi.fn();
});

function view() {
  return <DrawPlanner state={state} act={act} ask={ask} busy={false} />;
}

function choose(label, name) {
  fireEvent.change(screen.getByLabelText(label), { target: { value: name } });
  fireEvent.click(screen.getByRole("option", { name }));
}

it("adds rules only among people who are not drawn yet", async () => {
  render(view());
  choose("Primera persona", "Ana");
  choose("Segunda persona", "Luis");
  const avoid = screen.getByRole("form", { name: "No deben tocarse" });
  fireEvent.click(within(avoid).getByRole("button", { name: "Agregar regla" }));
  expect(act).toHaveBeenCalledWith(
    "add-draw-rule",
    { kind: "avoid", giver_id: 1, receiver_id: 2 },
    expect.any(String),
  );
  fireEvent.change(screen.getByLabelText("Quién regala"), {
    target: { value: "a" },
  });
  expect(
    screen.queryByRole("option", { name: "Carla" }),
  ).not.toBeInTheDocument();
  choose("Quién regala", "Pedro");
  choose("A quién le regala", "Ana");
  const force = screen.getByRole("form", { name: "Debe regalarle a" });
  fireEvent.click(within(force).getByRole("button", { name: "Agregar regla" }));
  expect(act).toHaveBeenLastCalledWith(
    "add-draw-rule",
    { kind: "force", giver_id: 4, receiver_id: 1 },
    expect.any(String),
  );
});

it("lists the rules in words and removes one", () => {
  state.draw_rules = [
    {
      id: 7,
      kind: "avoid",
      giver: { id: 1, name: "Ana" },
      receiver: { id: 2, name: "Luis" },
    },
    {
      id: 8,
      kind: "force",
      giver: { id: 4, name: "Pedro" },
      receiver: { id: 1, name: "Ana" },
    },
  ];
  render(view());
  expect(screen.getByText("Ana y Luis no deben tocarse")).toBeVisible();
  expect(screen.getByText("Pedro debe regalarle a Ana")).toBeVisible();
  fireEvent.click(
    screen.getByRole("button", {
      name: "Quitar regla: Pedro debe regalarle a Ana",
    }),
  );
  expect(act).toHaveBeenCalledWith(
    "remove-draw-rule",
    { id: 8 },
    expect.any(String),
  );
});

it("previews privately, shows pairs only on request and publishes after confirming", async () => {
  const { rerender } = render(view());
  expect(screen.getByText("2 listos")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Previsualizar sorteo" }));
  expect(act).toHaveBeenCalledWith("draw-preview", {}, expect.any(String));
  state.draft = [
    { giver: { id: 1, name: "Ana" }, receiver: { id: 2, name: "Luis" } },
    { giver: { id: 2, name: "Luis" }, receiver: { id: 1, name: "Ana" } },
  ];
  rerender(view());
  expect(screen.getByText(/Borrador con 2 personas/)).toBeVisible();
  expect(screen.queryByText("Ana → Luis")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Ver parejas" }));
  expect(screen.getByText("Ana → Luis")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Volver a sortear" }));
  expect(act).toHaveBeenLastCalledWith("draw-preview", {}, expect.any(String));
  fireEvent.click(screen.getByRole("button", { name: "Publicar sorteo" }));
  const dialog = ask.mock.calls.at(-1)[0];
  expect(dialog.message).toContain("2 asignaciones");
  await dialog.action();
  expect(act).toHaveBeenLastCalledWith("draw-publish", {}, expect.any(String));
});

it("waits for a second ready person before previewing", () => {
  state.roster[1].gift_count = 2;
  render(view());
  expect(
    screen.getByRole("button", { name: "Previsualizar sorteo" }),
  ).toBeDisabled();
  expect(screen.getByText(/espera a otra persona/)).toBeVisible();
});
