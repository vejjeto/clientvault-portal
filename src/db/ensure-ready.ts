import { type DatabaseContext, getDbContext } from "./index";
import { seedDatabase } from "./seed";

const globalForSeed = globalThis as unknown as {
  __clientVaultSeedPromise?: Promise<void>;
};

export async function getSeededDbContext(): Promise<DatabaseContext> {
  const ctx = getDbContext();
  if (!globalForSeed.__clientVaultSeedPromise) {
    globalForSeed.__clientVaultSeedPromise = seedDatabase(ctx).then(
      () => undefined,
    );
  }
  await globalForSeed.__clientVaultSeedPromise;
  return ctx;
}
