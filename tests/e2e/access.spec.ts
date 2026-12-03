import { expect, test } from "@playwright/test";

test("login responsivo e alternância de visibilidade da senha", async ({
  page,
}) => {
  await page.goto("/login");
  await expect(
    page.getByRole("heading", { name: "Entrar no ConfereAI" }),
  ).toBeVisible();
  await expect(page.getByLabel("E-mail")).toBeVisible();
  await page.getByRole("button", { name: "Mostrar senha" }).click();
  await expect(page.locator("#password")).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Ocultar senha" }).click();
  await expect(page.locator("#password")).toHaveAttribute("type", "password");
  await expect(page.getByRole("button", { name: "Entrar com Google" })).toHaveCount(
    process.env.AUTH_GOOGLE_ENABLED === "true" ? 1 : 0,
  );
});

test("redireciona rotas privadas e protege downloads sem sessão", async ({
  page,
  request,
}) => {
  await page.goto("/patrimonio");
  await expect(page).toHaveURL(/\/login$/);
  const result = await request.get("/api/exportar?kind=assets&format=csv");
  expect(result.status()).toBe(401);
});

test("login válido e navegação autenticada com Supabase de teste", async ({
  page,
  isMobile,
}) => {
  const email = process.env.E2E_ADMIN_EMAIL;
  const password = process.env.E2E_ADMIN_PASSWORD;
  test.skip(!email || !password, "Exige administrador em Supabase de teste.");
  await page.goto("/login");
  await page.getByLabel("E-mail").fill(email!);
  await page.locator("#password").fill(password!);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Painel patrimonial" }),
  ).toBeVisible();
  if (isMobile) await page.getByRole("button", { name: "Abrir menu" }).click();
  await page
    .getByRole("link", { name: "Consulta patrimonial", exact: true })
    .first()
    .click();
  await page.getByRole("button", { name: "Escanear" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Digitar manualmente" }).click();
  await expect(page.getByLabel("Buscar bens")).toBeVisible();
});

test("credenciais inválidas e conta autenticada sem autorização", async ({
  page,
}) => {
  const email = process.env.E2E_UNAUTHORIZED_EMAIL;
  const password = process.env.E2E_UNAUTHORIZED_PASSWORD;
  test.skip(
    !email || !password,
    "Exige conta sem vínculo em Supabase de teste.",
  );
  await page.goto("/login");
  await page.getByLabel("E-mail").fill(email!);
  await page.locator("#password").fill(password! + "-incorreta");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(
    "E-mail ou senha inválidos",
  );
  await page.locator("#password").fill(password!);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Sua conta não está autorizada",
  );
});
