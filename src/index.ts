/**
 * EduTokenSaver — Punto de entrada principal
 *
 * Exporta todo lo que necesitas para reducir tokens en tus proyectos educativos.
 *
 * Uso rápido (pregunta simple):
 *   import { createEduAI } from 'edu-token-saver';
 *   const ai = createEduAI();
 *   const response = await ai.ask("¿Qué es la fotosíntesis?");
 *
 * Uso multi-turno (tutor conversacional):
 *   const session = ai.createSession({ contextKey: "biologia" });
 *   await session.chat("¿Qué es la mitosis?");
 *   await session.chat("¿Y cómo se diferencia de la meiosis?");
 *   session.printHistory();
 *
 * Cadena de caché (de mayor a menor ahorro):
 *   1. SemanticCache (pgvector) — ~70% ahorro — requiere DATABASE_URL + (OPENAI_API_KEY o embeddingFn)
 *   2. SqliteCache (FTS5)       — ~30-45% ahorro — requiere SQLITE_PATH + better-sqlite3
 *   3. SimpleCache (memoria)    — ~15-25% ahorro — siempre disponible, sin instalación
 *
 * MEJORAS v2:
 * - contextKey funciona en SimpleCache (preguntas iguales, contextos distintos no se mezclan)
 * - SemanticCache usa HNSW en lugar de IVFFlat (más rápido y preciso)
 * - expiredFilter usa parámetros SQL seguros (sin interpolación directa)
 * - Soporte multi-turno via createSession()
 * - embeddingFn personalizada: SemanticCache sin OpenAI (embeddings locales gratuitos)
 */

import "dotenv/config";
import { SemanticCache, SemanticCacheConfig, EmbeddingFn } from "./cache/SemanticCache";
import { SimpleCache } from "./cache/SimpleCache";
import { SqliteCache } from "./cache/SqliteCache";
import { LLMRouter, LLMMessage, LLMOptions, createRouter } from "./router/llmRouter";
import { SavingsTracker } from "./stats/savingsTracker";
import { ChatSession, ChatSessionConfig } from "./session/ChatSession";

export { SemanticCache, SemanticCacheConfig, SimilarityResult, EmbeddingFn } from "./cache/SemanticCache";
export { SimpleCache } from "./cache/SimpleCache";
export { SqliteCache, SqliteCacheConfig, SqliteCacheEntry, SqliteSimilarityResult } from "./cache/SqliteCache";
export { LLMRouter, LLMMessage, LLMOptions, LLMResult, createRouter } from "./router/llmRouter";
export { SavingsTracker } from "./stats/savingsTracker";
export { ChatSession, ChatSessionConfig, ChatMessage } from "./session/ChatSession";
export { LmsAdapter, LmsCourse, LmsTopic, LmsResource, LmsCourseContext } from "./lms/LmsAdapter";
export { MoodleAdapter, MoodleAdapterConfig } from "./lms/MoodleAdapter";
export { CanvasAdapter, CanvasAdapterConfig } from "./lms/CanvasAdapter";

export interface EduAIConfig {
  openaiApiKey?: string;
  groqApiKey?: string;
  geminiApiKey?: string;
  databaseUrl?: string;
  sqlitePath?: string;
  similarityThreshold?: number;
  ttlDays?: number;
  useSemanticCache?: boolean;
  /**
   * Función de embeddings personalizada para SemanticCache.
   * Permite usar pgvector sin OpenAI (ej. con @xenova/transformers localmente).
   * Ver docs/embeddings-locales.md para el ejemplo completo.
   */
  embeddingFn?: EmbeddingFn;
  /** Dimensión del vector si usas embeddingFn personalizada (default 1536) */
  embeddingDimension?: number;
}

