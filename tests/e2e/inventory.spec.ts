import { expect, test } from "@playwright/test";

test("importa, inicia inventário, registra resultado e exporta relatório", async ({
  page,
  request,
}, testInfo) => {
  const email = process.env.E2E_ADMIN_EMAIL;
  const password = process.env.E2E_ADMIN_PASSWORD;
  test.skip(
    testInfo.project.name !== "desktop" ||
      process.env.E2E_WRITE_ENABLED !== "1" ||
      !email ||
      !password,
    "Executar exclusivamente em um banco de homologação descartável.",
  );
  await page.goto("/login");
  await page.getByLabel("E-mail").fill(email!);
  await page.locator("#password").fill(password!);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Painel patrimonial" }),
  ).toBeVisible();

  const number = "000" + Date.now();
  await page.goto("/importacoes");
  await page.getByLabel("Arquivo CSV ou XLSX").setInputFiles({
    name: "siad-homologacao.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      "Código Unidade Responsável;Número Patrimônio;Estado Conservação Bem;Número Patrimonial Anterior;Descrição do Bem;Valor Bem\n" +
        `2301701;${number};BOM;0001;Mesa de homologação;100,00`,
    ),
  });
  await page.getByRole("button", { name: "Analisar arquivo" }).click();
  await expect(
    page.getByRole("heading", { name: "Prévia da importação" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Confirmar importação" }).click();
  await expect(page.getByRole("status").first()).toContainText("inserido");

  await page.goto("/inventarios/novo");
  await page.getByLabel("Título").fill("Inventário de homologação " + number);
  await page.getByLabel("Início", { exact: true }).fill("2026-01-01");
  await page.getByLabel("Prazo final").fill("2026-12-31");
  await page.getByRole("button", { name: "Criar inventário" }).click();
  await expect(
    page.getByRole("heading", {
      name: "Inventário de homologação " + number,
      exact: true,
      level: 1,
    }),
  ).toBeVisible();
  const sessionPath = page.url();
  await page.getByText("Gerenciar situação", { exact: true }).click();
  await page.getByRole("button", { name: "Iniciar conferência" }).click();
  await page.getByRole("link", { name: "Conferir bens" }).click();
  await page.getByLabel("Número patrimonial").fill(number);
  await page.getByRole("button", { name: "Buscar", exact: true }).click();
  await page.getByLabel("Bem localizado").selectOption("yes");
  await page.getByLabel("Estado de conservação").selectOption("GOOD");
  await page.getByLabel("Destinação").selectOption("RECOLLECTION");
  await page
    .getByLabel("Identificação", { exact: true })
    .selectOption("BARCODE");
  await expect(page.getByLabel("Necessita de reavaliação")).toHaveValue("Sim");
  await page
    .getByRole("button", { name: "Salvar conferência", exact: true })
    .click();
  await expect(
    page.getByText("Conferência salva.", { exact: true }).first(),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Destinação")).toHaveValue("RECOLLECTION");
  const session = new URL(sessionPath).pathname.split("/").at(-1);
  const report = await request.get(
    `/api/exportar?kind=inventory&session=${session}&format=csv&report=recollection`,
    {
      headers: {
        cookie: (await page.context().cookies())
          .map(({ name, value }) => `${name}=${value}`)
          .join("; "),
      },
    },
  );
  expect(report.status()).toBe(200);
  expect(await report.text()).toContain(number);
  await page.goto(sessionPath);
  await page.getByText("Gerenciar situação", { exact: true }).click();
  await page.getByLabel("Confirmo a finalização").check();
  await page.getByRole("button", { name: "Finalizar", exact: true }).click();
  await expect(page.getByRole("link", { name: "Conferir bens" })).toHaveCount(
    0,
  );
});
