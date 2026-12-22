import { GET as getDocs } from "@/app/api/docs/route";
import { GET as getHealth } from "@/app/api/health/route";
import { GET as getMetrics } from "@/app/api/metrics/route";
import { GET as getOpenApi } from "@/app/api/openapi.json/route";
import { GET as getReady } from "@/app/api/ready/route";
import { resolveDbPath } from "@/db";
import { problemResponse } from "@/lib/problem-details";
import { describe, expect, it } from "vitest";

describe("Observability, OpenAPI & SQLite Fail-Fast", () => {
  it("serves GET /api/health with 200 and x-request-id", async () => {
    const req = new Request("http://localhost:3014/api/health", {
      headers: { "x-request-id": "req-health-123" },
    });
    const res = await getHealth(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("x-request-id")).toBe("req-health-123");
    const body = (await res.json()) as { status: string; service: string };
    expect(body.status).toBe("ok");
    expect(body.service).toBe("clientvault-portal");
  });

  it("serves GET /api/ready with SQLite WAL readiness", async () => {
    const res = await getReady(new Request("http://localhost:3014/api/ready"));
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string; database: string };
    expect(body.status).toBe("ready");
    expect(body.database).toBe("sqlite-wal");
  });

  it("exposes all 5 Prometheus metrics on GET /api/metrics", async () => {
    const res = await getMetrics(
      new Request("http://localhost:3014/api/metrics"),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/plain");
    const text = await res.text();

    expect(text).toContain("clientvault_db_ready 1");
    expect(text).toMatch(/clientvault_tenants_total [1-9]\d*/);
    expect(text).toMatch(/clientvault_clients_total [1-9]\d*/);
    expect(text).toMatch(/clientvault_items_pending \d+/);
    expect(text).toMatch(/clientvault_audit_total [1-9]\d*/);
  });

  it("serves OpenAPI 3.1 JSON and interactive HTML docs", async () => {
    const jsonRes = await getOpenApi(
      new Request("http://localhost:3014/api/openapi.json"),
    );
    expect(jsonRes.status).toBe(200);
    const spec = (await jsonRes.json()) as {
      openapi: string;
      paths: Record<string, unknown>;
    };
    expect(spec.openapi).toBe("3.1.0");
    expect(spec.paths["/api/portal/{token}/submit"]).toBeDefined();
    expect(spec.paths["/api/items/{id}/review"]).toBeDefined();

    const docsRes = await getDocs(
      new Request("http://localhost:3014/api/docs"),
    );
    expect(docsRes.status).toBe(200);
    expect(docsRes.headers.get("content-type")).toContain("text/html");
  });

  it("fails fast against postgres:// DATABASE_URL and formats RFC 7807 errors", async () => {
    expect(() => resolveDbPath("postgres://user:pass@localhost/db")).toThrow(
      /Unsupported DATABASE_URL protocol/i,
    );
    expect(() => resolveDbPath("postgresql://localhost/db")).toThrow(
      /Unsupported DATABASE_URL protocol/i,
    );

    const res = problemResponse({
      status: 403,
      title: "Forbidden",
      detail: "Denied",
      code: "TEST_FORBIDDEN",
      requestId: "req-err-1",
    });
    expect(res.status).toBe(403);
    expect(res.headers.get("content-type")).toContain(
      "application/problem+json",
    );
    expect(res.headers.get("x-request-id")).toBe("req-err-1");
  });
});
