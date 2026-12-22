import {
  PortalError,
  buildOverdueReminderMessage,
  getClientPortalView,
  issueClientMagicLink,
  listAuditLogs,
  listChecklistsWithItems,
  listClients,
  reviewChecklistItem,
  submitPortalItem,
} from "@/core/portal";
import { createDatabase } from "@/db";
import { seedDatabase } from "@/db/seed";
import { describe, expect, it } from "vitest";

async function makeSeededTestDb() {
  const ctx = createDatabase(":memory:");
  await seedDatabase(ctx);
  return ctx;
}

describe("Multi-Tenant Isolation, Document Lifecycle & Immutable Audit Log", () => {
  it("seeds 2 tenants, 4 clients, and 14 items idempotently", async () => {
    const ctx = createDatabase(":memory:");
    const first = await seedDatabase(ctx);
    expect(first.seeded).toBe(true);
    expect(first.tenants).toBe(2);
    expect(first.clients).toBe(4);
    expect(first.items).toBe(14);

    const second = await seedDatabase(ctx);
    expect(second.seeded).toBe(false);
    expect(second.items).toBe(14);
    ctx.sqlite.close();
  });

  it("strictly scopes clients, checklists, and audit logs to the active tenant", async () => {
    const ctx = await makeSeededTestDb();

    const efsClients = listClients(ctx, "tenant-efs");
    const ncsClients = listClients(ctx, "tenant-ncs");

    expect(efsClients.map((c) => c.id).sort()).toEqual([
      "client-efs-1",
      "client-efs-2",
    ]);
    expect(ncsClients.map((c) => c.id).sort()).toEqual([
      "client-ncs-1",
      "client-ncs-2",
    ]);

    const efsChecklists = listChecklistsWithItems(ctx, "tenant-efs");
    expect(efsChecklists.every((ch) => ch.tenantId === "tenant-efs")).toBe(
      true,
    );

    const ncsAudit = listAuditLogs(ctx, "tenant-ncs");
    expect(ncsAudit.length).toBeGreaterThan(0);
    expect(ncsAudit.every((l) => l.tenantId === "tenant-ncs")).toBe(true);
    ctx.sqlite.close();
  });

  it("blocks tenant A from issuing magic links or reviewing tenant B resources (403)", async () => {
    const ctx = await makeSeededTestDb();
    const actor = { name: "Admin EFS", role: "admin" };

    expect(() =>
      issueClientMagicLink(ctx, "tenant-efs", "client-ncs-1", actor),
    ).toThrowError(PortalError);

    try {
      issueClientMagicLink(ctx, "tenant-efs", "client-ncs-1", actor);
    } catch (err) {
      expect(err).toBeInstanceOf(PortalError);
      expect((err as PortalError).status).toBe(403);
      expect((err as PortalError).code).toBe("TENANT_ACCESS_DENIED");
    }

    try {
      reviewChecklistItem(
        ctx,
        "tenant-efs",
        "item-ncs-2",
        { decision: "approved", reviewNote: "Intento cross-tenant" },
        actor,
      );
      expect.unreachable("Should have rejected cross-tenant review");
    } catch (err) {
      expect(err).toBeInstanceOf(PortalError);
      expect((err as PortalError).status).toBe(403);
      expect((err as PortalError).code).toBe("TENANT_ACCESS_DENIED");
    }

    ctx.sqlite.close();
  });

  it("blocks a client magic link from submitting another client's checklist item", async () => {
    const ctx = await makeSeededTestDb();

    try {
      submitPortalItem(ctx, "tenant-efs", "client-efs-1", {
        itemId: "item-efs-7", // belongs to client-efs-2
        filename: "spoofed.pdf",
      });
      expect.unreachable("Should reject cross-client submission");
    } catch (err) {
      expect(err).toBeInstanceOf(PortalError);
      expect((err as PortalError).status).toBe(403);
      expect((err as PortalError).code).toBe("CLIENT_SCOPE_VIOLATION");
    }

    ctx.sqlite.close();
  });

  it("executes pending -> submitted -> approved lifecycle and appends immutable audit logs", async () => {
    const ctx = await makeSeededTestDb();
    const beforeLogs = listAuditLogs(ctx, "tenant-efs", 100).length;

    // 1. Client submits pending item-efs-4
    const submitted = submitPortalItem(ctx, "tenant-efs", "client-efs-1", {
      itemId: "item-efs-4",
      filename: "retenciones-2026-12.pdf",
      note: "Certificados IIBB y Ganancias",
    });
    expect(submitted.status).toBe("submitted");
    expect(submitted.submissionFilename).toBe("retenciones-2026-12.pdf");

    // 2. Submitting an already submitted item fails with 409
    try {
      submitPortalItem(ctx, "tenant-efs", "client-efs-1", {
        itemId: "item-efs-4",
        filename: "dup.pdf",
      });
      expect.unreachable("Should fail with 409");
    } catch (err) {
      expect((err as PortalError).status).toBe(409);
    }

    // 3. Staff approves item-efs-4
    const approved = reviewChecklistItem(
      ctx,
      "tenant-efs",
      "item-efs-4",
      { decision: "approved", reviewNote: "Montos verificados" },
      { name: "Analista Senior", role: "staff" },
    );
    expect(approved.status).toBe("approved");
    expect(approved.reviewNote).toBe("Montos verificados");

    // 4. Audit log grew by 2 append-only records
    const afterLogs = listAuditLogs(ctx, "tenant-efs", 100);
    expect(afterLogs.length).toBe(beforeLogs + 2);
    expect(afterLogs[0]?.action).toBe("item.approved");
    expect(afterLogs[1]?.action).toBe("item.submitted");

    // 5. Client portal progress reflects the newly approved item
    const portal = getClientPortalView(ctx, "tenant-efs", "client-efs-1");
    expect(portal.progress.approvedItems).toBe(2);
    ctx.sqlite.close();
  });

  it("allows resubmission of a rejected item and generates overdue reminders", async () => {
    const ctx = await makeSeededTestDb();

    // item-efs-3 starts as rejected -> client resubmits
    const resubmitted = submitPortalItem(ctx, "tenant-efs", "client-efs-1", {
      itemId: "item-efs-3",
      filename: "nomina-completa-dic-v2.zip",
      note: "Ahora incluye sucursal oeste y F.931",
    });
    expect(resubmitted.status).toBe("submitted");
    expect(resubmitted.reviewNote).toBeNull();

    // Overdue detection on a date after due_date (2026-12-15)
    const checklists = listChecklistsWithItems(ctx, "tenant-efs", {
      clientId: "client-efs-2",
      todayIso: "2026-12-22T12:00:00.000Z",
    });
    expect(checklists[0]?.isOverdue).toBe(true);
    expect(checklists[0]?.overdueReminder).toContain("Martín Herrera");
    expect(checklists[0]?.overdueReminder).toContain("Estudio Fiscal Sur");

    const customMsg = buildOverdueReminderMessage({
      tenantName: "Estudio Fiscal Sur",
      clientName: "Sofía",
      checklistTitle: "Cierre Fiscal",
      dueDate: "2026-12-15",
      pendingTitles: ["Doc A", "Doc B", "Doc C", "Doc D"],
    });
    expect(customMsg).toContain("(+1 más)");
    ctx.sqlite.close();
  });
});
