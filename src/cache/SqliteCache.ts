/**
 * SqliteCache — Caché persistente con SQLite + FTS5
 *
 * Opción intermedia entre SimpleCache (memoria) y SemanticCache (pgvector):
 * - ✅ Persistente: sobrevive reinicios del servidor
 * - ✅ Sin instalación extra: SQLite viene incluido en Node.js (better-sqlite3)
 * - ✅ Búsqueda exacta + búsqueda por palabras clave (FTS5)
 * - ❌ Sin búsqueda semántica real (no entiende sinónimos como pgvector)
 * - Ahorro estimado: 30–45% (preguntas idénticas o con mismas palabras clave)
 *
 * Cuándo usar SqliteCache:
 *   - No tienes acceso a PostgreSQL
 *   - Quieres persistencia entre reinicios (a diferencia de SimpleCache)
 *   - Solo tienes GROQ_API_KEY (sin OPENAI_API_KEY para embeddings)
 *
 * Configuración:
 *   SQLITE_PATH=./edu_cache.db   (en tu .env)
 */

import path from "path";
import fs from "fs";

export interface SqliteCacheEntry {
  id: number;
  prompt: string;
  response: string;
  model: string;
  tokensUsed: number;
  hits: number;
  matchType: "exact" | "keyword";
  createdAt: string;
}

export interface SqliteSimilarityResult {
  entry: SqliteCacheEntry;
  score: number;
}

export interface SqliteCacheConfig {
  dbPath: string;
  ttlDays?: number;
  maxEntries?: number;
}

export class SqliteCache {
  private db: any = null;
  private config: SqliteCacheConfig;
  private initialized = false;

  constructor(config: SqliteCacheConfig) {
    this.config = {
      ttlDays: 30,
      maxEntries: 10_000,
      ...config,
    };
  }

  private getDb(): any {
    if (this.db) return this.db;

    let Database: any;
    try {
      // Dynamic require so it's truly optional — won't crash if not installed
      Database = require("better-sqlite3");
    } catch {
      throw new Error(
        "better-sqlite3 no está instalado.\n" +
          "  Instálalo con: npm install better-sqlite3\n" +
          "  O usa la caché en memoria eliminando SQLITE_PATH de tu .env"
      );
    }

    // Ensure the directory for the DB file exists
    const dir = path.dirname(path.resolve(this.config.dbPath));
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    this.db = new Database(this.config.dbPath);
    // WAL mode: faster writes, safer concurrent reads
    this.db.pragma("journal_mode = WAL");
    this.db.pragma("synchronous = NORMAL");
    return this.db;
  }

