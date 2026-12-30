import { sql } from "drizzle-orm";
import { REBUILD_ITEM_PILLARS_SQL } from "../../src/db/srsSchemaBootstrap";
import type { createTestDrizzleDb } from "./createTestDrizzleDb";

type TestDb = Awaited<ReturnType<typeof createTestDrizzleDb>>["db"];

/** Gives fixtures that insert review logs directly the pillar rows the app would have written. */
export function writePillarsFromLogs(db: TestDb): void {
  for (const statement of REBUILD_ITEM_PILLARS_SQL) db.run(sql.raw(statement));
}
