import { z } from "zod";

const EnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  DATABASE_URL: z.string().min(1).default("file:./data/clientvault.db"),
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3014"),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),
  SESSION_SECRET: z.string().min(16).optional(),
  AUTH_REQUIRE_SESSION: z.enum(["true", "false"]).default("false"),
});

export type AppEnv = z.infer<typeof EnvSchema>;

export function loadEnv(
  raw: Record<string, string | undefined> = process.env,
): AppEnv {
  if (raw.SKIP_ENV_VALIDATION === "true") {
    return {
      NODE_ENV: "production",
      DATABASE_URL: raw.DATABASE_URL || "file:./data/clientvault.db",
      NEXT_PUBLIC_APP_URL: raw.NEXT_PUBLIC_APP_URL || "http://localhost:3014",
      LOG_LEVEL: "info",
      AUTH_REQUIRE_SESSION: "false",
    };
  }
  return EnvSchema.parse(raw);
}
