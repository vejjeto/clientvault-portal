import { getDbContext } from "./index";

function main(): void {
  const ctx = getDbContext();
  const row = ctx.sqlite
    .prepare("SELECT COUNT(*) AS count FROM sqlite_master WHERE type = 'table'")
    .get() as { count: number };
  console.log(
    `[clientvault] Migrations ready (${Number(row.count)} tables available).`,
  );
}

main();
