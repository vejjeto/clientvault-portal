import { expect, test } from "@playwright/test";

test("multi-tenant workspace switch and passwordless magic link submission", async ({
  page,
}) => {
  await page.goto("/demo");

  // Default tenant: Estudio Fiscal Sur
  await expect(page.getByText("Distribuidora Andina S.A.")).toBeVisible();
  await expect(page.getByText("Kora Coffee Roasters")).toHaveCount(0);

  // Switch to Norte Creativo Studio -> isolated clients
  await page.getByTestId("tenant-switcher").selectOption("tenant-ncs");
  await expect(page.getByText("Kora Coffee Roasters")).toBeVisible();
  await expect(page.getByText("Distribuidora Andina S.A.")).toHaveCount(0);

  // Generate Magic Link for Kora Coffee Roasters (client-ncs-1)
  await page.getByTestId("magic-link-btn-client-ncs-1").click();
  const openPortalLink = page.getByTestId("open-portal-link-client-ncs-1");
  await expect(openPortalLink).toBeVisible();

  // Navigate to passwordless white-label client portal
  await openPortalLink.click();
  await expect(page).toHaveURL(/\/portal\//);
  await expect(page.getByText("Norte Creativo Studio")).toBeVisible();
  await expect(page.getByText("Kora Coffee Roasters")).toBeVisible();

  // Submit pending item-ncs-4 if still pending
  const fileInput = page.getByTestId("filename-input-item-ncs-4");
  if ((await fileInput.count()) > 0) {
    await fileInput.fill("accesos-meta-ads-2026.png");
    await page
      .getByTestId("note-input-item-ncs-4")
      .fill("Permisos de socio confirmados");
    await page.getByTestId("submit-btn-item-ncs-4").click();
    await expect(page.getByText("accesos-meta-ads-2026.png")).toBeVisible();
  }
});
