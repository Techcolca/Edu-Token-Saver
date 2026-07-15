/**
 * SemanticCache — Caché semántica con pgvector
 *
 * Cómo funciona:
 * 1. Cada prompt se convierte en un vector (embedding) de 1536 dimensiones
 * 2. Al llegar una nueva pregunta, se compara con los vectores guardados (HNSW)
 * 3. Si hay similitud >= threshold, devuelve la respuesta cacheada (0 tokens)
 * 4. Si no hay coincidencia, llama al LLM y guarda el resultado
 *
 * Esto funciona porque preguntas como:
 *   "¿Qué es la fotosíntesis?" y "¿Cómo funciona la fotosíntesis?"
 * tienen vectores muy similares → misma respuesta, 0 tokens gastados.
 *
 * MEJORAS v2:
 * - Índice HNSW (más rápido y preciso que IVFFlat en datasets pequeños/medianos)
 * - expiredFilter usa parámetro SQL en lugar de interpolación directa
 * - embeddingFn opcional: funciona sin OpenAI (pasa tu propio generador de embeddings)
 */

import { Pool } from "pg";
import OpenAI from "openai";

export type EmbeddingFn = (text: string) => Promise<number[]>;

export interface CacheEntry {
  id: number;
  prompt: string;
  response: string;
  model: string;
  tokensUsed: number;
  similarity?: number;
  createdAt: Date;
}

export interface SimilarityResult {
  entry: CacheEntry;
  similarity: number;
}

export interface SemanticCacheConfig {
  databaseUrl: string;
  /** API key de OpenAI para embeddings. Opcional si provees embeddingFn. */
  openaiApiKey?: string;
  /**
   * Función de embeddings personalizada.
   * Úsala si no tienes OpenAI o quieres embeddings locales (ej. @xenova/transformers).
   * Debe devolver un array de 1536 números (o el tamaño que uses).
   *
   * Ejemplo con transformers.js:
   *   import { pipeline } from "@xenova/transformers";
   *   const extractor = await pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2");
   *   const embeddingFn = async (text) => {
   *     const output = await extractor(text, { pooling: "mean", normalize: true });
   *     return Array.from(output.data);
   *   };
   */
  embeddingFn?: EmbeddingFn;
  similarityThreshold?: number;
  ttlDays?: number;
  embeddingModel?: string;
  /** Dimensión del vector (default 1536 para OpenAI text-embedding-3-small) */
  embeddingDimension?: number;
}

export class SemanticCache {
  private pool: Pool;
  private openai: OpenAI | null = null;
  private embeddingFn: EmbeddingFn;
  private threshold: number;
  private ttlDays: number;
  private embeddingModel: string;
  private embeddingDimension: number;
  private initialized = false;

  constructor(config: SemanticCacheConfig) {
    if (!config.openaiApiKey && !config.embeddingFn) {
      throw new Error(
        "[EduTokenSaver] SemanticCache necesita openaiApiKey o embeddingFn.\n" +
        "Si no tienes OpenAI, usa @xenova/transformers para embeddings locales gratuitos.\n" +
        "Ver docs/embeddings-locales.md para el ejemplo completo."
      );
    }

    this.pool = new Pool({ connectionString: config.databaseUrl });
    this.threshold = config.similarityThreshold ?? 0.88;
    this.ttlDays = config.ttlDays ?? 30;
    this.embeddingModel = config.embeddingModel ?? "text-embedding-3-small";
    this.embeddingDimension = config.embeddingDimension ?? 1536;

    if (config.embeddingFn) {
      this.embeddingFn = config.embeddingFn;
    } else {
      this.openai = new OpenAI({ apiKey: config.openaiApiKey! });
      this.embeddingFn = async (text: string) => {
        const response = await this.openai!.embeddings.create({
          model: this.embeddingModel,
          input: text.substring(0, 8000),
        });
        return response.data[0].embedding;
      };
    }
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;

    const client = await this.pool.connect();
    try {
      await client.query("CREATE EXTENSION IF NOT EXISTS vector");

      await client.query(`
        CREATE TABLE IF NOT EXISTS edu_cache (
          id          SERIAL PRIMARY KEY,
          prompt      TEXT NOT NULL,
          response    TEXT NOT NULL,
          embedding   vector(${this.embeddingDimension}),
          model       TEXT NOT NULL DEFAULT 'unknown',
          tokens_used INTEGER NOT NULL DEFAULT 0,
          context_key TEXT,
          created_at  TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          last_hit_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          hit_count   INTEGER NOT NULL DEFAULT 0
        )
      `);

      /**
       * HNSW (Hierarchical Navigable Small World) — mejor que IVFFlat para
       * datasets pequeños y medianos (<1M filas).
       * - No requiere pre-entrenamiento (IVFFlat necesita datos antes de crear el índice)
       * - Búsquedas más rápidas y precisas
       * - Disponible en pgvector >= 0.5.0
       * Fallback a IVFFlat si pgvector es más antiguo.
       */
      try {
        await client.query(
          `CREATE INDEX IF NOT EXISTS edu_cache_embedding_hnsw_idx
           ON edu_cache
           USING hnsw (embedding vector_cosine_ops)
           WITH (m = 16, ef_construction = 64)`
        );
        console.log("[EduTokenSaver] ✅ Caché semántica inicializada con pgvector + HNSW");
      } catch {
        await client.query(
          `CREATE INDEX IF NOT EXISTS edu_cache_embedding_idx
           ON edu_cache
           USING ivfflat (embedding vector_cosine_ops)`
        );
        console.log("[EduTokenSaver] ✅ Caché semántica inicializada con pgvector + IVFFlat (actualiza pgvector >= 0.5.0 para HNSW)");
      }

      this.initialized = true;
    } finally {
      client.release();
    }
  }

