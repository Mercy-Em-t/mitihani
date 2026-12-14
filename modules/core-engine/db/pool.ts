import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { Pool, type PoolClient } from 'pg';
import { PLATFORM_SCHEMA_STATEMENTS } from './schema.ts';

export interface PoolStats {
  engine: 'postgres' | 'sqlite';
  totalConnections: number;
  activeConnections: number;
  idleConnections: number;
  maxConnections: number;
  healthy: boolean;
}

export interface QueryResult<T = Record<string, unknown>> {
  rows: T[];
  rowCount: number;
}

export interface IDbClient {
  query<T = Record<string, unknown>>(
    sql: string,
    params?: unknown[]
  ): Promise<QueryResult<T>>;
  release(): void;
}

export interface IDatabasePool {
  readonly engine: 'postgres' | 'sqlite';
  initialize(): Promise<void>;
  query<T = Record<string, unknown>>(
    sql: string,
    params?: unknown[]
  ): Promise<QueryResult<T>>;
  withTransaction<T>(fn: (client: IDbClient) => Promise<T>): Promise<T>;
  healthCheck(): Promise<boolean>;
  getPoolStats(): PoolStats;
  close(): Promise<void>;
}

/** Translates PostgreSQL `$1, $2` positional parameters to SQLite `?` bindings. */
export function translatePostgresToSqliteParams(
  sql: string,
  params: unknown[] = []
): { sql: string; params: unknown[] } {
  const ordered: unknown[] = [];
  const translatedSql = sql.replace(/\$(\d+)/g, (_m, numStr) => {
    const index = Number(numStr) - 1;
    ordered.push(index >= 0 && index < params.length ? params[index] : null);
    return '?';
  });
  return { sql: translatedSql, params: ordered };
}

function normalizeParam(val: unknown): SQLInputValue {
  if (val === undefined || val === null) return null;
  if (typeof val === 'boolean') return val ? 1 : 0;
  if (
    typeof val === 'string' ||
    typeof val === 'number' ||
    typeof val === 'bigint' ||
    val instanceof Uint8Array
  ) {
    return val;
  }
  return JSON.stringify(val);
}

function executeOnSqlite<T>(
  conn: DatabaseSync,
  sql: string,
  params: unknown[] = []
): QueryResult<T> {
  const { sql: translatedSql, params: ordered } =
    translatePostgresToSqliteParams(sql, params);
  const bound = ordered.map(normalizeParam);
  const stmt = conn.prepare(translatedSql);

  const trimmed = translatedSql.trimStart().toUpperCase();
  const returnsRows =
    trimmed.startsWith('SELECT') ||
    trimmed.startsWith('PRAGMA') ||
    trimmed.startsWith('WITH') ||
    /\bRETURNING\b/i.test(translatedSql);

  if (returnsRows) {
    const rows = stmt.all(...bound) as T[];
    return { rows, rowCount: rows.length };
  }

  const info = stmt.run(...bound);
  return { rows: [], rowCount: Number(info.changes ?? 0) };
}

export class SqliteConnectionPool implements IDatabasePool {
  public readonly engine = 'sqlite' as const;
  private readonly dbPath: string;
  private readonly maxConnections: number;
  private readonly idleQueue: DatabaseSync[] = [];
  private readonly allConnections: DatabaseSync[] = [];
  private readonly waitQueue: Array<(conn: DatabaseSync) => void> = [];
  private writeChain: Promise<unknown> = Promise.resolve();
  private initialized = false;
  private closed = false;

  constructor(dbPath: string, maxConnections = 8) {
    this.dbPath = dbPath;
    this.maxConnections =
      dbPath === ':memory:' ? 1 : Math.max(2, maxConnections);
  }

