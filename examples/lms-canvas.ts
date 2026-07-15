/**
 * Ejemplo: Tutor IA conectado a Canvas LMS
 *
 * Requiere:
 *   CANVAS_BASE_URL=https://canvas.instructure.com
 *   CANVAS_ACCESS_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
 *   GROQ_API_KEY=gsk_...  (o OPENAI_API_KEY)
 *
 * Obtén tu token:
 *   Canvas → Account → Settings → + New Access Token
 *
 * Ejecutar:
 *   npx tsx examples/lms-canvas.ts
 *
 * Guía completa: docs/lms-integration.md
 */

import "dotenv/config";
import { createEduAI } from "../src/index";
import { CanvasAdapter } from "../src/lms/CanvasAdapter";

async function main() {
  const baseUrl = process.env.CANVAS_BASE_URL;
  const accessToken = process.env.CANVAS_ACCESS_TOKEN;

  if (!baseUrl || !accessToken) {
    console.error(
      "❌ Faltan variables de entorno. Agrega a tu .env:\n" +
      "   CANVAS_BASE_URL=https://canvas.instructure.com\n" +
      "   CANVAS_ACCESS_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
    );
    process.exit(1);
  }

  // ── 1. Conectar a Canvas ──────────────────────────────────────────────────
  console.log("🔗 Conectando a Canvas...");
  const canvas = new CanvasAdapter({ baseUrl, accessToken, lang: "es" });

  const test = await canvas.testConnection();
  console.log(test.message);
  if (!test.ok) process.exit(1);

  // ── 2. Listar cursos ──────────────────────────────────────────────────────
  console.log("\n📚 Tus cursos en Canvas:");
  const cursos = await canvas.listCourses();
  cursos.slice(0, 5).forEach((c) => console.log(`   [${c.id}] ${c.name}`));

  if (cursos.length === 0) {
    console.log("   (sin cursos — verifica que el token tiene acceso de instructor)");
    process.exit(0);
  }

  // Usa el primer curso para la demostración
  const courseId = cursos[0].id;
  console.log(`\n🎯 Usando curso: [${courseId}] ${cursos[0].name}`);

  // ── 3. Obtener contexto completo del curso ────────────────────────────────
  console.log("📥 Descargando módulos, páginas y tareas desde Canvas...");
  const context = await canvas.getCourseContext(courseId);
  console.log(`✅ Contexto listo — ${context.course.topics.length} secciones encontradas`);
  context.course.topics.forEach((t) =>
    console.log(`   📁 ${t.name} (${t.resources.length} recursos)`)
  );

  // ── 4. Crear tutor IA ─────────────────────────────────────────────────────
  const ai = createEduAI({
    groqApiKey: process.env.GROQ_API_KEY,
    openaiApiKey: process.env.OPENAI_API_KEY,
    databaseUrl: process.env.DATABASE_URL,
    sqlitePath: process.env.SQLITE_PATH,
  });

  console.log("\n════════════════════════════════════════════════════════");
  console.log(`  Tutor IA — ${context.course.name}`);
  console.log("════════════════════════════════════════════════════════");

  // ── 5. Chat multi-turno basado en el contenido real del curso ─────────────
  const session = ai.createSession({
    contextKey: context.contextKey,      // "canvas-course-XXXXXX"
    systemPrompt: context.systemPrompt, // contenido real de Canvas
    maxHistoryTurns: 8,
  });

  const preguntas = [
    "¿Cuáles son los módulos de este curso?",
    "¿Qué tareas tengo que entregar?",
    "¿Cuáles son los módulos de este curso?", // repetida → del caché ✅
  ];

  for (const p of preguntas) {
    console.log(`\n👤 ${p}`);
    const r = await session.chat(p);
    console.log(`🤖 ${r.substring(0, 300)}...`);
  }

  session.printHistory();

  // ── 6. Pregunta directa sin sesión ────────────────────────────────────────
  const resp = await ai.ask("Resume los objetivos del curso en 3 puntos", {
    systemPrompt: context.systemPrompt,
    contextKey: context.contextKey,
  });
  console.log("\n📋 Resumen del curso:");
  console.log(resp.substring(0, 400));

  ai.printSavings();
  await ai.close();
}

main().catch(console.error);
