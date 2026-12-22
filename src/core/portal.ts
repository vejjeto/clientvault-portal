import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import type { DatabaseContext } from "@/db";
import { z } from "zod";
import { createMagicLinkToken } from "./auth";

export class PortalError extends Error {
  readonly status: 400 | 401 | 403 | 404 | 409;
  readonly code: string;
  readonly title: string;

  constructor(
    status: 400 | 401 | 403 | 404 | 409,
    code: string,
    title: string,
    detail: string,
  ) {
    super(detail);
    this.name = "PortalError";
    this.status = status;
    this.code = code;
    this.title = title;
  }
}

export interface ActorInfo {
  name: string;
  role: string;
}

export interface TenantDTO {
  id: string;
  slug: string;
  name: string;
  brandColor: string;
  logoInitials: string;
  supportEmail: string;
  createdAt: string;
}

export interface ClientDTO {
  id: string;
  tenantId: string;
  name: string;
  companyName: string;
  email: string;
  portalSlug: string;
  status: "active" | "onboarding" | "archived";
  createdAt: string;
  totalItems: number;
  approvedItems: number;
  submittedItems: number;
  pendingItems: number;
  rejectedItems: number;
  completionRate: number;
}

export interface ChecklistItemDTO {
  id: string;
  tenantId: string;
  checklistId: string;
  title: string;
  description: string;
  required: boolean;
  status: "pending" | "submitted" | "approved" | "rejected";
  submissionFilename: string | null;
  submissionNote: string | null;
  reviewNote: string | null;
  submittedAt: string | null;
  reviewedAt: string | null;
}

export interface ChecklistWithItemsDTO {
  id: string;
  tenantId: string;
  clientId: string;
  clientName: string;
  companyName: string;
  title: string;
  periodLabel: string;
  dueDate: string;
  createdAt: string;
  isOverdue: boolean;
  overdueReminder: string | null;
  completionRate: number;
  items: ChecklistItemDTO[];
}

export interface AuditLogDTO {
  id: string;
  tenantId: string;
  actorName: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  detail: string;
  createdAt: string;
}

export interface WorkspaceMetricsDTO {
  activeClients: number;
  pendingItems: number;
  submittedItems: number;
  approvedItems: number;
  rejectedItems: number;
  totalItems: number;
  completionRate: number;
  byClient: Array<{
    clientId: string;
    companyName: string;
    approved: number;
    submitted: number;
    pending: number;
    rejected: number;
  }>;
}

export interface ClientPortalViewDTO {
  tenant: TenantDTO;
  client: {
    id: string;
    name: string;
    companyName: string;
    email: string;
    status: "active" | "onboarding" | "archived";
  };
  progress: {
    totalItems: number;
    approvedItems: number;
    submittedItems: number;
    pendingItems: number;
    rejectedItems: number;
    completionRate: number;
  };
  checklists: ChecklistWithItemsDTO[];
}

export const UpdateTenantBrandingSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  brandColor: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, "Debe ser un color HEX válido (#RRGGBB)")
    .optional(),
  logoInitials: z
    .string()
    .trim()
    .min(1)
    .max(3)
    .transform((s) => s.toUpperCase())
    .optional(),
  supportEmail: z.string().trim().email().optional(),
});

export const CreateClientSchema = z.object({
  name: z.string().trim().min(2).max(80),
  companyName: z.string().trim().min(2).max(100),
  email: z.string().trim().email(),
  status: z.enum(["active", "onboarding", "archived"]).default("active"),
});

export const CreateChecklistSchema = z.object({
  clientId: z.string().trim().min(1),
  title: z.string().trim().min(3).max(120),
  periodLabel: z.string().trim().min(2).max(32),
  dueDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Formato esperado YYYY-MM-DD"),
  items: z
    .array(
      z.object({
        title: z.string().trim().min(2).max(120),
        description: z.string().trim().min(2).max(300),
        required: z.boolean().default(true),
      }),
    )
    .min(1)
    .max(20),
});