  private openConnection(): DatabaseSync {
    if (this.dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(this.dbPath), { recursive: true });
    }
    const conn = new DatabaseSync(this.dbPath);
    conn.exec('PRAGMA journal_mode = WAL;');
    conn.exec('PRAGMA synchronous = NORMAL;');
    conn.exec('PRAGMA busy_timeout = 5000;');
    conn.exec('PRAGMA foreign_keys = ON;');
    return conn;
  }

  public async initialize(): Promise<void> {
    if (this.initialized) return;
    const conn = this.openConnection();
    this.allConnections.push(conn);
    for (const ddl of PLATFORM_SCHEMA_STATEMENTS) {
      conn.exec(ddl);
    }
    this.idleQueue.push(conn);
    this.initialized = true;
  }

  private async acquire(): Promise<DatabaseSync> {
    if (this.closed) throw new Error('Database pool is closed');
    if (this.idleQueue.length > 0) {
      return this.idleQueue.pop()!;
    }
    if (this.allConnections.length < this.maxConnections) {
      const conn = this.openConnection();
      this.allConnections.push(conn);
      return conn;
    }
    return new Promise((resolve) => {
      this.waitQueue.push(resolve);
    });
  }

  private release(conn: DatabaseSync): void {
    const waiter = this.waitQueue.shift();
    if (waiter) {
      waiter(conn);
      return;
    }
    this.idleQueue.push(conn);
  }

  private enqueueWrite<T>(task: () => Promise<T>): Promise<T> {
    const run = this.writeChain.then(task, task);
    this.writeChain = run.catch(() => undefined);
    return run;
  }

  public async query<T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = []
  ): Promise<QueryResult<T>> {
    const upper = sql.trimStart().toUpperCase();
    const isRead =
      upper.startsWith('SELECT') ||
      upper.startsWith('PRAGMA') ||
      upper.startsWith('WITH');

    const run = async () => {
      const conn = await this.acquire();
      try {
        return executeOnSqlite<T>(conn, sql, params);
      } finally {
        this.release(conn);
      }
    };

    return isRead ? run() : this.enqueueWrite(run);
  }

  public async withTransaction<T>(
    fn: (client: IDbClient) => Promise<T>
  ): Promise<T> {
    return this.enqueueWrite(async () => {
      const conn = await this.acquire();
      let released = false;
      const client: IDbClient = {
        query: async <R = Record<string, unknown>>(
          sql: string,
          params: unknown[] = []
        ) => executeOnSqlite<R>(conn, sql, params),
        release: () => {
          if (!released) {
            released = true;
            this.release(conn);
          }
        },
      };
      try {
        conn.exec('BEGIN IMMEDIATE;');
        const result = await fn(client);
        conn.exec('COMMIT;');
        return result;
      } catch (err) {
        try {
          conn.exec('ROLLBACK;');
        } catch {
          // ignore rollback error
        }
        throw err;
      } finally {
        client.release();
      }
    });
  }

  public async healthCheck(): Promise<boolean> {
    try {
      const res = await this.query<{ ok: number }>('SELECT 1 AS ok');
      return res.rows[0]?.ok === 1;
    } catch {
      return false;
    }
  }

  public getPoolStats(): PoolStats {
    const total = this.allConnections.length;
    const idle = this.idleQueue.length;
    return {
      engine: 'sqlite',
      totalConnections: total,
      activeConnections: Math.max(0, total - idle),
      idleConnections: idle,
      maxConnections: this.maxConnections,
      healthy: this.initialized && !this.closed,
    };
  }

  public async close(): Promise<void> {
    this.closed = true;
    for (const conn of this.allConnections) {
      try {
        conn.close();
      } catch {
        // ignore close error
      }
    }
    this.allConnections.length = 0;
    this.idleQueue.length = 0;
  }
}

export class PostgresConnectionPool implements IDatabasePool {
  public readonly engine = 'postgres' as const;
  private readonly pool: Pool;
  private readonly maxConnections: number;
  private initialized = false;

  constructor(databaseUrl: string, maxConnections = 20) {
    this.maxConnections = maxConnections;
    this.pool = new Pool({
      connectionString: databaseUrl,
      max: maxConnections,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });
  }

  public async initialize(): Promise<void> {
    if (this.initialized) return;
    const client = await this.pool.connect();
    try {
      for (const ddl of PLATFORM_SCHEMA_STATEMENTS) {
        await client.query(ddl);
      }
      this.initialized = true;
    } finally {
      client.release();
    }
  }

  public async query<T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = []
  ): Promise<QueryResult<T>> {
    const res = await this.pool.query(sql, params);
    return { rows: res.rows as T[], rowCount: res.rowCount ?? res.rows.length };
  }

  public async withTransaction<T>(
    fn: (client: IDbClient) => Promise<T>
  ): Promise<T> {
    const pgClient: PoolClient = await this.pool.connect();
    const client: IDbClient = {
      query: async <R = Record<string, unknown>>(
        sql: string,
        params: unknown[] = []
      ) => {
        const res = await pgClient.query(sql, params);
        return { rows: res.rows as R[], rowCount: res.rowCount ?? res.rows.length };
      },
      release: () => pgClient.release(),
    };
    try {
      await pgClient.query('BEGIN');
      const result = await fn(client);
      await pgClient.query('COMMIT');
      return result;
    } catch (err) {
      await pgClient.query('ROLLBACK').catch(() => undefined);
      throw err;
    } finally {
      pgClient.release();
    }
  }

  public async healthCheck(): Promise<boolean> {
    try {
      const res = await this.pool.query('SELECT 1 AS ok');
      return res.rows[0]?.ok === 1;
    } catch {
      return false;
    }
  }

  public getPoolStats(): PoolStats {
    return {
      engine: 'postgres',
      totalConnections: this.pool.totalCount,
      activeConnections: Math.max(0, this.pool.totalCount - this.pool.idleCount),
      idleConnections: this.pool.idleCount,
      maxConnections: this.maxConnections,
      healthy: this.initialized,
    };
  }

  public async close(): Promise<void> {
    await this.pool.end();
  }
}

export function createDatabasePool(options: {
  databaseUrl?: string;
  sqlitePath?: string;
  maxConnections?: number;
} = {}): IDatabasePool {
  const url = options.databaseUrl || process.env.DATABASE_URL?.trim();
  if (url) {
    return new PostgresConnectionPool(url, options.maxConnections ?? 20);
  }
  const dbPath =
    options.sqlitePath ||
    path.resolve(process.cwd(), 'data', 'mtihani-platform.db');
  return new SqliteConnectionPool(dbPath, options.maxConnections ?? 8);
}
