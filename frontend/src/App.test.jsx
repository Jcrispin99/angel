import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import App from "./App";

const event = {
  name: "Una Navidad para compartir",
  registration: "open",
  voting: "nominations",
  budget: "50.00",
  date: null,
};
const state = {
  event,
  me: {
    name: "Ana",
    username: "ana",
    approved: true,
    participant_id: 1,
    is_staff: false,
  },
  gifts: [],
  participants: [{ id: 1, name: "Ana", approved: true }],
  categories: [],
  recipient: null,
};
let authenticated;
let calls;

beforeEach(() => {
  authenticated = false;
  calls = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url, options = {}) => {
      calls.push({ url, options });
      if (url === "/api/session")
        return {
          ok: true,
          json: async () => ({ authenticated, event, csrfToken: "token" }),
        };
      if (url === "/api/state") return { ok: true, json: async () => state };
      authenticated = true;
      return { ok: true, json: async () => ({ ok: true }) };
    }),
  );
});

it("registers a worker with DNI, names and surnames but no password", async () => {
  render(<App />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Crear mi cuenta" }),
  );
  expect(screen.queryByLabelText("Contraseña")).not.toBeInTheDocument();
  expect(screen.queryByLabelText("Correo de trabajo")).not.toBeInTheDocument();
  for (const [label, value] of [
    ["DNI", "01234567"],
    ["Nombres", "María Elena"],
    ["Apellidos", "Pérez Rojas"],
  ]) {
    expect(screen.getByLabelText(label)).toBeRequired();
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
  fireEvent.click(screen.getByRole("button", { name: "Registrarme" }));
  await screen.findByRole("heading", { name: /Hola, Ana/ });
  const request = calls.find((call) => call.url === "/api/register");
  expect(JSON.parse(request.options.body)).toEqual({
    dni: "01234567",
    first_name: "María Elena",
    last_name: "Pérez Rojas",
  });
  expect(request.options.headers["X-CSRFToken"]).toBe("token");
});

it("asks only for the DNI when a worker signs in again", async () => {
  render(<App />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Ya tengo cuenta" }),
  );
  expect(screen.getByLabelText("DNI")).toBeVisible();
  expect(screen.queryByLabelText("Nombres")).not.toBeInTheDocument();
});

it("shows a server error without losing the registration form", async () => {
  render(<App />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Acceso administrador" }),
  );
  vi.mocked(fetch).mockResolvedValueOnce({
    ok: false,
    status: 400,
    json: async () => ({ error: "Usuario o contraseña incorrectos." }),
  });
  fireEvent.submit(
    screen.getByRole("button", { name: "Entrar" }).closest("form"),
  );
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Usuario o contraseña incorrectos.",
  );
  expect(screen.getByRole("button", { name: "Entrar" })).toBeEnabled();
});

it("saves three gift alternatives and displays confirmation", async () => {
  authenticated = true;
  render(<App />);
  fireEvent.click(await screen.findByRole("button", { name: /Mis regalos/ }));
  for (let i = 1; i <= 3; i++)
    fireEvent.change(screen.getByLabelText(`Regalo ${i}`), {
      target: { value: `Libro ${i}` },
    });
  fireEvent.change(
    screen.getByLabelText("Monto del regalo 1 en S/ (opcional)"),
    {
      target: { value: "45.90" },
    },
  );
  const photo = new File(["imagen"], "taza.jpg", { type: "image/jpeg" });
  fireEvent.change(screen.getByLabelText("Imagen del regalo 2 (opcional)"), {
    target: { files: [photo] },
  });
  expect(screen.getByText("Nueva imagen: taza.jpg")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Guardar mis regalos" }));
  await waitFor(() =>
    expect(calls.some((call) => call.url === "/api/gifts")).toBe(true),
  );
  const { options } = calls.find((call) => call.url === "/api/gifts");
  expect(options.body).toBeInstanceOf(FormData);
  expect(options.headers["Content-Type"]).toBeUndefined();
  expect(options.headers["X-CSRFToken"]).toBe("token");
  const sent = JSON.parse(options.body.get("payload")).gifts;
  expect(sent).toHaveLength(3);
  expect(sent.map((gift) => gift.price)).toEqual(["45.90", "", ""]);
  expect(options.body.get("image_2")).toBe(photo);
  expect(options.body.get("image_1")).toBeNull();
  expect(await screen.findByRole("status")).toHaveTextContent(
    "Tus regalos quedaron guardados.",
  );
});
