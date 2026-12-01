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
  participants: [{ id: 1, name: "Ana" }],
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

it("lets a worker create their own account with matching password fields", async () => {
  render(<App />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Crear mi cuenta" }),
  );
  fireEvent.change(screen.getByLabelText("Nombre completo"), {
    target: { value: "Ana Pérez" },
  });
  fireEvent.change(screen.getByLabelText("Correo de trabajo"), {
    target: { value: "ana@example.com" },
  });
  fireEvent.change(screen.getByLabelText("Usuario"), {
    target: { value: "ana" },
  });
  fireEvent.change(screen.getByLabelText("Contraseña"), {
    target: { value: "Navidad!2026" },
  });
  fireEvent.change(screen.getByLabelText("Repite tu contraseña"), {
    target: { value: "Navidad!2026" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Registrarme" }));
  await screen.findByRole("heading", { name: /Hola, Ana/ });
  const request = calls.find((call) => call.url === "/api/register");
  expect(JSON.parse(request.options.body)).toMatchObject({
    username: "ana",
    password: "Navidad!2026",
    password_confirm: "Navidad!2026",
  });
  expect(request.options.headers["X-CSRFToken"]).toBe("token");
});

it("shows a server error without losing the registration form", async () => {
  render(<App />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Ya tengo cuenta" }),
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
  fireEvent.click(screen.getByRole("button", { name: "Guardar mis regalos" }));
  await waitFor(() =>
    expect(calls.some((call) => call.url === "/api/gifts")).toBe(true),
  );
  expect(
    JSON.parse(calls.find((call) => call.url === "/api/gifts").options.body)
      .gifts,
  ).toHaveLength(3);
  expect(await screen.findByRole("status")).toHaveTextContent(
    "Tus tres regalos quedaron guardados.",
  );
});