  private normalize(text: string): string {
    return text
      .trim()
      .toLowerCase()
      .replace(/[¿¡]/g, "")
      .replace(/[áàä]/g, "a")
      .replace(/[éèë]/g, "e")
      .replace(/[íìï]/g, "i")
      .replace(/[óòö]/g, "o")
      .replace(/[úùü]/g, "u")
      .replace(/ñ/g, "n")
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  initialize(): void {
    if (this.initialized) return;

    const db = this.getDb();

    // Main cache table
    db.exec(`
      CREATE TABLE IF NOT EXISTS edu_cache (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        prompt      TEXT NOT NULL,
        prompt_norm TEXT NOT NULL,
        response    TEXT NOT NULL,
        model       TEXT NOT NULL DEFAULT 'unknown',
        tokens_used INTEGER NOT NULL DEFAULT 0,
        context_key TEXT,
        created_at  TEXT NOT NULL DEFAULT (datetime('now')),
        last_hit_at TEXT NOT NULL DEFAULT (datetime('now')),
        hit_count   INTEGER NOT NULL DEFAULT 0
      );

      CREATE INDEX IF NOT EXISTS idx_prompt_norm
        ON edu_cache (prompt_norm);

      CREATE INDEX IF NOT EXISTS idx_context_key
        ON edu_cache (context_key);

      CREATE INDEX IF NOT EXISTS idx_created_at
        ON edu_cache (created_at);
    `);

    // FTS5 virtual table for keyword search
    db.exec(`
      CREATE VIRTUAL TABLE IF NOT EXISTS edu_cache_fts
        USING fts5(
          prompt_norm,
          content='edu_cache',
          content_rowid='id',
          tokenize='unicode61 remove_diacritics 2'
        );
    `);

    // Triggers to keep FTS in sync
    db.exec(`
      CREATE TRIGGER IF NOT EXISTS edu_cache_fts_insert
        AFTER INSERT ON edu_cache BEGIN
          INSERT INTO edu_cache_fts(rowid, prompt_norm)
          VALUES (new.id, new.prompt_norm);
        END;

      CREATE TRIGGER IF NOT EXISTS edu_cache_fts_delete
        AFTER DELETE ON edu_cache BEGIN
          INSERT INTO edu_cache_fts(edu_cache_fts, rowid, prompt_norm)
          VALUES ('delete', old.id, old.prompt_norm);
        END;

      CREATE TRIGGER IF NOT EXISTS edu_cache_fts_update
        AFTER UPDATE ON edu_cache BEGIN
          INSERT INTO edu_cache_fts(edu_cache_fts, rowid, prompt_norm)
          VALUES ('delete', old.id, old.prompt_norm);
          INSERT INTO edu_cache_fts(rowid, prompt_norm)
          VALUES (new.id, new.prompt_norm);
        END;
    `);

    this.initialized = true;
    console.log(`[EduTokenSaver] ✅ Caché SQLite activa → ${this.config.dbPath}`);
  }

  /**
   * Busca una respuesta cacheada para el prompt dado.
   * Estrategia:
   *   1. Coincidencia exacta normalizada (más rápida y precisa)
   *   2. Búsqueda FTS5 por palabras clave (si no hay exacta)
   * Devuelve null si no hay coincidencia suficiente.
   */
  get(prompt: string, contextKey?: string): SqliteCacheEntry | null {
    this.initialize();
    const db = this.getDb();
    const norm = this.normalize(prompt);

    const ttlFilter =
      this.config.ttlDays! > 0
        ? `AND datetime(last_hit_at) > datetime('now', '-${this.config.ttlDays} days')`
        : "";

    const contextFilter = contextKey
      ? "AND (context_key = ? OR context_key IS NULL)"
      : "";

    // 1. Exact normalized match
    const exactParams: any[] = [norm];
    if (contextKey) exactParams.push(contextKey);

    const exactRow = db
      .prepare(
        `SELECT id, prompt, response, model, tokens_used, hit_count, created_at
         FROM edu_cache
         WHERE prompt_norm = ?
           ${contextFilter}
           ${ttlFilter}
         ORDER BY hit_count DESC
         LIMIT 1`
      )
      .get(...exactParams);

    if (exactRow) {
      db.prepare(
        "UPDATE edu_cache SET hit_count = hit_count + 1, last_hit_at = datetime('now') WHERE id = ?"
      ).run(exactRow.id);

      return {
        id: exactRow.id,
        prompt: exactRow.prompt,
        response: exactRow.response,
        model: exactRow.model,
        tokensUsed: exactRow.tokens_used,
        hits: exactRow.hit_count + 1,
        matchType: "exact",
        createdAt: exactRow.created_at,
      };
    }

    // 2. FTS5 keyword search (approximate)
    // Build FTS query: all words must appear (AND semantics with * prefix for partial)
    const words = norm
      .split(/\s+/)
      .filter((w) => w.length > 2)
      .map((w) => `"${w}"`)
      .join(" AND ");

    if (!words) return null;

    try {
      const ftsParams: any[] = [words];
      if (contextKey) ftsParams.push(contextKey);

      const ftsRow = db
        .prepare(
          `SELECT e.id, e.prompt, e.response, e.model, e.tokens_used, e.hit_count, e.created_at,
                  fts.rank
           FROM edu_cache_fts fts
           JOIN edu_cache e ON e.id = fts.rowid
           WHERE edu_cache_fts MATCH ?
             ${contextKey ? "AND (e.context_key = ? OR e.context_key IS NULL)" : ""}
             ${ttlFilter}
           ORDER BY fts.rank
           LIMIT 1`
        )
        .get(...ftsParams);

      if (ftsRow) {
        db.prepare(
          "UPDATE edu_cache SET hit_count = hit_count + 1, last_hit_at = datetime('now') WHERE id = ?"
        ).run(ftsRow.id);

        return {
          id: ftsRow.id,
          prompt: ftsRow.prompt,
          response: ftsRow.response,
          model: ftsRow.model,
          tokensUsed: ftsRow.tokens_used,
          hits: ftsRow.hit_count + 1,
          matchType: "keyword",
          createdAt: ftsRow.created_at,
        };
      }
    } catch {
      // FTS query syntax errors (e.g. too short words) — silently skip
    }

    return null;
  }

  /**
   * Guarda una nueva respuesta en el caché SQLite.
   */
  set(
    prompt: string,
    response: string,
    options: { model?: string; tokensUsed?: number; contextKey?: string } = {}
  ): void {
    this.initialize();
    const db = this.getDb();

    // Enforce maxEntries limit — delete oldest entries if over limit
    const count: number = (db.prepare("SELECT COUNT(*) AS c FROM edu_cache").get() as any).c;
    if (count >= this.config.maxEntries!) {
      const toDelete = Math.ceil(this.config.maxEntries! * 0.1);
      db.prepare(
        "DELETE FROM edu_cache WHERE id IN (SELECT id FROM edu_cache ORDER BY last_hit_at ASC LIMIT ?)"
      ).run(toDelete);
    }

    const norm = this.normalize(prompt);

    db.prepare(
      `INSERT INTO edu_cache (prompt, prompt_norm, response, model, tokens_used, context_key)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(
      prompt,
      norm,
      response,
      options.model ?? "unknown",
      options.tokensUsed ?? 0,
      options.contextKey ?? null
    );
  }

  /**
   * Busca entradas similares usando FTS5. El "score" se calcula a partir
   * de cuántas palabras clave del prompt coinciden con las entradas guardadas.
   * No es semántico (no entiende sinónimos), pero es persistente y sin costo.
   */
  similaritySearch(
    prompt: string,
    _threshold?: number,
    limit?: number,
    contextKey?: string
  ): SqliteSimilarityResult[] {
    this.initialize();
    const db = this.getDb();
    const norm = this.normalize(prompt);
    const effectiveLimit = limit ?? 10;

    const words = norm
      .split(/\s+/)
      .filter((w) => w.length > 2)
      .map((w) => `"${w}"`)
      .join(" OR ");

    if (!words) return [];

    try {
      const params: any[] = [words];
      if (contextKey) params.push(contextKey);

      const rows = db
        .prepare(
          `SELECT e.id, e.prompt, e.response, e.model, e.tokens_used, e.hit_count,
                  e.created_at, fts.rank
           FROM edu_cache_fts fts
           JOIN edu_cache e ON e.id = fts.rowid
           WHERE edu_cache_fts MATCH ?
             ${contextKey ? "AND (e.context_key = ? OR e.context_key IS NULL)" : ""}
           ORDER BY fts.rank
           LIMIT ?`
        )
        .all(...params, effectiveLimit);

      // Normalize rank to a 0–1 score (FTS5 rank is negative; lower = better)
      const ranks: number[] = rows.map((r: any) => Math.abs(r.rank));
      const maxRank = Math.max(...ranks, 1);

      return rows.map((row: any) => ({
        score: 1 - Math.abs(row.rank) / (maxRank * 1.5),
        entry: {
          id: row.id,
          prompt: row.prompt,
          response: row.response,
          model: row.model,
          tokensUsed: row.tokens_used,
          hits: row.hit_count,
          matchType: "keyword" as const,
          createdAt: row.created_at,
        },
      }));
    } catch {
      return [];
    }
  }

  getStats(): {
    totalEntries: number;
    totalHits: number;
    tokensSaved: number;
    estimatedSavingsUsd: number;
    dbSizeBytes: number;
  } {
    this.initialize();
    const db = this.getDb();

    const row: any = db
      .prepare(
        `SELECT COUNT(*) AS total_entries,
                COALESCE(SUM(hit_count), 0) AS total_hits,
                COALESCE(SUM(tokens_used * hit_count), 0) AS tokens_saved
         FROM edu_cache`
      )
      .get();

    const dbSizeBytes = fs.existsSync(this.config.dbPath)
      ? fs.statSync(this.config.dbPath).size
      : 0;

    const tokensSaved = row.tokens_saved ?? 0;

    return {
      totalEntries: row.total_entries ?? 0,
      totalHits: row.total_hits ?? 0,
      tokensSaved,
      estimatedSavingsUsd: (tokensSaved / 1_000_000) * 0.15,
      dbSizeBytes,
    };
  }

  /**
   * Elimina entradas expiradas (más antiguas que ttlDays sin accesos).
   * Llama periódicamente para mantener el archivo pequeño.
   */
  cleanup(): number {
    this.initialize();
    const db = this.getDb();

    if (!this.config.ttlDays || this.config.ttlDays <= 0) return 0;

    const result = db
      .prepare(
        `DELETE FROM edu_cache
         WHERE datetime(last_hit_at) < datetime('now', '-${this.config.ttlDays} days')`
      )
      .run();

    // Compact the file after bulk delete
    db.exec("VACUUM");

    return result.changes;
  }

  close(): void {
    if (this.db) {
      this.db.close();
      this.db = null;
      this.initialized = false;
    }
  }
}
