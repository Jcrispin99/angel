import { test, expect } from "@playwright/test";

const password = "Navidad!Prueba2026";

async function register(page, username, name) {
  await page.goto("/");
  await page.getByRole("button", { name: "Crear mi cuenta" }).click();
  await page.getByLabel("Nombre completo").fill(name);
  await page.getByLabel("Correo de trabajo").fill(`${username}@example.test`);
  await page.getByLabel("Usuario", { exact: true }).fill(username);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByLabel("Repite tu contraseña").fill(password);
  await page.getByRole("button", { name: "Registrarme" }).click();
  await expect(
    page.getByRole("heading", {
      name: new RegExp(`Hola, ${name.split(" ")[0]}`),
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Mis regalos", exact: true }).click();
  for (let n = 1; n <= 3; n++) {
    await page
      .getByLabel(`Regalo ${n}`, { exact: true })
      .fill(`Libro de ${name} ${n}`);
    await page
      .getByLabel(`Enlace del regalo ${n} (opcional)`)
      .fill("https://example.com/regalo");
  }
  await page.getByRole("button", { name: "Guardar mis regalos" }).click();
  await expect(page.getByRole("status")).toContainText("quedaron guardados");
}

async function login(page, username, secret = password) {
  await page.goto("/");
  await page.getByRole("button", { name: "Ya tengo cuenta" }).click();
  await page.getByLabel("Usuario", { exact: true }).fill(username);
  await page.getByLabel("Contraseña", { exact: true }).fill(secret);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page.getByRole("heading", { name: /Hola,/ })).toBeVisible();
}

async function confirm(page, button) {
  await page.getByRole("button", { name: button, exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Confirmar", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeHidden();
}

test("workers register, receive private assignments, nominate and vote once", async ({
  browser,
}) => {
  const contexts = await Promise.all([
    browser.newContext(),
    browser.newContext(),
    browser.newContext(),
  ]);
  const [ana, luis, admin] = await Promise.all(
    contexts.map((context) => context.newPage()),
  );
  const consoleErrors = [];
  for (const page of [ana, luis, admin])
    page.on("pageerror", (error) => consoleErrors.push(error.message));
  const suffix = Date.now();
  await register(ana, `ana${suffix}`, "Ana Pérez");
  await register(luis, `luis${suffix}`, "Luis Torres");
  await login(admin, "organizador", "Organiza!Prueba2026");
  await admin.getByRole("button", { name: "Organizar evento" }).click();
  for (const name of ["Ana Pérez", "Luis Torres"]) {
    await admin
      .getByRole("row")
      .filter({ hasText: name })
      .getByRole("button", { name: "Aprobar", exact: true })
      .click();
    await expect(
      admin.getByRole("row").filter({ hasText: name }),
    ).toContainText("Aprobado");
  }
  await ana.getByRole("button", { name: "Actualizar" }).click();
  await ana.getByRole("button", { name: "Nominaciones y votos" }).click();
  await ana.getByLabel("Nombre de la categoría").fill("El mejor compañero");
  await ana.getByRole("button", { name: "Proponer", exact: true }).click();
  await expect(
    ana.getByRole("heading", { name: "El mejor compañero" }),
  ).toBeVisible();
  await admin.getByRole("button", { name: "Actualizar" }).click();
  await admin
    .locator(".review-row")
    .filter({ hasText: "El mejor compañero" })
    .getByRole("button", { name: "Aprobar", exact: true })
    .click();
  await expect(admin.locator(".review-row")).toContainText("Aprobada");
  await ana.getByRole("button", { name: "Actualizar" }).click();
  await ana
    .getByLabel("Nominar a un compañero")
    .selectOption({ label: "Luis Torres" });
  await ana.getByRole("button", { name: "Nominar", exact: true }).click();
  await expect(ana.locator(".nominees")).toContainText("Luis Torres");
  await confirm(admin, "Cerrar inscripciones");
  await confirm(admin, "Realizar sorteo");
  await expect(admin.getByRole("status")).toContainText("Sorteo realizado");
  await ana.getByRole("button", { name: "Actualizar" }).click();
  await ana
    .getByRole("button", { name: "Mi amigo secreto", exact: true })
    .click();
  await expect(
    ana.getByRole("heading", { name: "Luis Torres", exact: true }),
  ).toBeVisible();
  await expect(
    ana.getByRole("link", { name: /Ver Libro de Luis/ }),
  ).toHaveCount(3);
  await confirm(admin, "Abrir votación");
  await ana.getByRole("button", { name: "Actualizar" }).click();
  await ana.getByRole("button", { name: "Nominaciones y votos" }).click();
  await ana.getByRole("button", { name: /Luis Torres/ }).click();
  await ana
    .getByRole("dialog")
    .getByRole("button", { name: "Confirmar" })
    .click();
  await expect(ana.getByText("Ya registraste tu voto")).toBeVisible();
  await expect(ana.getByRole("button", { name: /Luis Torres/ })).toBeDisabled();
  await confirm(admin, "Publicar resultados");
  await ana.getByRole("button", { name: "Actualizar" }).click();
  await expect(ana.getByText("1 votos")).toBeVisible();
  await ana.getByRole("button", { name: "Inicio", exact: true }).click();
  await ana.screenshot({
    path: "../artifacts/dashboard-desktop.png",
    fullPage: true,
  });
  await ana.setViewportSize({ width: 390, height: 844 });
  await ana.screenshot({ path: "../artifacts/dashboard-mobile.png" });
  expect(
    await ana.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await ana.getByRole("button", { name: "Cerrar sesión" }).click();
  await login(ana, `ana${suffix}`);
  await expect(
    ana.getByRole("button", { name: "Crear mi cuenta" }),
  ).toHaveCount(0);
  expect(consoleErrors).toEqual([]);
  await Promise.all(contexts.map((context) => context.close()));
});
