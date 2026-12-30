import {
  rebuildItemPillars,
  reconcileSrsRegistry,
} from "../../src/core/db/repositories/srsMaintenanceQueries";
import type { createTestDrizzleDb } from "./createTestDrizzleDb";

type TestDb = Awaited<ReturnType<typeof createTestDrizzleDb>>["db"];

/** Gives fixtures that insert review logs directly the pillar rows the app would have written. */
export function writePillarsFromLogs(db: TestDb): void {
  rebuildItemPillars(db);
}

/** Archives fixture cards without content, as every start, content sync, and restore does. */
export function reconcileRegistry(db: TestDb): void {
  reconcileSrsRegistry(db);
}
