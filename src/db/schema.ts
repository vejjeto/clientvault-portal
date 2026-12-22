import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const tenants = sqliteTable("tenants", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  brandColor: text("brand_color").notNull(),
  logoInitials: text("logo_initials").notNull(),
  supportEmail: text("support_email").notNull(),
  createdAt: text("created_at").notNull(),
});

export const clients = sqliteTable("clients", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  companyName: text("company_name").notNull(),
  email: text("email").notNull(),
  portalSlug: text("portal_slug").notNull().unique(),
  status: text("status", {
    enum: ["active", "onboarding", "archived"],
  })
    .notNull()
    .default("active"),
  createdAt: text("created_at").notNull(),
});

export const checklists = sqliteTable("checklists", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  clientId: text("client_id")
    .notNull()
    .references(() => clients.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  periodLabel: text("period_label").notNull(),
  dueDate: text("due_date").notNull(),
  createdAt: text("created_at").notNull(),
});

export const checklistItems = sqliteTable("checklist_items", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  checklistId: text("checklist_id")
    .notNull()
    .references(() => checklists.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description").notNull(),
  required: integer("required").notNull().default(1),
  status: text("status", {
    enum: ["pending", "submitted", "approved", "rejected"],
  })
    .notNull()
    .default("pending"),
  submissionFilename: text("submission_filename"),
  submissionNote: text("submission_note"),
  reviewNote: text("review_note"),
  submittedAt: text("submitted_at"),
  reviewedAt: text("reviewed_at"),
});

export const auditLogs = sqliteTable("audit_logs", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  actorName: text("actor_name").notNull(),
  actorRole: text("actor_role").notNull(),
  action: text("action").notNull(),
  targetType: text("target_type").notNull(),
  targetId: text("target_id").notNull(),
  detail: text("detail").notNull(),
  createdAt: text("created_at").notNull(),
});

export type TenantRow = typeof tenants.$inferSelect;
export type ClientRow = typeof clients.$inferSelect;
export type ChecklistRow = typeof checklists.$inferSelect;
export type ChecklistItemRow = typeof checklistItems.$inferSelect;
export type AuditLogRow = typeof auditLogs.$inferSelect;
