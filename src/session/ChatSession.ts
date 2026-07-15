/**
 * ChatSession — Soporte multi-turno para tutores educativos
 *
 * Mantiene el historial de conversación en memoria durante la sesión.
 * Cada mensaje del alumno se verifica contra el caché antes de llamar al LLM,
 * usando el historial reciente como contexto adicional de búsqueda.
 *
 * Ejemplo:
 *   const session = ai.createSession({ contextKey: "biologia-grado10" });
 *   await session.chat("¿Qué es la mitosis?");
 *   await session.chat("¿Y cómo se diferencia de la meiosis?");  // recuerda la conv anterior
 *   session.printHistory();
 *
 * MEJORA v2: soporte multi-turno con historial de sesión persistente en memoria.
 */

import { LLMMessage, LLMOptions, LLMRouter } from "../router/llmRouter";
import { SemanticCache } from "../cache/SemanticCache";
import { SqliteCache } from "../cache/SqliteCache";
import { SimpleCache } from "../cache/SimpleCache";
import { SavingsTracker } from "../stats/savingsTracker";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  fromCache: boolean;
  tokensUsed: number;
  timestamp: Date;
}

export interface ChatSessionConfig {
  contextKey?: string;
  systemPrompt?: string;
  /** Número máximo de turnos del historial que se envían al LLM (default 10) */
  maxHistoryTurns?: number;
  llmOptions?: LLMOptions;
}

export class ChatSession {
  private history: ChatMessage[] = [];
  private contextKey?: string;
  private systemPrompt: string;
  private maxHistoryTurns: number;
  private llmOptions: LLMOptions;

  constructor(
    private router: LLMRouter,
    private semanticCache: SemanticCache | null,
    private sqliteCache: SqliteCache | null,
    private simpleCache: SimpleCache | null,
    private tracker: SavingsTracker,
    config: ChatSessionConfig = {}
  ) {
    this.contextKey = config.contextKey;
    this.systemPrompt =
      config.systemPrompt ??
      "Eres un tutor educativo claro, paciente y útil. Recuerda el contexto de la conversación.";
    this.maxHistoryTurns = config.maxHistoryTurns ?? 10;
    this.llmOptions = config.llmOptions ?? {};
  }

  /**
   * Envía un mensaje y obtiene una respuesta, manteniendo el historial de sesión.
   * Busca en caché antes de llamar al LLM.
   */
  async chat(userMessage: string): Promise<string> {
    const cached = await this.lookupCache(userMessage);

    if (cached !== null) {
      this.history.push({
        role: "user",
        content: userMessage,
        fromCache: false,
        tokensUsed: 0,
        timestamp: new Date(),
      });
      this.history.push({
        role: "assistant",
        content: cached.response,
        fromCache: true,
        tokensUsed: cached.tokensUsed,
        timestamp: new Date(),
      });
      return cached.response;
    }

    const messages = this.buildMessages(userMessage);
    const result = await this.router.callLLM(messages, this.llmOptions);
    this.tracker.recordLLMCall(result.totalTokens, result.estimatedCostUsd, result.provider);

    await this.writeCache(userMessage, result.content, result.model, result.totalTokens);

    this.history.push({
      role: "user",
      content: userMessage,
      fromCache: false,
      tokensUsed: 0,
      timestamp: new Date(),
    });
    this.history.push({
      role: "assistant",
      content: result.content,
      fromCache: false,
      tokensUsed: result.totalTokens,
      timestamp: new Date(),
    });

    return result.content;
  }

  /** Devuelve el historial completo de la sesión */
  getHistory(): ChatMessage[] {
    return [...this.history];
  }

  /** Imprime el historial en consola de forma legible */
  printHistory(): void {
    console.log("\n══════════════════════════════════════════");
    console.log(`  Historial de sesión (${this.history.length / 2} turnos)`);
    if (this.contextKey) console.log(`  Contexto: ${this.contextKey}`);
    console.log("══════════════════════════════════════════");
    for (const msg of this.history) {
      const prefix = msg.role === "user" ? "👤 Alumno" : "🤖 Tutor";
      const tag = msg.fromCache ? " [caché ✅]" : "";
      console.log(`\n${prefix}${tag}:\n  ${msg.content.substring(0, 200)}${msg.content.length > 200 ? "..." : ""}`);
    }
    console.log("\n══════════════════════════════════════════\n");
  }

  /** Limpia el historial (nueva sesión, mismo contexto) */
  clear(): void {
    this.history = [];
  }

  private buildMessages(newUserMessage: string): LLMMessage[] {
    const messages: LLMMessage[] = [
      { role: "system", content: this.systemPrompt },
    ];

    const recentHistory = this.history.slice(-(this.maxHistoryTurns * 2));
    for (const msg of recentHistory) {
      messages.push({ role: msg.role, content: msg.content });
    }

    messages.push({ role: "user", content: newUserMessage });
    return messages;
  }

  private async lookupCache(
    prompt: string
  ): Promise<{ response: string; tokensUsed: number } | null> {
    if (this.semanticCache) {
      const cached = await this.semanticCache.get(prompt, this.contextKey);
      if (cached) {
        this.tracker.recordCacheHit(cached.tokensUsed);
        console.log(
          `[EduTokenSaver] 🎯 Cache hit semántico (sesión)! Similitud: ${(cached.similarity! * 100).toFixed(1)}%`
        );
        return { response: cached.response, tokensUsed: cached.tokensUsed };
      }
    } else if (this.sqliteCache) {
      const cached = this.sqliteCache.get(prompt, this.contextKey);
      if (cached) {
        this.tracker.recordCacheHit(cached.tokensUsed);
        console.log(`[EduTokenSaver] 🎯 Cache hit SQLite (sesión)!`);
        return { response: cached.response, tokensUsed: cached.tokensUsed };
      }
    } else if (this.simpleCache) {
      const cached = this.simpleCache.get(prompt, this.contextKey);
      if (cached) {
        this.tracker.recordCacheHit(cached.tokensUsed);
        console.log(`[EduTokenSaver] 🎯 Cache hit (sesión)!`);
        return { response: cached.response, tokensUsed: cached.tokensUsed };
      }
    }
    return null;
  }

  private async writeCache(
    prompt: string,
    response: string,
    model: string,
    tokensUsed: number
  ): Promise<void> {
    if (this.semanticCache) {
      await this.semanticCache.set(prompt, response, {
        model,
        tokensUsed,
        contextKey: this.contextKey,
      });
    } else if (this.sqliteCache) {
      this.sqliteCache.set(prompt, response, {
        model,
        tokensUsed,
        contextKey: this.contextKey,
      });
    } else if (this.simpleCache) {
      this.simpleCache.set(prompt, response, {
        model,
        tokensUsed,
        contextKey: this.contextKey,
      });
    }
  }
}
