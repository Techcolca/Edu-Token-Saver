/**
 * Ejemplo: Tutor IA conectado a Moodle
 *
 * Requiere:
 *   MOODLE_BASE_URL=https://moodle.miescuela.edu
 *   MOODLE_WS_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
 *   GROQ_API_KEY=gsk_...  (o OPENAI_API_KEY)
 *
 * Ejecutar:
 *   npx tsx examples/lms-moodle.ts
 *
 * Guía completa: docs/lms-integration.md
 */

import "dotenv/config";
import { createEduAI } from "../src/index";
import { MoodleAdapter } from "../src/lms/MoodleAdapter";

async function main() {
  const baseUrl = process.env.MOODLE_BASE_URL;
  const wsToken = process.env.MOODLE_WS_TOKEN;

  if (!baseUrl || !wsToken) {
    console.error(
      "❌ Faltan variables de entorno. Agrega a tu .env:\n" +
      "   MOODLE_BASE_URL=https://moodle.miescuela.edu\n" +
      "   MOODLE_WS_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
    );
    process.exit(1);
  }

  // ── 1. Conectar a Moodle ──────────────────────────────────────────────────
  console.log("🔗 Conectando a Moodle...");
  const moodle = new MoodleAdapter({ baseUrl, wsToken, lang: "es" });

  const test = await moodle.testConnection();
  console.log(test.message);
  if (!test.ok) process.exit(1);

  // ── 2. Listar cursos disponibles ──────────────────────────────────────────
  console.log("\n📚 Cursos disponibles:");
  const cursos = await moodle.listCourses();
  cursos.slice(0, 5).forEach((c) => console.log(`   [${c.id}] ${c.name}`));

  if (cursos.length === 0) {
    console.log("   (sin cursos disponibles — verifica los permisos del token)");
    process.exit(0);
  }

  // Usa el primer curso disponible como demostración
  const courseId = cursos[0].id;
  console.log(`\n🎯 Usando curso: [${courseId}] ${cursos[0].name}`);

  // ── 3. Obtener contexto del curso ─────────────────────────────────────────
  console.log("📥 Descargando contenido del curso desde Moodle...");
  const context = await moodle.getCourseContext(courseId);
  console.log(`✅ Contexto listo — ${context.course.topics.length} temas encontrados`);

  // ── 4. Crear tutor IA con caché por curso ─────────────────────────────────
  const ai = createEduAI({
    groqApiKey: process.env.GROQ_API_KEY,
    openaiApiKey: process.env.OPENAI_API_KEY,
    databaseUrl: process.env.DATABASE_URL,
    sqlitePath: process.env.SQLITE_PATH,
    // contextKey automático por curso → preguntas de distintos cursos no se mezclan
  });

  console.log("\n════════════════════════════════════════════════════════");
  console.log(`  Tutor IA — ${context.course.name}`);
  console.log("════════════════════════════════════════════════════════");

  // ── 5. Preguntas de ejemplo ───────────────────────────────────────────────
  const preguntas = [
    "¿Cuáles son los temas principales de este curso?",
    "¿Qué actividades hay disponibles?",
    "¿Cuáles son los temas principales de este curso?", // repetida → del caché ✅
  ];

  for (const pregunta of preguntas) {
    console.log(`\n👤 Estudiante: ${pregunta}`);
    const respuesta = await ai.ask(pregunta, {
      systemPrompt: context.systemPrompt,
      contextKey: context.contextKey,
    });
    console.log(`🤖 Tutor: ${respuesta.substring(0, 300)}...\n`);
  }

  // ── 6. Sesión multi-turno ─────────────────────────────────────────────────
  console.log("\n--- Sesión multi-turno ---\n");
  const session = ai.createSession({
    contextKey: context.contextKey,
    systemPrompt: context.systemPrompt,
    maxHistoryTurns: 6,
  });

  await session.chat("Hola, ¿qué aprenderé en este curso?");
  await session.chat("¿Cuál es la primera actividad que debo hacer?");

  // ── 7. Reporte de ahorro ──────────────────────────────────────────────────
  ai.printSavings();
  await ai.close();
}

main().catch(console.error);