/**
 * Clase principal que combina router + caché + tracker en un solo objeto.
 *
 * La caché se elige automáticamente según lo que esté configurado:
 *   - DATABASE_URL + (OPENAI_API_KEY o embeddingFn) → caché semántica (pgvector, ~70% ahorro)
 *   - SQLITE_PATH                                   → caché SQLite persistente (~30-45% ahorro)
 *   - (ninguno de los anteriores)                   → caché en memoria (~15-25% ahorro)
 *
 * Ejemplo pregunta simple:
 *   const ai = new EduAI({ groqApiKey: "gsk_..." });
 *   const answer = await ai.ask("¿Qué es la mitosis?", { contextKey: "biologia" });
 *   ai.printSavings();
 *
 * Ejemplo sesión de chat (tutor multi-turno):
 *   const session = ai.createSession({ contextKey: "biologia-grado10" });
 *   await session.chat("¿Qué es la mitosis?");
 *   await session.chat("¿Y la meiosis?");
 *   session.printHistory();
 */
export class EduAI {
  private router: LLMRouter;
  private semanticCache: SemanticCache | null = null;
  private sqliteCache: SqliteCache | null = null;
  private simpleCache: SimpleCache | null = null;
  private tracker: SavingsTracker;

  constructor(config: EduAIConfig = {}) {
    const groqKey        = config.groqApiKey      ?? process.env.GROQ_API_KEY;
    const openaiKey      = config.openaiApiKey     ?? process.env.OPENAI_API_KEY;
    const geminiKey      = config.geminiApiKey     ?? process.env.GEMINI_API_KEY;
    const dbUrl          = config.databaseUrl      ?? process.env.DATABASE_URL;
    const sqlitePath     = config.sqlitePath       ?? process.env.SQLITE_PATH;
    const threshold      = config.similarityThreshold ?? parseFloat(process.env.SIMILARITY_THRESHOLD ?? "0.88");
    const ttlDays        = config.ttlDays ?? parseInt(process.env.CACHE_TTL_DAYS ?? "30");
    const useSemantic    = config.useSemanticCache ?? true;
    const embeddingFn    = config.embeddingFn;
    const embeddingDim   = config.embeddingDimension;

    this.router  = createRouter({ groqApiKey: groqKey, openaiApiKey: openaiKey, geminiApiKey: geminiKey });
    this.tracker = new SavingsTracker();

    const canUseSemantic = useSemantic && dbUrl && (openaiKey || embeddingFn);

    if (canUseSemantic) {
      this.semanticCache = new SemanticCache({
        databaseUrl: dbUrl!,
        openaiApiKey: openaiKey,
        embeddingFn,
        embeddingDimension: embeddingDim,
        similarityThreshold: threshold,
        ttlDays,
      });
      const embeddingSource = embeddingFn ? "embedding personalizado" : "OpenAI";
      console.log(`[EduTokenSaver] ✅ Caché semántica (pgvector + HNSW) activa — ${embeddingSource} — ahorro estimado: ~70%`);
    } else if (sqlitePath) {
      this.sqliteCache = new SqliteCache({ dbPath: sqlitePath, ttlDays });
      if (dbUrl && !openaiKey && !embeddingFn) {
        console.log("[EduTokenSaver] ✅ Caché SQLite activa — falta OPENAI_API_KEY o embeddingFn para activar la semántica completa");
      } else {
        console.log("[EduTokenSaver] ✅ Caché SQLite activa — ahorro estimado: ~30-45%");
      }
    } else {
      this.simpleCache = new SimpleCache();
      if (dbUrl && !openaiKey && !embeddingFn) {
        console.log("[EduTokenSaver] ℹ️  Caché en memoria (DATABASE_URL presente pero falta OPENAI_API_KEY o embeddingFn)");
        console.log("[EduTokenSaver] 💡 Agrega SQLITE_PATH=./edu_cache.db para persistencia sin PostgreSQL");
      } else {
        console.log("[EduTokenSaver] ℹ️  Caché en memoria activa — ahorro estimado: ~15-25%");
        console.log("[EduTokenSaver] 💡 Configura SQLITE_PATH=./edu_cache.db para persistencia entre reinicios");
      }
    }
  }

