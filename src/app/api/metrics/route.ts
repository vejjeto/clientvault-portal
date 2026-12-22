import { getGlobalObservabilityMetrics } from "@/core/portal";
import { getSeededDbContext } from "@/db/ensure-ready";
import { getRequestId } from "@/lib/logger";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const requestId = getRequestId(request);
  try {
    const ctx = await getSeededDbContext();
    const m = getGlobalObservabilityMetrics(ctx);
    const lines = [
      "# HELP clientvault_db_ready SQLite database readiness (1=ready, 0=down)",
      "# TYPE clientvault_db_ready gauge",
      `clientvault_db_ready ${m.dbReady}`,
      "# HELP clientvault_tenants_total Total active white-label tenants",
      "# TYPE clientvault_tenants_total gauge",
      `clientvault_tenants_total ${m.tenantsTotal}`,
      "# HELP clientvault_clients_total Total clients across tenants",
      "# TYPE clientvault_clients_total gauge",
      `clientvault_clients_total ${m.clientsTotal}`,
      "# HELP clientvault_items_pending Total checklist items awaiting client delivery",
      "# TYPE clientvault_items_pending gauge",
      `clientvault_items_pending ${m.itemsPending}`,
      "# HELP clientvault_audit_total Total immutable audit log entries",
      "# TYPE clientvault_audit_total counter",
      `clientvault_audit_total ${m.auditTotal}`,
      "",
    ].join("\n");

    return new NextResponse(lines, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; version=0.0.4; charset=utf-8",
        "x-request-id": requestId,
      },
    });
  } catch {
    const lines = [
      "# HELP clientvault_db_ready SQLite database readiness (1=ready, 0=down)",
      "# TYPE clientvault_db_ready gauge",
      "clientvault_db_ready 0",
      "",
    ].join("\n");
    return new NextResponse(lines, {
      status: 503,
      headers: {
        "Content-Type": "text/plain; version=0.0.4; charset=utf-8",
        "x-request-id": requestId,
      },
    });
  }
}
