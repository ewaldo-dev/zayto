import { sql } from "drizzle-orm";
import {
  REBUILD_ITEM_PILLARS_SQL,
  RECONCILE_SRS_REGISTRY_SQL,
} from "../../src/db/srsSchemaBootstrap";
import type { createTestDrizzleDb } from "./createTestDrizzleDb";

type TestDb = Awaited<ReturnType<typeof createTestDrizzleDb>>["db"];

/** Gives fixtures that insert review logs directly the pillar rows the app would have written. */
export function writePillarsFromLogs(db: TestDb): void {
  for (const statement of REBUILD_ITEM_PILLARS_SQL) db.run(sql.raw(statement));
}

/** Archives fixture cards without content, as every start, content sync, and restore does. */
export function reconcileRegistry(db: TestDb): void {
  for (const statement of RECONCILE_SRS_REGISTRY_SQL) db.run(sql.raw(statement));
}
