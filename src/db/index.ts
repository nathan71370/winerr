import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

function open() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  return drizzle(postgres(connectionString), { schema });
}

type Db = ReturnType<typeof open>;
let instance: Db | undefined;

/**
 * The database, opened on first use, never at import: `next build` loads every
 * route module, and the Docker builder stage has no runtime environment (no
 * `.env` is copied into the image). A missing DATABASE_URL stops the server at
 * boot instead (see `src/instrumentation.ts`).
 */
export const db: Db = new Proxy({} as Db, {
  get(_target, prop) {
    const real = (instance ??= open());
    const value = Reflect.get(real, prop, real);
    return typeof value === "function" ? value.bind(real) : value;
  },
});