  async get(prompt: string, contextKey?: string): Promise<CacheEntry | null> {
    await this.initialize();

    try {
      const embedding = await this.embeddingFn(prompt);
      const vectorStr = `[${embedding.join(",")}]`;

      const params: (string | number)[] = [vectorStr, this.threshold];

      let contextFilter = "";
      if (contextKey) {
        params.push(contextKey);
        contextFilter = `AND (context_key = $${params.length} OR context_key IS NULL)`;
      }

      let expiredFilter = "";
      if (this.ttlDays > 0) {
        params.push(this.ttlDays);
        expiredFilter = `AND created_at > NOW() - ($${params.length} || ' days')::INTERVAL`;
      }

      const result = await this.pool.query(
        `SELECT id, prompt, response, model, tokens_used, created_at,
                1 - (embedding <=> $1::vector) AS similarity
         FROM edu_cache
         WHERE 1 - (embedding <=> $1::vector) >= $2
           ${contextFilter}
           ${expiredFilter}
         ORDER BY embedding <=> $1::vector
         LIMIT 1`,
        params
      );

      if (result.rows.length === 0) return null;

      const row = result.rows[0];

      await this.pool.query(
        "UPDATE edu_cache SET hit_count = hit_count + 1, last_hit_at = NOW() WHERE id = $1",
        [row.id]
      );

      return {
        id: row.id,
        prompt: row.prompt,
        response: row.response,
        model: row.model,
        tokensUsed: row.tokens_used,
        similarity: parseFloat(row.similarity),
        createdAt: row.created_at,
      };
    } catch (error) {
      console.warn("[EduTokenSaver] Cache lookup falló:", error);
      return null;
    }
  }

  async similaritySearch(
    prompt: string,
    threshold?: number,
    limit?: number,
    contextKey?: string
  ): Promise<SimilarityResult[]> {
    await this.initialize();

    const effectiveThreshold = threshold ?? this.threshold;
    const effectiveLimit = limit ?? 10;

    try {
      const embedding = await this.embeddingFn(prompt);
      const vectorStr = `[${embedding.join(",")}]`;

      const params: (string | number)[] = [vectorStr, effectiveThreshold, effectiveLimit];

      let contextFilter = "";
      if (contextKey) {
        params.push(contextKey);
        contextFilter = `AND (context_key = $${params.length} OR context_key IS NULL)`;
      }

      const result = await this.pool.query(
        `SELECT id, prompt, response, model, tokens_used, created_at,
                1 - (embedding <=> $1::vector) AS similarity
         FROM edu_cache
         WHERE 1 - (embedding <=> $1::vector) >= $2
           ${contextFilter}
         ORDER BY embedding <=> $1::vector
         LIMIT $3`,
        params
      );

      return result.rows.map((row) => ({
        similarity: parseFloat(row.similarity),
        entry: {
          id: row.id,
          prompt: row.prompt,
          response: row.response,
          model: row.model,
          tokensUsed: row.tokens_used,
          similarity: parseFloat(row.similarity),
          createdAt: row.created_at,
        },
      }));
    } catch (error) {
      console.warn("[EduTokenSaver] similaritySearch falló:", error);
      return [];
    }
  }

  async set(
    prompt: string,
    response: string,
    options: { model?: string; tokensUsed?: number; contextKey?: string } = {}
  ): Promise<void> {
    await this.initialize();

    try {
      const embedding = await this.embeddingFn(prompt);
      const vectorStr = `[${embedding.join(",")}]`;

      await this.pool.query(
        `INSERT INTO edu_cache (prompt, response, embedding, model, tokens_used, context_key)
         VALUES ($1, $2, $3::vector, $4, $5, $6)`,
        [
          prompt,
          response,
          vectorStr,
          options.model ?? "unknown",
          options.tokensUsed ?? 0,
          options.contextKey ?? null,
        ]
      );
    } catch (error) {
      console.warn("[EduTokenSaver] Cache write falló:", error);
    }
  }

  async getStats(): Promise<{
    totalEntries: number;
    totalHits: number;
    tokensSaved: number;
    estimatedSavingsUsd: number;
  }> {
    await this.initialize();

    const result = await this.pool.query(`
      SELECT
        COUNT(*) AS total_entries,
        COALESCE(SUM(hit_count), 0) AS total_hits,
        COALESCE(SUM(tokens_used * hit_count), 0) AS tokens_saved
      FROM edu_cache
    `);

    const row = result.rows[0];
    const tokensSaved = parseInt(row.tokens_saved ?? "0");
    const estimatedSavingsUsd = (tokensSaved / 1_000_000) * 0.15;

    return {
      totalEntries: parseInt(row.total_entries ?? "0"),
      totalHits: parseInt(row.total_hits ?? "0"),
      tokensSaved,
      estimatedSavingsUsd,
    };
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
