import { getSeededDbContext } from "@/db/ensure-ready";
import { getRequestLogger } from "@/lib/logger";
import { jsonResponse, problemResponse } from "@/lib/problem-details";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { requestId, log } = getRequestLogger(request);
  try {
    const ctx = await getSeededDbContext();
    const row = ctx.sqlite.prepare("SELECT 1 AS ok").get() as { ok: number };
    if (Number(row.ok) !== 1) {
      throw new Error("SQLite ping returned unexpected value");
    }
    return jsonResponse(
      {
        status: "ready",
        service: "clientvault-portal",
        database: "sqlite-wal",
        timestamp: new Date().toISOString(),
      },
      { requestId },
    );
  } catch (err) {
    log.error({ err }, "Readiness check failed");
    return problemResponse({
      status: 503,
      title: "Service Unavailable",
      detail: "La base de datos SQLite no está disponible.",
      code: "DB_NOT_READY",
      instance: "/api/ready",
      requestId,
    });
  }
}
