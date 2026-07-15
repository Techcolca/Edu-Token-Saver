/**
 * Ejemplo: Tutor multi-turno con EduTokenSaver
 *
 * Demuestra las 5 mejoras de la versión 2:
 *   1. Sesión de chat multi-turno (ChatSession)
 *   2. contextKey funciona en SimpleCache
 *   3. SemanticCache usa HNSW (más rápido)
 *   4. expiredFilter con parámetros SQL seguros
 *   5. embeddingFn personalizada (sin OpenAI)
 *
 * Ejecutar:
 *   npx tsx examples/multi-turno.ts
 */

import { createEduAI } from "../src/index";

async function main() {
  // ── Opción A: Configuración mínima (solo Groq, caché en memoria) ──────────
  const ai = createEduAI({
    groqApiKey: process.env.GROQ_API_KEY,
    // Sin DATABASE_URL ni SQLITE_PATH → usa SimpleCache en memoria
    // contextKey ahora funciona correctamente en SimpleCache (mejora 2)
  });

  // ── Crear una sesión de tutor (mejora 1: multi-turno) ─────────────────────
  const sesionBiologia = ai.createSession({
    contextKey: "biologia-grado10",
    systemPrompt:
      "Eres un tutor de biología para estudiantes de 10° grado. " +
      "Explica de forma clara y usa ejemplos cotidianos. " +
      "Recuerda lo que el alumno ya preguntó antes.",
    maxHistoryTurns: 8,
  });

  console.log("═══════════════════════════════════════════════════════");
  console.log("  Tutor de Biología — Sesión Multi-turno");
  console.log("═══════════════════════════════════════════════════════\n");

  // Primer turno
  const r1 = await sesionBiologia.chat("¿Qué es la fotosíntesis?");
  console.log("🎓 Tutor:", r1.substring(0, 150), "...\n");

  // Segundo turno — el tutor recuerda que ya habló de fotosíntesis
  const r2 = await sesionBiologia.chat(
    "¿Y cómo se diferencia de la respiración celular?"
  );
  console.log("🎓 Tutor:", r2.substring(0, 150), "...\n");

  // Tercer turno
  const r3 = await sesionBiologia.chat("Dame un ejemplo de cada proceso");
  console.log("🎓 Tutor:", r3.substring(0, 150), "...\n");

  // Si algún alumno pregunta lo mismo de nuevo → sale del caché (mejora 2)
  const r4 = await sesionBiologia.chat("¿Qué es la fotosíntesis?");
  console.log("🎓 Tutor (desde caché):", r4.substring(0, 150), "...\n");

  // Imprimir historial completo
  sesionBiologia.printHistory();

  // ── Contextos separados — no se mezclan (mejora 2: contextKey en SimpleCache) ──
  const sesionFisica = ai.createSession({
    contextKey: "fisica-grado11",
    systemPrompt: "Eres un tutor de física para estudiantes de 11° grado.",
  });

  await sesionFisica.chat("¿Qué es la velocidad?");
  // Esta respuesta NO se mezcla con las de biología gracias a contextKey

  // ── Resumen de ahorros ───────────────────────────────────────────────────
  ai.printSavings();

  await ai.close();
}

main().catch(console.error);