export const ReviewItemSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
  reviewNote: z.string().trim().max(400).optional(),
});

export const SubmitPortalItemSchema = z.object({
  itemId: z.string().trim().min(1),
  filename: z
    .string()
    .trim()
    .min(3)
    .max(160)
    .regex(
      /^[a-zA-Z0-9._\- ]+$/,
      "El nombre de archivo solo puede contener letras, números, puntos, guiones y espacios",
    ),
  note: z.string().trim().max(400).optional(),
});

/**
 * Enforce strict multi-tenant boundary.
 * Tenant A must never read, issue magic links for, or mutate Tenant B's resources.
 */
export function assertTenantAccess(
  resourceTenantId: string,
  activeTenantId: string,
  resourceLabel: string,
): void {
  if (resourceTenantId !== activeTenantId) {
    throw new PortalError(
      403,
      "TENANT_ACCESS_DENIED",
      "Aislamiento multi-tenant",
      `Acceso denegado: el recurso '${resourceLabel}' pertenece a otro tenant y no puede consultarse ni modificarse.`,
    );
  }
}

export function buildOverdueReminderMessage(params: {
  tenantName: string;
  clientName: string;
  checklistTitle: string;
  dueDate: string;
  pendingTitles: string[];
}): string {
  const list = params.pendingTitles.slice(0, 3).join(", ");
  const suffix =
    params.pendingTitles.length > 3
      ? ` (+${params.pendingTitles.length - 3} más)`
      : "";
  return `Hola ${params.clientName}, desde ${params.tenantName} te recordamos que "${params.checklistTitle}" venció el ${params.dueDate} y aún restan entregar: ${list}${suffix}. Puedes subirlos sin contraseña desde tu Magic Link.`;
}

