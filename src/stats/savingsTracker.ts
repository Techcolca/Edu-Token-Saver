/**
 * SavingsTracker — Calculadora de ahorro de tokens
 *
 * Registra cuándo se usa el caché vs cuándo se llama al LLM,
 * y calcula el ahorro en tokens y dólares en tiempo real.
 *
 * Uso:
 *   const tracker = new SavingsTracker();
 *   tracker.recordCacheHit(1200);       // pregunta respondida del caché
 *   tracker.recordLLMCall(800, 0.0003); // pregunta al LLM (tokens, costo)
 *   tracker.printReport();
 */

export interface CallRecord {
  type: "cache_hit" | "llm_call";
  tokensSaved?: number;
  tokensUsed?: number;
  costUsd?: number;
  provider?: string;
  timestamp: Date;
}

export class SavingsTracker {
  private records: CallRecord[] = [];

  recordCacheHit(tokensSaved: number): void {
    this.records.push({
      type: "cache_hit",
      tokensSaved,
      timestamp: new Date(),
    });
  }

  recordLLMCall(tokensUsed: number, costUsd: number, provider?: string): void {
    this.records.push({
      type: "llm_call",
      tokensUsed,
      costUsd,
      provider,
      timestamp: new Date(),
    });
  }

  getStats(): {
    totalCalls: number;
    cacheHits: number;
    llmCalls: number;
    cacheHitRate: string;
    totalTokensSaved: number;
    totalTokensUsed: number;
    totalCostUsd: number;
    estimatedSavingsUsd: number;
    totalSavingsPercent: string;
  } {
    const cacheHits = this.records.filter((r) => r.type === "cache_hit");
    const llmCalls  = this.records.filter((r) => r.type === "llm_call");

    const totalTokensSaved = cacheHits.reduce((s, r) => s + (r.tokensSaved ?? 0), 0);
    const totalTokensUsed  = llmCalls.reduce((s, r)  => s + (r.tokensUsed  ?? 0), 0);
    const totalCostUsd     = llmCalls.reduce((s, r)  => s + (r.costUsd     ?? 0), 0);
    const estimatedSavingsUsd = (totalTokensSaved / 1_000_000) * 0.15;

    const totalCalls = this.records.length;
    const cacheRate = totalCalls > 0
      ? ((cacheHits.length / totalCalls) * 100).toFixed(1)
      : "0.0";

    const totalSavingsPercent =
      totalTokensSaved + totalTokensUsed > 0
        ? ((totalTokensSaved / (totalTokensSaved + totalTokensUsed)) * 100).toFixed(1)
        : "0.0";

    return {
      totalCalls,
      cacheHits: cacheHits.length,
      llmCalls: llmCalls.length,
      cacheHitRate: `${cacheRate}%`,
      totalTokensSaved,
      totalTokensUsed,
      totalCostUsd,
      estimatedSavingsUsd,
      totalSavingsPercent: `${totalSavingsPercent}%`,
    };
  }

  printReport(): void {
    const s = this.getStats();

    console.log("\n" + "═".repeat(55));
    console.log("  📊  REPORTE DE AHORRO — EduTokenSaver");
    console.log("═".repeat(55));
    console.log(`  Total de llamadas:     ${s.totalCalls}`);
    console.log(`  Respondidas del caché: ${s.cacheHits} (${s.cacheHitRate})`);
    console.log(`  Llamadas al LLM:       ${s.llmCalls}`);
    console.log("─".repeat(55));
    console.log(`  Tokens AHORRADOS:      ${s.totalTokensSaved.toLocaleString()}`);
    console.log(`  Tokens usados:         ${s.totalTokensUsed.toLocaleString()}`);
    console.log(`  Ahorro total:          ${s.totalSavingsPercent}`);
    console.log("─".repeat(55));
    console.log(`  Costo real pagado:     $${s.totalCostUsd.toFixed(6)} USD`);
    console.log(`  Ahorro estimado:       $${s.estimatedSavingsUsd.toFixed(6)} USD`);
    console.log("═".repeat(55) + "\n");
  }

  reset(): void {
    this.records = [];
  }
}
