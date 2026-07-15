/**
 * SimpleCache — Caché en memoria con búsqueda exacta
 *
 * Opción más sencilla: no requiere base de datos ni pgvector.
 * Guarda respuestas en memoria RAM durante la sesión.
 * Ideal para:
 *   - Probar rápidamente sin instalar PostgreSQL
 *   - Tutores que hacen muchas preguntas idénticas en una sesión
 *   - Servidores con poco tráfico
 *
 * Limitación: Solo guarda preguntas EXACTAMENTE iguales (mismas palabras, mismo contexto).
 * Para preguntas similares (parafraseo), usa SemanticCache.
 *
 * MEJORA v2: contextKey se incluye en la clave de caché — preguntas iguales
 * en contextos distintos (ej. "Biología" vs "Robótica") ya no se mezclan.
 */

export interface SimpleCacheEntry {
  response: string;
  model: string;
  tokensUsed: number;
  hits: number;
  createdAt: Date;
}

export interface SimpleCacheConfig {
  maxEntries?: number;
  ttlMs?: number;
}

export class SimpleCache {
  private store = new Map<string, SimpleCacheEntry & { expiresAt: number }>();
  private maxEntries: number;
  private ttlMs: number;

  constructor(config: SimpleCacheConfig = {}) {
    this.maxEntries = config.maxEntries ?? 1000;
    this.ttlMs = config.ttlMs ?? 1000 * 60 * 60 * 24 * 7;
  }

  private normalize(prompt: string): string {
    return prompt.trim().toLowerCase().replace(/\s+/g, " ");
  }

  /**
   * Construye la clave de caché combinando prompt + contextKey.
   * Esto evita que respuestas de "Biología" contaminen "Robótica"
   * aunque la pregunta sea idéntica.
   */
  private buildKey(prompt: string, contextKey?: string): string {
    const normalizedPrompt = this.normalize(prompt);
    return contextKey ? `${contextKey}::${normalizedPrompt}` : normalizedPrompt;
  }

  get(prompt: string, contextKey?: string): SimpleCacheEntry | null {
    const key = this.buildKey(prompt, contextKey);
    const entry = this.store.get(key);

    if (!entry) return null;

    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }

    entry.hits++;
    return {
      response: entry.response,
      model: entry.model,
      tokensUsed: entry.tokensUsed,
      hits: entry.hits,
      createdAt: entry.createdAt,
    };
  }

  set(
    prompt: string,
    response: string,
    options: { model?: string; tokensUsed?: number; contextKey?: string } = {}
  ): void {
    if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey) this.store.delete(oldestKey);
    }

    const key = this.buildKey(prompt, options.contextKey);
    this.store.set(key, {
      response,
      model: options.model ?? "unknown",
      tokensUsed: options.tokensUsed ?? 0,
      hits: 0,
      createdAt: new Date(),
      expiresAt: Date.now() + this.ttlMs,
    });
  }

  getStats(): {
    totalEntries: number;
    totalHits: number;
    tokensSaved: number;
    estimatedSavingsUsd: number;
  } {
    let totalHits = 0;
    let tokensSaved = 0;

    for (const entry of this.store.values()) {
      totalHits += entry.hits;
      tokensSaved += entry.tokensUsed * entry.hits;
    }

    return {
      totalEntries: this.store.size,
      totalHits,
      tokensSaved,
      estimatedSavingsUsd: (tokensSaved / 1_000_000) * 0.15,
    };
  }

  clear(): void {
    this.store.clear();
  }
}