function writeAuditLog(
  sqlite: DatabaseSync,
  entry: {
    tenantId: string;
    actorName: string;
    actorRole: string;
    action: string;
    targetType: string;
    targetId: string;
    detail: string;
    createdAt?: string;
  },
): AuditLogDTO {
  const id = `audit-${randomUUID().slice(0, 12)}`;
  const createdAt = entry.createdAt ?? new Date().toISOString();
  sqlite
    .prepare(
      `INSERT INTO audit_logs (
         id, tenant_id, actor_name, actor_role, action, target_type, target_id, detail, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      id,
      entry.tenantId,
      entry.actorName,
      entry.actorRole,
      entry.action,
      entry.targetType,
      entry.targetId,
      entry.detail,
      createdAt,
    );
  return {
    id,
    tenantId: entry.tenantId,
    actorName: entry.actorName,
    actorRole: entry.actorRole,
    action: entry.action,
    targetType: entry.targetType,
    targetId: entry.targetId,
    detail: entry.detail,
    createdAt,
  };
}

interface RawTenantRow {
  id: string;
  slug: string;
  name: string;
  brand_color: string;
  logo_initials: string;
  support_email: string;
  created_at: string;
}

function mapTenant(row: RawTenantRow): TenantDTO {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    brandColor: row.brand_color,
    logoInitials: row.logo_initials,
    supportEmail: row.support_email,
    createdAt: row.created_at,
  };
}

interface RawItemRow {
  id: string;
  tenant_id: string;
  checklist_id: string;
  title: string;
  description: string;
  required: number;
  status: "pending" | "submitted" | "approved" | "rejected";
  submission_filename: string | null;
  submission_note: string | null;
  review_note: string | null;
  submitted_at: string | null;
  reviewed_at: string | null;
}

function mapItem(row: RawItemRow): ChecklistItemDTO {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    checklistId: row.checklist_id,
    title: row.title,
    description: row.description,
    required: Number(row.required) === 1,
    status: row.status,
    submissionFilename: row.submission_filename,
    submissionNote: row.submission_note,
    reviewNote: row.review_note,
    submittedAt: row.submitted_at,
    reviewedAt: row.reviewed_at,
  };
}

export function listTenants(ctx: DatabaseContext): TenantDTO[] {
  const rows = ctx.sqlite
    .prepare("SELECT * FROM tenants ORDER BY created_at ASC")
    .all() as unknown as RawTenantRow[];
  return rows.map(mapTenant);
}

export function getTenantById(
  ctx: DatabaseContext,
  tenantId: string,
): TenantDTO {
  const row = ctx.sqlite
    .prepare("SELECT * FROM tenants WHERE id = ?")
    .get(tenantId) as unknown as RawTenantRow | undefined;
  if (!row) {
    throw new PortalError(
      404,
      "TENANT_NOT_FOUND",
      "Tenant no encontrado",
      `No existe un tenant con id '${tenantId}'.`,
    );
  }
  return mapTenant(row);
}

export function updateTenantBranding(
  ctx: DatabaseContext,
  tenantId: string,
  input: z.infer<typeof UpdateTenantBrandingSchema>,
  actor: ActorInfo,
): TenantDTO {
  const current = getTenantById(ctx, tenantId);
  const nextName = input.name ?? current.name;
  const nextColor = input.brandColor ?? current.brandColor;
  const nextInitials = input.logoInitials ?? current.logoInitials;
  const nextEmail = input.supportEmail ?? current.supportEmail;

  ctx.sqlite.exec("BEGIN IMMEDIATE TRANSACTION;");
  try {
    ctx.sqlite
      .prepare(
        `UPDATE tenants
         SET name = ?, brand_color = ?, logo_initials = ?, support_email = ?
         WHERE id = ?`,
      )
      .run(nextName, nextColor, nextInitials, nextEmail, tenantId);

    writeAuditLog(ctx.sqlite, {
      tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: "tenant.branding_updated",
      targetType: "tenant",
      targetId: tenantId,
      detail: `Actualizó branding white-label (${nextName}, ${nextColor}, ${nextInitials})`,
    });
    ctx.sqlite.exec("COMMIT;");
  } catch (err) {
    ctx.sqlite.exec("ROLLBACK;");
    throw err;
  }

  return getTenantById(ctx, tenantId);
}

interface RawClientWithStatsRow {
  id: string;
  tenant_id: string;
  name: string;
  company_name: string;
  email: string;
  portal_slug: string;
  status: "active" | "onboarding" | "archived";
  created_at: string;
  total_items: number;
  approved_items: number;
  submitted_items: number;
  pending_items: number;
  rejected_items: number;
}

export function listClients(
  ctx: DatabaseContext,
  tenantId: string,
): ClientDTO[] {
  const rows = ctx.sqlite
    .prepare(
      `SELECT
         c.id, c.tenant_id, c.name, c.company_name, c.email, c.portal_slug, c.status, c.created_at,
         COUNT(ci.id) AS total_items,
         SUM(CASE WHEN ci.status = 'approved' THEN 1 ELSE 0 END) AS approved_items,
         SUM(CASE WHEN ci.status = 'submitted' THEN 1 ELSE 0 END) AS submitted_items,
         SUM(CASE WHEN ci.status = 'pending' THEN 1 ELSE 0 END) AS pending_items,
         SUM(CASE WHEN ci.status = 'rejected' THEN 1 ELSE 0 END) AS rejected_items
       FROM clients c
       LEFT JOIN checklists ch ON ch.client_id = c.id AND ch.tenant_id = c.tenant_id
       LEFT JOIN checklist_items ci ON ci.checklist_id = ch.id AND ci.tenant_id = c.tenant_id
       WHERE c.tenant_id = ?
       GROUP BY c.id
       ORDER BY c.created_at DESC`,
    )
    .all(tenantId) as unknown as RawClientWithStatsRow[];

  return rows.map((r) => {
    const total = Number(r.total_items ?? 0);
    const approved = Number(r.approved_items ?? 0);
    return {
      id: r.id,
      tenantId: r.tenant_id,
      name: r.name,
      companyName: r.company_name,
      email: r.email,
      portalSlug: r.portal_slug,
      status: r.status,
      createdAt: r.created_at,
      totalItems: total,
      approvedItems: approved,
      submittedItems: Number(r.submitted_items ?? 0),
      pendingItems: Number(r.pending_items ?? 0),
      rejectedItems: Number(r.rejected_items ?? 0),
      completionRate: total > 0 ? Math.round((approved / total) * 100) : 0,
    };
  });
}

function slugifySegment(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
}

export function createClient(
  ctx: DatabaseContext,
  tenantId: string,
  input: z.infer<typeof CreateClientSchema>,
  actor: ActorInfo,
): ClientDTO {
  const tenant = getTenantById(ctx, tenantId);
  const id = `client-${randomUUID().slice(0, 8)}`;
  const portalSlug = `${slugifySegment(tenant.slug).slice(0, 12)}-${slugifySegment(input.companyName)}-${id.slice(-4)}`;
  const createdAt = new Date().toISOString();

  ctx.sqlite.exec("BEGIN IMMEDIATE TRANSACTION;");
  try {
    ctx.sqlite
      .prepare(
        `INSERT INTO clients (id, tenant_id, name, company_name, email, portal_slug, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        tenantId,
        input.name,
        input.companyName,
        input.email,
        portalSlug,
        input.status,
        createdAt,
      );

    writeAuditLog(ctx.sqlite, {
      tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: "client.created",
      targetType: "client",
      targetId: id,
      detail: `Creó cliente ${input.companyName} (${input.name})`,
      createdAt,
    });
    ctx.sqlite.exec("COMMIT;");
  } catch (err) {
    ctx.sqlite.exec("ROLLBACK;");
    throw err;
  }

  return {
    id,
    tenantId,
    name: input.name,
    companyName: input.companyName,
    email: input.email,
    portalSlug,
    status: input.status,
    createdAt,
    totalItems: 0,
    approvedItems: 0,
    submittedItems: 0,
    pendingItems: 0,
    rejectedItems: 0,
    completionRate: 0,
  };
}

