/**
 * Limpieza del caché SQLite — elimina entradas expiradas y compacta el archivo
 * Ejecutar manualmente o como tarea programada (cron): node scripts/sqlite-cleanup.js
 */

require("dotenv").config();

async function cleanup() {
  const dbPath = process.env.SQLITE_PATH || "./edu_cache.db";
  const ttlDays = parseInt(process.env.CACHE_TTL_DAYS || "30");

  let Database;
  try {
    Database = require("better-sqlite3");
  } catch {
    console.error("❌ better-sqlite3 no instalado: npm install better-sqlite3");
    process.exit(1);
  }

  const fs = require("fs");
  if (!fs.existsSync(dbPath)) {
    console.log("ℹ️  No existe el archivo SQLite aún:", dbPath);
    return;
  }

  const db = new Database(dbPath);

  const before = fs.statSync(dbPath).size;

  const result = db
    .prepare(
      `DELETE FROM edu_cache
       WHERE datetime(last_hit_at) < datetime('now', '-${ttlDays} days')`
    )
    .run();

  db.exec("VACUUM");

  const after = fs.statSync(dbPath).size;
  db.close();

  console.log(`✅ Limpieza completada:`);
  console.log(`   Entradas eliminadas: ${result.changes}`);
  console.log(
    `   Tamaño antes: ${(before / 1024).toFixed(1)} KB → después: ${(after / 1024).toFixed(1)} KB`
  );
}

cleanup().catch(console.error);
