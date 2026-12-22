import { getRequestId } from "@/lib/logger";
import { jsonResponse } from "@/lib/problem-details";

export const dynamic = "force-dynamic";

const OPENAPI_SPEC = {
  openapi: "3.1.0",
  info: {
    title: "ClientVault Portal API",
    version: "2.0.0",
    description:
      "Multi-tenant white-label client portal with passwordless HMAC magic links, monthly document checklists, RBAC, and immutable audit logs.",
  },
  servers: [{ url: "/" }],
  paths: {
    "/api/health": {
      get: {
        summary: "Liveness probe",
        responses: { "200": { description: "OK" } },
      },
    },
    "/api/ready": {
      get: {
        summary: "Readiness probe (SQLite WAL)",
        responses: {
          "200": { description: "Ready" },
          "503": { description: "Unavailable" },
        },
      },
    },
    "/api/metrics": {
      get: {
        summary: "Prometheus metrics exposition",
        responses: { "200": { description: "text/plain metrics" } },
      },
    },
    "/api/auth/session": {
      get: {
        summary: "Read active tenant & RBAC session",
        responses: { "200": { description: "Active session" } },
      },
      post: {
        summary:
          "Switch active tenant and RBAC role (sets HTTP-only HMAC cookie)",
        responses: { "200": { description: "Session updated" } },
      },
      delete: {
        summary: "Clear session cookie",
        responses: { "200": { description: "Session cleared" } },
      },
    },
    "/api/tenants": {
      get: {
        summary: "List tenants and active tenant branding",
        responses: { "200": { description: "Tenants list" } },
      },
      patch: {
        summary: "Update active tenant white-label branding (Admin RBAC only)",
        responses: {
          "200": { description: "Branding updated" },
          "403": { description: "Forbidden" },
        },
      },
    },
    "/api/clients": {
      get: {
        summary: "List tenant-scoped clients with checklist progress",
        responses: { "200": { description: "Clients list" } },
      },
      post: {
        summary: "Create client inside active tenant (Admin/Staff)",
        responses: { "201": { description: "Client created" } },
      },
    },
    "/api/clients/{id}/magic-link": {
      post: {
        summary:
          "Generate HMAC-SHA256 passwordless magic link for a client (tenant-scoped)",
        responses: {
          "201": { description: "Magic link issued" },
          "403": { description: "Cross-tenant or RBAC denied" },
        },
      },
    },
    "/api/checklists": {
      get: {
        summary:
          "List tenant-scoped checklists, document items, and workspace metrics",
        responses: { "200": { description: "Checklists & KPIs" } },
      },
      post: {
        summary: "Create checklist with required items (Admin/Staff)",
        responses: { "201": { description: "Checklist created" } },
      },
    },
    "/api/items/{id}/review": {
      post: {
        summary:
          "Approve or reject a submitted document item (Admin/Staff, tenant-scoped)",
        responses: {
          "200": { description: "Item reviewed" },
          "403": { description: "Cross-tenant or RBAC denied" },
          "409": { description: "Invalid transition" },
        },
      },
    },
    "/api/portal/{token}": {
      get: {
        summary: "Passwordless client portal view verified by HMAC magic link",
        responses: {
          "200": { description: "Branded client checklist view" },
          "401": { description: "Invalid/expired magic link" },
        },
      },
    },
    "/api/portal/{token}/submit": {
      post: {
        summary: "Client submits document filename and note via magic link",
        responses: {
          "200": { description: "Item submitted" },
          "401": { description: "Invalid magic link" },
          "403": { description: "Item outside client scope" },
        },
      },
    },
    "/api/audit": {
      get: {
        summary: "List tenant-scoped immutable audit log",
        responses: { "200": { description: "Audit log entries" } },
      },
    },
  },
};

export async function GET(request: Request) {
  const requestId = getRequestId(request);
  return jsonResponse(OPENAPI_SPEC, { requestId });
}