export function issueClientMagicLink(
  ctx: DatabaseContext,
  activeTenantId: string,
  clientId: string,
  actor: ActorInfo,
  baseUrl?: string,
): { token: string; path: string; url: string; expiresAt: string } {
  const client = ctx.sqlite
    .prepare(
      "SELECT id, tenant_id, name, company_name FROM clients WHERE id = ?",
    )
    .get(clientId) as
    | { id: string; tenant_id: string; name: string; company_name: string }
    | undefined;

  if (!client) {
    throw new PortalError(
      404,
      "CLIENT_NOT_FOUND",
      "Cliente no encontrado",
      `No existe el cliente '${clientId}'.`,
    );
  }
  assertTenantAccess(client.tenant_id, activeTenantId, "client");

  const { token, payload } = createMagicLinkToken(activeTenantId, client.id);
  const portalPath = `/portal/${token}`;
  const origin = (
    baseUrl ??
    process.env.NEXT_PUBLIC_APP_URL ??
    "http://localhost:3014"
  ).replace(/\/$/, "");

  writeAuditLog(ctx.sqlite, {
    tenantId: activeTenantId,
    actorName: actor.name,
    actorRole: actor.role,
    action: "magic_link.issued",
    targetType: "client",
    targetId: client.id,
    detail: `Generó Magic Link sin contraseña para ${client.company_name}`,
  });

  return {
    token,
    path: portalPath,
    url: `${origin}${portalPath}`,
    expiresAt: new Date(payload.exp * 1000).toISOString(),
  };
}

interface RawChecklistJoinedRow {
  id: string;
  tenant_id: string;
  client_id: string;
  client_name: string;
  company_name: string;
  title: string;
  period_label: string;
  due_date: string;
  created_at: string;
}

