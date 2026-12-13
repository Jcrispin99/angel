import { test, expect } from "@playwright/test";

const password = "Navidad!Prueba2026";
const GIFT_PHOTO = {
  name: "regalo.png",
  mimeType: "image/png",
  buffer: Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAADAAAAAgCAIAAADbtmxLAAAAT0lEQVR4nM3OQQEAIBCAMKSkVQxoMP9XQJZg655NicRIjMRIjMRIjMRIjMRIjMRIjMRIjMRIjMRIjMRIjMRIjMRIjMRIjMRIjMRIjMRIjL8D0wPdiQHTRpGK2gAAAABJRU5ErkJggg==",
    "base64",
  ),
};

async function signUp(page, username, name) {
  await page.goto("/");
  await page.getByRole("button", { name: "Crear mi cuenta" }).click();
  await page.getByLabel("DNI", { exact: true }).fill(username);
  const [firstName, lastName] = name.split(" ");
  await page.getByLabel("Nombres", { exact: true }).fill(firstName);
  await page.getByLabel("Apellidos", { exact: true }).fill(lastName);
  await page.getByRole("button", { name: "Registrarme" }).click();
  await expect(
    page.getByRole("heading", {
      name: new RegExp(`Hola, ${name.split(" ")[0]}`),
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Mis regalos", exact: true }).click();
}

async function register(page, username, name) {
  await signUp(page, username, name);
  for (let n = 1; n <= 3; n++) {
    await page
      .getByLabel(`Regalo ${n}`, { exact: true })
      .fill(`Libro de ${name} ${n}`);
    await page
      .getByLabel(`Enlace del regalo ${n} (opcional)`)
      .fill("https://example.com/regalo");
    await page
      .getByLabel(`Monto del regalo ${n} en S/ (opcional)`)
      .fill("45.90");
    await page
      .getByLabel(`Imagen del regalo ${n} (opcional)`)
      .setInputFiles(GIFT_PHOTO);
  }
  await page.getByRole("button", { name: "Guardar mis regalos" }).click();
  await expect(page.getByRole("status")).toContainText("quedaron guardados");
}

async function login(page, username, secret = password) {
  await page.goto("/");
  if (username === "organizador") {
    await page.getByRole("button", { name: "Acceso administrador" }).click();
    await page.getByLabel("Usuario", { exact: true }).fill(username);
    await page.getByLabel("Contraseña", { exact: true }).fill(secret);
  } else {
    await page.getByRole("button", { name: "Ya tengo cuenta" }).click();
    await page.getByLabel("DNI", { exact: true }).fill(username);
  }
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

test("workers register, receive private assignments and nominate once as their vote", async ({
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
  await register(ana, "91000001", "Ana Pérez");
  await register(luis, "91000002", "Luis Torres");
  await ana.getByRole("button", { name: "Actualizar" }).click();
  const registered = ana.getByRole("complementary", { name: /Inscritos/ });
  await expect(registered.getByRole("listitem")).toHaveCount(2);
  await expect(
    registered.getByRole("listitem").filter({ hasText: "Luis Torres" }),
  ).toContainText("Por confirmar");
  await ana.screenshot({
    path: "../artifacts/gifts-desktop.png",
    fullPage: true,
  });
  await ana.setViewportSize({ width: 390, height: 844 });
  await registered.scrollIntoViewIfNeeded();
  await ana.screenshot({ path: "../artifacts/gifts-mobile.png" });
  expect(
    await ana.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await ana.setViewportSize({ width: 1440, height: 1000 });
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
    ).toContainText("Listo para sortear");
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
  await ana.getByLabel("Elige a un compañero").fill("luis");
  await ana.getByRole("option", { name: "Luis Torres", exact: true }).click();
  await confirm(ana, "Nominar");
  await expect(ana.getByText("Tu voto: Luis Torres")).toBeVisible();
  await expect(ana.getByLabel("Elige a un compañero")).toHaveCount(0);
  await expect(ana.locator(".nominees")).toContainText("Luis Torres");
  await expect(admin.getByText("Inscripciones abiertas")).toBeVisible();
  for (const [label, name] of [
    ["Quién regala", "Ana Pérez"],
    ["A quién le regala", "Luis Torres"],
  ]) {
    await admin.getByLabel(label, { exact: true }).fill(name.split(" ")[0]);
    await admin.getByRole("option", { name, exact: true }).click();
  }
  await admin
    .getByRole("form", { name: "Debe regalarle a" })
    .getByRole("button", { name: "Agregar regla" })
    .click();
  await expect(
    admin.getByText("Ana Pérez debe regalarle a Luis Torres"),
  ).toBeVisible();
  await admin.getByRole("button", { name: "Previsualizar sorteo" }).click();
  await admin.getByRole("button", { name: "Ver parejas" }).click();
  await expect(admin.getByText("Ana Pérez → Luis Torres")).toBeVisible();
  await ana.getByRole("button", { name: "Actualizar" }).click();
  await ana
    .getByRole("button", { name: "Mi amigo secreto", exact: true })
    .click();
  await expect(ana.getByText("Estás en lista de espera")).toBeVisible();
  await admin
    .locator(".draw-planner")
    .screenshot({ path: "../artifacts/draw-planner.png" });
  await confirm(admin, "Publicar sorteo");
  await expect(admin.getByRole("status")).toContainText("Sorteo publicado");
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
  await expect(ana.getByText("S/ 45.90")).toHaveCount(3);
  const photos = ana.getByRole("img", { name: /^Imagen de Libro de Luis/ });
  await expect(photos).toHaveCount(3);
  for (const photo of await photos.all())
    expect(await photo.evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
  await ana.screenshot({
    path: "../artifacts/recipient-desktop.png",
    fullPage: true,
  });
  await confirm(admin, "Publicar resultados");
  await ana.getByRole("button", { name: "Actualizar" }).click();
  await ana.getByRole("button", { name: "Nominaciones y votos" }).click();
  await expect(ana.getByText("1 voto", { exact: true })).toBeVisible();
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
  await login(ana, "91000001");
  await expect(
    ana.getByRole("button", { name: "Crear mi cuenta" }),
  ).toHaveCount(0);
  expect(consoleErrors).toEqual([]);
  await Promise.all(contexts.map((context) => context.close()));
});

test("the organizer also draws those still missing gifts and they fill their empty slots", async ({
  browser,
}) => {
  const contexts = await Promise.all([
    browser.newContext(),
    browser.newContext(),
    browser.newContext(),
  ]);
  const [rosa, jose, admin] = await Promise.all(
    contexts.map((context) => context.newPage()),
  );
  const consoleErrors = [];
  for (const page of [rosa, jose, admin])
    page.on("pageerror", (error) => consoleErrors.push(error.message));
  await signUp(rosa, "92000001", "Rosa Díaz");
  await signUp(jose, "92000002", "José Ríos");
  await jose.getByLabel("Regalo 1", { exact: true }).fill("Bufanda");
  await jose.getByRole("button", { name: "Guardar mis regalos" }).click();
  await expect(jose.getByRole("status")).toContainText("quedaron guardados");
  await login(admin, "organizador", "Organiza!Prueba2026");
  await admin.getByRole("button", { name: "Organizar evento" }).click();
  for (const name of ["Rosa Díaz", "José Ríos"])
    await admin
      .getByRole("row")
      .filter({ hasText: name })
      .getByRole("button", { name: "Aprobar", exact: true })
      .click();
  await expect(
    admin.getByText(/Aprobados sin sus tres regalos: 2\./),
  ).toBeVisible();
  await expect(
    admin.getByRole("button", { name: "Previsualizar sorteo" }),
  ).toBeDisabled();
  await admin
    .getByRole("button", { name: "Sortear también a los que faltan" })
    .click();
  await expect(
    admin.getByText(/Incluye a quienes aún no completan sus regalos/),
  ).toBeVisible();
  await admin
    .locator(".draw-planner")
    .screenshot({ path: "../artifacts/draw-missing.png" });
  await confirm(admin, "Publicar sorteo");
  await expect(admin.getByRole("status")).toContainText("Sorteo publicado");
  await rosa.getByRole("button", { name: "Actualizar" }).click();
  await rosa
    .getByRole("button", { name: "Mi amigo secreto", exact: true })
    .click();
  await expect(
    rosa.getByRole("heading", { name: "José Ríos", exact: true }),
  ).toBeVisible();
  await expect(rosa.getByText(/Aún puede sumar opciones/)).toBeVisible();
  await jose.getByRole("button", { name: "Actualizar" }).click();
  await jose.getByRole("button", { name: "Mis regalos", exact: true }).click();
  await expect(jose.getByLabel("Regalo 1", { exact: true })).toBeDisabled();
  await expect(jose.getByText(/Ya estás en el sorteo/)).toBeVisible();
  await jose.getByLabel("Regalo 2", { exact: true }).fill("Taza");
  await jose.getByRole("button", { name: "Guardar mis regalos" }).click();
  await expect(jose.getByRole("status")).toContainText("quedaron guardados");
  await expect(jose.getByLabel("Regalo 2", { exact: true })).toBeDisabled();
  await jose.screenshot({
    path: "../artifacts/gifts-after-draw.png",
    fullPage: true,
  });
  await jose.setViewportSize({ width: 390, height: 844 });
  expect(
    await jose.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await jose
    .getByRole("button", { name: "Mi amigo secreto", exact: true })
    .click();
  await expect(jose.getByText(/Aún no eligió sus regalos/)).toBeVisible();
  await rosa.getByRole("button", { name: "Actualizar" }).click();
  await expect(rosa.getByText("Taza", { exact: true })).toBeVisible();
  expect(consoleErrors).toEqual([]);
  await Promise.all(contexts.map((context) => context.close()));
});
