/**
 * Script de configuración de la base de datos SQLite
 * Ejecutar: node scripts/run-setup-sqlite.js
 *
 * Crea el archivo .db con las tablas y el índice FTS5 necesarios.
 * No requiere instalación adicional — SQLite viene en Node.js a través de better-sqlite3.
 */

require("dotenv").config();
const path = require("path");
const fs = require("fs");

async function setup() {
  const dbPath = process.env.SQLITE_PATH || "./edu_cache.db";

  console.log("🔧 Configurando base de datos SQLite para EduTokenSaver...");
  console.log(`   Archivo: ${path.resolve(dbPath)}\n`);

  // Check better-sqlite3 is available
  let Database;
  try {
    Database = require("better-sqlite3");
  } catch {
    console.error("❌ better-sqlite3 no está instalado");
    console.error("   Instálalo con: npm install better-sqlite3");
    console.error(
      "   O usa la caché en memoria eliminando SQLITE_PATH de tu .env\n"
    );
    process.exit(1);
  }

  const dir = path.dirname(path.resolve(dbPath));
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL");

  try {
    db.exec(`
      CREATE TABLE IF NOT EXISTS edu_cache (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        prompt      TEXT NOT NULL,
        prompt_norm TEXT NOT NULL,
        response    TEXT NOT NULL,
        model       TEXT NOT NULL DEFAULT 'unknown',
        tokens_used INTEGER NOT NULL DEFAULT 0,
        context_key TEXT,
        created_at  TEXT NOT NULL DEFAULT (datetime('now')),
        last_hit_at TEXT NOT NULL DEFAULT (datetime('now')),
        hit_count   INTEGER NOT NULL DEFAULT 0
      )
    `);
    console.log("  ✅ CREATE TABLE edu_cache");

    db.exec(
      "CREATE INDEX IF NOT EXISTS idx_prompt_norm ON edu_cache (prompt_norm)"
    );
    console.log("  ✅ CREATE INDEX idx_prompt_norm");

    db.exec(
      "CREATE INDEX IF NOT EXISTS idx_context_key ON edu_cache (context_key)"
    );
    console.log("  ✅ CREATE INDEX idx_context_key");

    db.exec(`
      CREATE VIRTUAL TABLE IF NOT EXISTS edu_cache_fts
        USING fts5(
          prompt_norm,
          content='edu_cache',
          content_rowid='id',
          tokenize='unicode61 remove_diacritics 2'
        )
    `);
    console.log("  ✅ CREATE VIRTUAL TABLE edu_cache_fts (FTS5)");

    db.exec(`
      CREATE TRIGGER IF NOT EXISTS edu_cache_fts_insert
        AFTER INSERT ON edu_cache BEGIN
          INSERT INTO edu_cache_fts(rowid, prompt_norm)
          VALUES (new.id, new.prompt_norm);
        END
    `);
    db.exec(`
      CREATE TRIGGER IF NOT EXISTS edu_cache_fts_delete
        AFTER DELETE ON edu_cache BEGIN
          INSERT INTO edu_cache_fts(edu_cache_fts, rowid, prompt_norm)
          VALUES ('delete', old.id, old.prompt_norm);
        END
    `);
    db.exec(`
      CREATE TRIGGER IF NOT EXISTS edu_cache_fts_update
        AFTER UPDATE ON edu_cache BEGIN
          INSERT INTO edu_cache_fts(edu_cache_fts, rowid, prompt_norm)
          VALUES ('delete', old.id, old.prompt_norm);
          INSERT INTO edu_cache_fts(rowid, prompt_norm)
          VALUES (new.id, new.prompt_norm);
        END
    `);
    console.log("  ✅ CREATE TRIGGERS FTS5 (insert/update/delete)");

    // Verify FTS5 is available
    db.prepare("SELECT fts5(?1)").get("test");
    console.log("  ✅ FTS5 verificado y funcional");
  } catch (err) {
    if (err.message?.includes("fts5")) {
      console.error("\n❌ FTS5 no está disponible en tu versión de SQLite");
      console.error(
        "   Las tablas básicas se crearon, pero la búsqueda por palabras clave no funcionará"
      );
      console.error(
        "   Actualiza better-sqlite3 o usa PostgreSQL para mejor rendimiento\n"
      );
    } else {
      console.error("\n❌ Error:", err.message);
      process.exit(1);
    }
  } finally {
    db.close();
  }

  console.log("\n✅ SQLite configurado correctamente");
  console.log(`   Archivo creado: ${path.resolve(dbPath)}`);
  console.log(
    "   Ahora agrega SQLITE_PATH=" + dbPath + " a tu .env para activar la caché\n"
  );
}

setup().catch(console.error);