export function listChecklistsWithItems(
  ctx: DatabaseContext,
  tenantId: string,
  options?: { clientId?: string; todayIso?: string },
): ChecklistWithItemsDTO[] {
  const tenant = getTenantById(ctx, tenantId);
  const todayDate = (options?.todayIso ?? new Date().toISOString()).slice(
    0,
    10,
  );

  const checklistRows = (options?.clientId
    ? ctx.sqlite
        .prepare(
          `SELECT ch.*, c.name AS client_name, c.company_name
             FROM checklists ch
             INNER JOIN clients c ON c.id = ch.client_id AND c.tenant_id = ch.tenant_id
             WHERE ch.tenant_id = ? AND ch.client_id = ?
             ORDER BY ch.due_date ASC, ch.created_at DESC`,
        )
        .all(tenantId, options.clientId)
    : ctx.sqlite
        .prepare(
          `SELECT ch.*, c.name AS client_name, c.company_name
             FROM checklists ch
             INNER JOIN clients c ON c.id = ch.client_id AND c.tenant_id = ch.tenant_id
             WHERE ch.tenant_id = ?
             ORDER BY ch.due_date ASC, ch.created_at DESC`,
        )
        .all(tenantId)) as unknown as RawChecklistJoinedRow[];

  if (checklistRows.length === 0) return [];

  const itemRows = ctx.sqlite
    .prepare(
      `SELECT * FROM checklist_items
       WHERE tenant_id = ?
       ORDER BY rowid ASC`,
    )
    .all(tenantId) as unknown as RawItemRow[];

  const byChecklist = new Map<string, ChecklistItemDTO[]>();
  for (const raw of itemRows) {
    const mapped = mapItem(raw);
    const list = byChecklist.get(mapped.checklistId) ?? [];
    list.push(mapped);
    byChecklist.set(mapped.checklistId, list);
  }

  return checklistRows.map((ch) => {
    const items = byChecklist.get(ch.id) ?? [];
    const approvedCount = items.filter((i) => i.status === "approved").length;
    const incompleteTitles = items
      .filter((i) => i.status === "pending" || i.status === "rejected")
      .map((i) => i.title);
    const isOverdue = ch.due_date < todayDate && incompleteTitles.length > 0;
    const overdueReminder = isOverdue
      ? buildOverdueReminderMessage({
          tenantName: tenant.name,
          clientName: ch.client_name,
          checklistTitle: ch.title,
          dueDate: ch.due_date,
          pendingTitles: incompleteTitles,
        })
      : null;

    return {
      id: ch.id,
      tenantId: ch.tenant_id,
      clientId: ch.client_id,
      clientName: ch.client_name,
      companyName: ch.company_name,
      title: ch.title,
      periodLabel: ch.period_label,
      dueDate: ch.due_date,
      createdAt: ch.created_at,
      isOverdue,
      overdueReminder,
      completionRate:
        items.length > 0 ? Math.round((approvedCount / items.length) * 100) : 0,
      items,
    };
  });
}