  /**
   * Pregunta simple de un solo turno.
   * Para conversaciones multi-turno usa createSession().
   */
  async ask(
    prompt: string,
    options: {
      systemPrompt?: string;
      contextKey?: string;
      llmOptions?: LLMOptions;
    } = {}
  ): Promise<string> {
    const systemPrompt = options.systemPrompt ?? "Eres un asistente educativo útil y claro.";

    if (this.semanticCache) {
      const cached = await this.semanticCache.get(prompt, options.contextKey);
      if (cached) {
        this.tracker.recordCacheHit(cached.tokensUsed);
        console.log(`[EduTokenSaver] 🎯 Cache hit semántico! Similitud: ${(cached.similarity! * 100).toFixed(1)}% — ${cached.tokensUsed} tokens ahorrados`);
        return cached.response;
      }
    } else if (this.sqliteCache) {
      const cached = this.sqliteCache.get(prompt, options.contextKey);
      if (cached) {
        this.tracker.recordCacheHit(cached.tokensUsed);
        const type = cached.matchType === "exact" ? "exacto" : "por palabras clave";
        console.log(`[EduTokenSaver] 🎯 Cache hit SQLite (${type})! — ${cached.tokensUsed} tokens ahorrados`);
        return cached.response;
      }
    } else if (this.simpleCache) {
      const cached = this.simpleCache.get(prompt, options.contextKey);
      if (cached) {
        this.tracker.recordCacheHit(cached.tokensUsed);
        console.log(`[EduTokenSaver] 🎯 Cache hit! — ${cached.tokensUsed} tokens ahorrados`);
        return cached.response;
      }
    }

    const messages: LLMMessage[] = [
      { role: "system", content: systemPrompt },
      { role: "user",   content: prompt },
    ];

    const result = await this.router.callLLM(messages, options.llmOptions);
    this.tracker.recordLLMCall(result.totalTokens, result.estimatedCostUsd, result.provider);

    if (this.semanticCache) {
      await this.semanticCache.set(prompt, result.content, {
        model: result.model,
        tokensUsed: result.totalTokens,
        contextKey: options.contextKey,
      });
    } else if (this.sqliteCache) {
      this.sqliteCache.set(prompt, result.content, {
        model: result.model,
        tokensUsed: result.totalTokens,
        contextKey: options.contextKey,
      });
    } else if (this.simpleCache) {
      this.simpleCache.set(prompt, result.content, {
        model: result.model,
        tokensUsed: result.totalTokens,
        contextKey: options.contextKey,
      });
    }

    return result.content;
  }

  /**
   * Crea una sesión de chat multi-turno.
   * La sesión mantiene el historial de conversación en memoria y
   * busca en caché antes de cada llamada al LLM.
   *
   * Ejemplo:
   *   const session = ai.createSession({ contextKey: "fisica-grado11" });
   *   const r1 = await session.chat("¿Qué es la velocidad?");
   *   const r2 = await session.chat("¿Y la aceleración?");  // recuerda la pregunta anterior
   *   session.printHistory();
   */
  createSession(config: ChatSessionConfig = {}): ChatSession {
    return new ChatSession(
      this.router,
      this.semanticCache,
      this.sqliteCache,
      this.simpleCache,
      this.tracker,
      config
    );
  }

  printSavings(): void {
    this.tracker.printReport();
  }

  getStats() {
    return this.tracker.getStats();
  }

  async getCacheStats() {
    if (this.semanticCache) return this.semanticCache.getStats();
    if (this.sqliteCache)   return this.sqliteCache.getStats();
    if (this.simpleCache)   return this.simpleCache.getStats();
    return null;
  }

  async close(): Promise<void> {
    if (this.semanticCache) await this.semanticCache.close();
    if (this.sqliteCache)   this.sqliteCache.close();
  }
}

export function createEduAI(config?: EduAIConfig): EduAI {
  return new EduAI(config);
}

export function printSavingsReport(tracker: SavingsTracker): void {
  tracker.printReport();
}
