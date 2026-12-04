import "server-only"
import mysql, { type Pool, type PoolConnection } from "mysql2/promise"

declare global {
  var __lbbmsMysqlPool: Pool | undefined
}

function createPool(): Pool {
  return mysql.createPool({
    host: process.env.DB_HOST ?? "127.0.0.1",
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USER ?? "root",
    password: process.env.DB_PASSWORD ?? "",
    database: process.env.DB_NAME ?? "lbbms",
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    // Keep MySQL DATE values as clean 'YYYY-MM-DD' strings (no UTC timezone shift)
    dateStrings: ["DATE", "DATETIME"],
    decimalNumbers: true,
  })
}

export const db: Pool = globalThis.__lbbmsMysqlPool ?? createPool()

if (process.env.NODE_ENV !== "production") {
  globalThis.__lbbmsMysqlPool = db
}

/**
 * Executes a multi-step SQL operation inside an ACID transaction.
 * Automatically commits on success and rolls back on any error.
 */
export async function withTransaction<T>(
  work: (connection: PoolConnection) => Promise<T>
): Promise<T> {
  const connection = await db.getConnection()
  try {
    await connection.beginTransaction()
    const result = await work(connection)
    await connection.commit()
    return result
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    connection.release()
  }
}
