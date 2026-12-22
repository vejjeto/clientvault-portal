import { GET as getPortal } from "@/app/api/portal/[token]/route";
import { PATCH as patchTenant } from "@/app/api/tenants/route";
import {
  SESSION_COOKIE_NAME,
  authorizeRequest,
  buildSessionCookieHeader,
  createMagicLinkToken,
  createSignedSessionToken,
  getSigningSecret,
  verifyMagicLinkToken,
  verifySignedSessionToken,
} from "@/core/auth";
import { afterEach, describe, expect, it } from "vitest";

const originalNodeEnv = process.env.NODE_ENV;
const originalAuthRequire = process.env.AUTH_REQUIRE_SESSION;
const originalSecret = process.env.SESSION_SECRET;

afterEach(() => {
  (process.env as Record<string, string | undefined>).NODE_ENV =
    originalNodeEnv;
  if (originalAuthRequire === undefined) {
    Reflect.deleteProperty(process.env, "AUTH_REQUIRE_SESSION");
  } else {
    process.env.AUTH_REQUIRE_SESSION = originalAuthRequire;
  }
  if (originalSecret === undefined) {
    Reflect.deleteProperty(process.env, "SESSION_SECRET");
  } else {
    process.env.SESSION_SECRET = originalSecret;
  }
});

describe("HMAC-SHA256 Sessions, Magic Links & RBAC", () => {
  it("signs and verifies session tokens carrying tenantId and role", () => {
    const now = 1_766_000_000_000;
    const { token, session } = createSignedSessionToken(
      { tenantId: "tenant-ncs", role: "staff", name: "Ana Staff" },
      now,
      3600,
    );

    const verified = verifySignedSessionToken(token, now + 1000);
    expect(verified).toEqual(session);
    expect(verified?.tenantId).toBe("tenant-ncs");
    expect(verified?.role).toBe("staff");
  });

  it("rejects tampered and expired session tokens", () => {
    const now = 1_766_000_000_000;
    const { token } = createSignedSessionToken(
      { tenantId: "tenant-efs", role: "admin" },
      now,
      60,
    );

    const tampered = `${token.slice(0, -2)}xx`;
    expect(verifySignedSessionToken(tampered, now + 1000)).toBeNull();
    expect(verifySignedSessionToken(token, now + 61_000)).toBeNull();
  });

  it("signs and verifies passwordless magic-link tokens and rejects cross-purpose replay", () => {
    const now = 1_766_000_000_000;
    const { token: magicToken } = createMagicLinkToken(
      "tenant-efs",
      "client-efs-1",
      now,
      3600,
    );
    const { token: sessionToken } = createSignedSessionToken(
      { tenantId: "tenant-efs", role: "admin" },
      now,
      3600,
    );

    const verifiedMagic = verifyMagicLinkToken(magicToken, now + 1000);
    expect(verifiedMagic).toMatchObject({
      typ: "magic",
      tenantId: "tenant-efs",
      clientId: "client-efs-1",
    });

    // Tampered magic link fails verification
    expect(
      verifyMagicLinkToken(`${magicToken.slice(0, -3)}ZZZ`, now + 1000),
    ).toBeNull();
    // Cross-purpose replay is rejected in both directions
    expect(verifyMagicLinkToken(sessionToken, now + 1000)).toBeNull();
    expect(verifySignedSessionToken(magicToken, now + 1000)).toBeNull();
  });

  it("returns 401 RFC 7807 on GET /api/portal/[token] for tampered magic link", async () => {
    const { token } = createMagicLinkToken("tenant-efs", "client-efs-1");
    const tampered = `${token.slice(0, -4)}abcd`;
    const req = new Request(`http://localhost:3014/api/portal/${tampered}`);
    const res = await getPortal(req, {
      params: Promise.resolve({ token: tampered }),
    });

    expect(res.status).toBe(401);
    expect(res.headers.get("content-type")).toContain(
      "application/problem+json",
    );
    const body = (await res.json()) as { code: string; status: number };
    expect(body.code).toBe("INVALID_MAGIC_LINK");
    expect(body.status).toBe(401);
  });

  it("fails fast when SESSION_SECRET is missing in strict production mode", () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    process.env.AUTH_REQUIRE_SESSION = "true";
    Reflect.deleteProperty(process.env, "SESSION_SECRET");

    expect(() => getSigningSecret()).toThrow(/SESSION_SECRET/i);
  });

  it("enforces RBAC 403 for viewer and staff on admin-only branding update", async () => {
    const { token: viewerToken } = createSignedSessionToken({
      tenantId: "tenant-efs",
      role: "viewer",
    });
    const viewerCookie = `${SESSION_COOKIE_NAME}=${encodeURIComponent(viewerToken)}`;

    const viewerAuth = authorizeRequest(
      new Request("http://localhost:3014/api/items/item-efs-2/review", {
        headers: { cookie: viewerCookie },
      }),
      ["admin", "staff"],
    );
    expect(viewerAuth.ok).toBe(false);
    if (!viewerAuth.ok) {
      expect(viewerAuth.status).toBe(403);
      expect(viewerAuth.code).toBe("FORBIDDEN_ROLE");
    }

    const res = await patchTenant(
      new Request("http://localhost:3014/api/tenants", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          cookie: viewerCookie,
        },
        body: JSON.stringify({ brandColor: "#111111" }),
      }),
    );
    expect(res.status).toBe(403);
    const problem = (await res.json()) as { code: string };
    expect(problem.code).toBe("FORBIDDEN_ROLE");

    const setCookieHeader = buildSessionCookieHeader(viewerToken);
    expect(setCookieHeader).toContain("HttpOnly");
    expect(setCookieHeader).toContain("SameSite=Lax");
  });
});