export function createChecklist(
  ctx: DatabaseContext,
  tenantId: string,
  input: z.infer<typeof CreateChecklistSchema>,
  actor: ActorInfo,
): ChecklistWithItemsDTO {
  const client = ctx.sqlite
    .prepare(
      "SELECT id, tenant_id, name, company_name FROM clients WHERE id = ?",
    )
    .get(input.clientId) as
    | { id: string; tenant_id: string; name: string; company_name: string }
    | undefined;

  if (!client) {
    throw new PortalError(
      404,
      "CLIENT_NOT_FOUND",
      "Cliente no encontrado",
      `No existe el cliente '${input.clientId}'.`,
    );
  }
  assertTenantAccess(client.tenant_id, tenantId, "client");

  const checklistId = `chk-${randomUUID().slice(0, 8)}`;
  const createdAt = new Date().toISOString();

  ctx.sqlite.exec("BEGIN IMMEDIATE TRANSACTION;");
  try {
    ctx.sqlite
      .prepare(
        `INSERT INTO checklists (id, tenant_id, client_id, title, period_label, due_date, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        checklistId,
        tenantId,
        client.id,
        input.title,
        input.periodLabel,
        input.dueDate,
        createdAt,
      );

    const insertItem = ctx.sqlite.prepare(
      `INSERT INTO checklist_items (
         id, tenant_id, checklist_id, title, description, required, status
       ) VALUES (?, ?, ?, ?, ?, ?, 'pending')`,
    );
    for (const item of input.items) {
      insertItem.run(
        `item-${randomUUID().slice(0, 8)}`,
        tenantId,
        checklistId,
        item.title,
        item.description,
        item.required ? 1 : 0,
      );
    }

    writeAuditLog(ctx.sqlite, {
      tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: "checklist.created",
      targetType: "checklist",
      targetId: checklistId,
      detail: `Creó checklist "${input.title}" (${input.items.length} documentos) para ${client.company_name}`,
      createdAt,
    });
    ctx.sqlite.exec("COMMIT;");
  } catch (err) {
    ctx.sqlite.exec("ROLLBACK;");
    throw err;
  }

  const created = listChecklistsWithItems(ctx, tenantId, {
    clientId: client.id,
  }).find((ch) => ch.id === checklistId);
  if (!created) {
    throw new PortalError(
      404,
      "CHECKLIST_NOT_FOUND",
      "Checklist no encontrado",
      "No se pudo recuperar el checklist recién creado.",
    );
  }
  return created;
}

export function reviewChecklistItem(
  ctx: DatabaseContext,
  activeTenantId: string,
  itemId: string,
  input: z.infer<typeof ReviewItemSchema>,
  actor: ActorInfo,
): ChecklistItemDTO {
  const existing = ctx.sqlite
    .prepare("SELECT * FROM checklist_items WHERE id = ?")
    .get(itemId) as unknown as RawItemRow | undefined;

  if (!existing) {
    throw new PortalError(
      404,
      "ITEM_NOT_FOUND",
      "Documento no encontrado",
      `No existe el documento '${itemId}'.`,
    );
  }
  assertTenantAccess(existing.tenant_id, activeTenantId, "checklist_item");

  if (existing.status !== "submitted") {
    throw new PortalError(
      409,
      "INVALID_STATE_TRANSITION",
      "Transición de estado inválida",
      `Solo se pueden revisar documentos en estado 'submitted'. Estado actual: '${existing.status}'.`,
    );
  }

  const reviewedAt = new Date().toISOString();
  const note = input.reviewNote?.trim() || null;

  ctx.sqlite.exec("BEGIN IMMEDIATE TRANSACTION;");
  try {
    ctx.sqlite
      .prepare(
        `UPDATE checklist_items
         SET status = ?, review_note = ?, reviewed_at = ?
         WHERE id = ? AND tenant_id = ?`,
      )
      .run(input.decision, note, reviewedAt, itemId, activeTenantId);

    writeAuditLog(ctx.sqlite, {
      tenantId: activeTenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: input.decision === "approved" ? "item.approved" : "item.rejected",
      targetType: "checklist_item",
      targetId: itemId,
      detail:
        input.decision === "approved"
          ? `Aprobó "${existing.title}"${note ? `: ${note}` : ""}`
          : `Rechazó "${existing.title}"${note ? `: ${note}` : ""}`,
      createdAt: reviewedAt,
    });
    ctx.sqlite.exec("COMMIT;");
  } catch (err) {
    ctx.sqlite.exec("ROLLBACK;");
    throw err;
  }

  const updated = ctx.sqlite
    .prepare("SELECT * FROM checklist_items WHERE id = ? AND tenant_id = ?")
    .get(itemId, activeTenantId) as unknown as RawItemRow;
  return mapItem(updated);
}

export function getClientPortalView(
  ctx: DatabaseContext,
  tenantId: string,
  clientId: string,
  todayIso?: string,
): ClientPortalViewDTO {
  const tenant = getTenantById(ctx, tenantId);
  const client = ctx.sqlite
    .prepare(
      "SELECT id, tenant_id, name, company_name, email, status FROM clients WHERE id = ?",
    )
    .get(clientId) as
    | {
        id: string;
        tenant_id: string;
        name: string;
        company_name: string;
        email: string;
        status: "active" | "onboarding" | "archived";
      }
    | undefined;

  if (!client) {
    throw new PortalError(
      404,
      "CLIENT_NOT_FOUND",
      "Cliente no encontrado",
      "El enlace apunta a un cliente inexistente.",
    );
  }
  assertTenantAccess(client.tenant_id, tenantId, "client");

  const checklists = listChecklistsWithItems(
    ctx,
    tenantId,
    todayIso ? { clientId, todayIso } : { clientId },
  );
  const allItems = checklists.flatMap((c) => c.items);
  const approvedItems = allItems.filter((i) => i.status === "approved").length;
  const submittedItems = allItems.filter(
    (i) => i.status === "submitted",
  ).length;
  const pendingItems = allItems.filter((i) => i.status === "pending").length;
  const rejectedItems = allItems.filter((i) => i.status === "rejected").length;
  const totalItems = allItems.length;

  return {
    tenant,
    client: {
      id: client.id,
      name: client.name,
      companyName: client.company_name,
      email: client.email,
      status: client.status,
    },
    progress: {
      totalItems,
      approvedItems,
      submittedItems,
      pendingItems,
      rejectedItems,
      completionRate:
        totalItems > 0 ? Math.round((approvedItems / totalItems) * 100) : 0,
    },
    checklists,
  };
}

export function submitPortalItem(
  ctx: DatabaseContext,
  tenantId: string,
  clientId: string,
  input: z.infer<typeof SubmitPortalItemSchema>,
): ChecklistItemDTO {
  const client = ctx.sqlite
    .prepare("SELECT id, tenant_id, name FROM clients WHERE id = ?")
    .get(clientId) as
    | { id: string; tenant_id: string; name: string }
    | undefined;

  if (!client) {
    throw new PortalError(
      404,
      "CLIENT_NOT_FOUND",
      "Cliente no encontrado",
      "El enlace no corresponde a un cliente válido.",
    );
  }
  assertTenantAccess(client.tenant_id, tenantId, "client");

  const row = ctx.sqlite
    .prepare(
      `SELECT ci.*, ch.client_id AS owner_client_id
       FROM checklist_items ci
       INNER JOIN checklists ch ON ch.id = ci.checklist_id
       WHERE ci.id = ?`,
    )
    .get(input.itemId) as unknown as
    | (RawItemRow & { owner_client_id: string })
    | undefined;

  if (!row) {
    throw new PortalError(
      404,
      "ITEM_NOT_FOUND",
      "Documento no encontrado",
      `No existe el documento '${input.itemId}'.`,
    );
  }
  assertTenantAccess(row.tenant_id, tenantId, "checklist_item");

  if (row.owner_client_id !== clientId) {
    throw new PortalError(
      403,
      "CLIENT_SCOPE_VIOLATION",
      "Acceso fuera del alcance del cliente",
      "Este Magic Link solo permite entregar documentos pertenecientes a tu cuenta.",
    );
  }

  if (row.status !== "pending" && row.status !== "rejected") {
    throw new PortalError(
      409,
      "INVALID_STATE_TRANSITION",
      "Documento no disponible para entrega",
      `Solo se pueden entregar documentos en estado 'pending' o 'rejected'. Estado actual: '${row.status}'.`,
    );
  }

  const submittedAt = new Date().toISOString();
  const note = input.note?.trim() || null;

  ctx.sqlite.exec("BEGIN IMMEDIATE TRANSACTION;");
  try {
    ctx.sqlite
      .prepare(
        `UPDATE checklist_items
         SET status = 'submitted',
             submission_filename = ?,
             submission_note = ?,
             review_note = NULL,
             submitted_at = ?
         WHERE id = ? AND tenant_id = ?`,
      )
      .run(input.filename, note, submittedAt, row.id, tenantId);

    writeAuditLog(ctx.sqlite, {
      tenantId,
      actorName: client.name,
      actorRole: "client",
      action: "item.submitted",
      targetType: "checklist_item",
      targetId: row.id,
      detail: `Entregó ${input.filename} para "${row.title}"${note ? ` (${note})` : ""}`,
      createdAt: submittedAt,
    });
    ctx.sqlite.exec("COMMIT;");
  } catch (err) {
    ctx.sqlite.exec("ROLLBACK;");
    throw err;
  }

  const updated = ctx.sqlite
    .prepare("SELECT * FROM checklist_items WHERE id = ? AND tenant_id = ?")
    .get(row.id, tenantId) as unknown as RawItemRow;
  return mapItem(updated);
}

interface RawAuditRow {
  id: string;
  tenant_id: string;
  actor_name: string;
  actor_role: string;
  action: string;
  target_type: string;
  target_id: string;
  detail: string;
  created_at: string;
}

export function listAuditLogs(
  ctx: DatabaseContext,
  tenantId: string,
  limit = 50,
): AuditLogDTO[] {
  const safeLimit = Math.min(Math.max(limit, 1), 200);
  const rows = ctx.sqlite
    .prepare(
      `SELECT * FROM audit_logs
       WHERE tenant_id = ?
       ORDER BY created_at DESC, rowid DESC
       LIMIT ?`,
    )
    .all(tenantId, safeLimit) as unknown as RawAuditRow[];

  return rows.map((r) => ({
    id: r.id,
    tenantId: r.tenant_id,
    actorName: r.actor_name,
    actorRole: r.actor_role,
    action: r.action,
    targetType: r.target_type,
    targetId: r.target_id,
    detail: r.detail,
    createdAt: r.created_at,
  }));
}

export function getWorkspaceMetrics(
  ctx: DatabaseContext,
  tenantId: string,
): WorkspaceMetricsDTO {
  const clients = listClients(ctx, tenantId);
  const activeClients = clients.filter((c) => c.status !== "archived").length;
  const approvedItems = clients.reduce((acc, c) => acc + c.approvedItems, 0);
  const submittedItems = clients.reduce((acc, c) => acc + c.submittedItems, 0);
  const pendingItems = clients.reduce((acc, c) => acc + c.pendingItems, 0);
  const rejectedItems = clients.reduce((acc, c) => acc + c.rejectedItems, 0);
  const totalItems = clients.reduce((acc, c) => acc + c.totalItems, 0);

  return {
    activeClients,
    pendingItems,
    submittedItems,
    approvedItems,
    rejectedItems,
    totalItems,
    completionRate:
      totalItems > 0 ? Math.round((approvedItems / totalItems) * 100) : 0,
    byClient: clients.map((c) => ({
      clientId: c.id,
      companyName: c.companyName,
      approved: c.approvedItems,
      submitted: c.submittedItems,
      pending: c.pendingItems,
      rejected: c.rejectedItems,
    })),
  };
}

export interface GlobalObservabilityMetrics {
  dbReady: number;
  tenantsTotal: number;
  clientsTotal: number;
  itemsPending: number;
  auditTotal: number;
}

export function getGlobalObservabilityMetrics(
  ctx: DatabaseContext,
): GlobalObservabilityMetrics {
  const tenantsTotal = Number(
    (
      ctx.sqlite.prepare("SELECT COUNT(*) AS c FROM tenants").get() as {
        c: number;
      }
    ).c,
  );
  const clientsTotal = Number(
    (
      ctx.sqlite.prepare("SELECT COUNT(*) AS c FROM clients").get() as {
        c: number;
      }
    ).c,
  );
  const itemsPending = Number(
    (
      ctx.sqlite
        .prepare(
          "SELECT COUNT(*) AS c FROM checklist_items WHERE status IN ('pending', 'rejected')",
        )
        .get() as { c: number }
    ).c,
  );
  const auditTotal = Number(
    (
      ctx.sqlite.prepare("SELECT COUNT(*) AS c FROM audit_logs").get() as {
        c: number;
      }
    ).c,
  );
  return {
    dbReady: 1,
    tenantsTotal,
    clientsTotal,
    itemsPending,
    auditTotal,
  };
}
