/**
 * Ejemplo: Tutor Virtual con caché SQLite (sin PostgreSQL)
 *
 * Ideal para educadores que:
 * - No tienen acceso a PostgreSQL
 * - Quieren persistencia entre sesiones (a diferencia de la caché en memoria)
 * - Solo tienen GROQ_API_KEY (gratuita)
 *
 * El caché SQLite usa FTS5 para búsqueda por palabras clave.
 * Preguntas con las mismas palabras clave se responden del caché.
 *
 * Ejemplo:
 *   "¿Qué es la fotosíntesis?" → guarda en DB
 *   "Explica fotosíntesis" → coincide por "fotosintesis" → del caché ✅
 *
 * Cómo configurar:
 *   1. Agrega en tu .env:  SQLITE_PATH=./edu_cache.db
 *   2. Corre el setup:     npm run setup:sqlite
 *   3. Ejecuta el ejemplo: npm run example:sqlite
 */

import "dotenv/config";
import { createEduAI } from "../src/index";

async function main() {
  // Con SQLITE_PATH en .env, EduAI activa SqliteCache automáticamente
  const ai = createEduAI();

  const preguntas = [
    "¿Qué es la fotosíntesis?",
    "Explica la fotosíntesis",                  // Coincide por "fotosintesis" → caché
    "¿Qué es la mitosis celular?",
    "¿Cómo funciona la mitosis?",               // Coincide por "mitosis" → caché
    "¿Cuál es la diferencia entre mitosis y meiosis?",
    "¿Qué proceso usa la planta para hacer fotosíntesis?", // Coincide por "fotosintesis"
    "¿Qué es el ADN?",
    "¿Para qué sirve el ADN?",                  // Coincide por "adn" → caché
  ];

  console.log("\n🎓 EduTokenSaver — Tutor con caché SQLite (persistente)");
  console.log("─".repeat(60));
  console.log(
    "   El caché sobrevive reinicios del servidor — las respuestas\n" +
    "   se guardan en un archivo .db local.\n"
  );

  for (const pregunta of preguntas) {
    console.log(`\n❓ "${pregunta}"`);

    const respuesta = await ai.ask(pregunta, {
      systemPrompt:
        "Eres un tutor de biología para estudiantes de secundaria. " +
        "Da respuestas claras en máximo 2 párrafos.",
      contextKey: "biologia",
    });

    console.log(`📚 ${respuesta.substring(0, 180)}...`);
    await new Promise((r) => setTimeout(r, 300));
  }

  ai.printSavings();

  const cacheStats = await ai.getCacheStats();
  if (cacheStats && "dbSizeBytes" in cacheStats) {
    console.log(
      `\n   💾 Archivo SQLite: ${((cacheStats as any).dbSizeBytes / 1024).toFixed(1)} KB`
    );
    console.log(`   📦 Entradas guardadas: ${cacheStats.totalEntries}`);
    console.log(
      "\n   ✅ Las respuestas están guardadas en disco — la próxima vez\n" +
      "   que corras el tutor, serán aún más rápidas."
    );
  }
}

main().catch(console.error);
