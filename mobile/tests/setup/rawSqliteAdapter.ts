import type { Database as SqlJsDatabase } from "sql.js";
import type { RawSqliteDb } from "../../src/db/clientSchemaBootstrap";
import type { SqliteParam } from "../../src/db/seedReconciliation";

/** Same synchronous surface as `expo-sqlite`, backed by an in-memory sql.js database. */
export function createRawSqliteAdapter(sqlDb: SqlJsDatabase): RawSqliteDb {
  const getAllSync = <T = Record<string, unknown>>(
    source: string,
    params: SqliteParam[] = []
  ): T[] => {
    const stmt = sqlDb.prepare(source);
    if (params.length > 0) stmt.bind(params);
    const rows: T[] = [];
    while (stmt.step()) rows.push(stmt.getAsObject() as T);
    stmt.free();
    return rows;
  };
  return {
    getAllSync,
    getFirstSync: <T = Record<string, unknown>>(source: string, params: SqliteParam[] = []) =>
      getAllSync<T>(source, params)[0] ?? null,
    runSync: (source: string, params: SqliteParam[] = []) => sqlDb.run(source, params),
    execSync: (source: string) => void sqlDb.exec(source),
    withTransactionSync(task: () => void) {
      sqlDb.exec("BEGIN TRANSACTION;");
      try {
        task();
        sqlDb.exec("COMMIT;");
      } catch (err) {
        sqlDb.exec("ROLLBACK;");
        throw err;
      }
    },
  };
}
