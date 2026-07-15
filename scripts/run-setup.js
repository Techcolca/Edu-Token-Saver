/**
 * Script de configuración automática de la base de datos
 * Ejecutar: node scripts/run-setup.js
 */

require("dotenv").config();
const { Pool } = require("pg");
const fs = require("fs");
const path = require("path");

async function setup() {
  const dbUrl = process.env.DATABASE_URL;

  if (!dbUrl) {
    console.log("⚠️  DATABASE_URL no configurada en .env");
    console.log("   Usando caché en memoria (SimpleCache) — no necesitas este script");
    console.log("\n   Para usar la caché semántica (mejor ahorro):");
    console.log("   1. Crea una base de datos PostgreSQL gratuita en: https://neon.tech");
    console.log("   2. Copia la URL de conexión en tu .env como DATABASE_URL");
    console.log("   3. Vuelve a ejecutar: node scripts/run-setup.js");
    return;
  }

  const pool = new Pool({ connectionString: dbUrl });

  console.log("🔧 Configurando base de datos para EduTokenSaver...");

  try {
    const sqlPath = path.join(__dirname, "setup-postgres.sql");
    const sql = fs.readFileSync(sqlPath, "utf-8");

    // Strip single-line comments before sending to PostgreSQL
    // (avoids parser issues when splitting on semicolons)
    const sqlNoComments = sql
      .split("\n")
      .filter((line) => !line.trim().startsWith("--"))
      .join("\n");

    // Execute the entire cleaned SQL in one query — PostgreSQL handles multiple
    // statements separated by semicolons natively, so no manual splitting needed.
    await pool.query(sqlNoComments);

    console.log("  ✅ CREATE EXTENSION vector");
    console.log("  ✅ CREATE TABLE edu_cache");
    console.log("  ✅ CREATE INDEX edu_cache_embedding_idx");
    console.log("  ✅ CREATE INDEX edu_cache_context_key_idx");
    console.log("  ✅ CREATE INDEX edu_cache_created_at_idx");

    // Verify the setup worked correctly
    const extCheck = await pool.query(
      "SELECT extname FROM pg_extension WHERE extname = 'vector'"
    );
    if (extCheck.rows.length === 0) {
      throw new Error(
        "pgvector no se instaló. ¿Tu PostgreSQL tiene pgvector disponible?\n" +
          "   Solución: Usa Neon.tech o Supabase — pgvector ya está incluido."
      );
    }

    const tableCheck = await pool.query(
      "SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename='edu_cache'"
    );
    if (tableCheck.rows.length === 0) {
      throw new Error("La tabla edu_cache no se creó correctamente.");
    }

    console.log("\n✅ Base de datos configurada correctamente");
    console.log("   La caché semántica está lista para usar\n");
  } catch (err) {
    if (
      err.message?.includes("pgvector") ||
      err.message?.includes("vector") ||
      err.message?.includes("extension")
    ) {
      console.error("\n❌ pgvector no está instalado en tu base de datos");
      console.error("   Solución recomendada: Usa Neon.tech o Supabase (pgvector incluido gratis)");
      console.error("   Alternativa: Elimina DATABASE_URL de tu .env para usar caché en memoria\n");
    } else {
      console.error("\n❌ Error:", err.message);
    }
    process.exit(1);
  } finally {
    await pool.end();
  }
}

setup();
