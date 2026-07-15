-- ─────────────────────────────────────────────────────────────
-- EduTokenSaver — Setup SQLite (sin PostgreSQL, sin pgvector)
-- Opción para quienes no pueden instalar PostgreSQL.
-- Búsqueda exacta de texto: ~20-40% ahorro (solo preguntas idénticas)
-- ─────────────────────────────────────────────────────────────

-- Habilitar FTS5 para búsqueda de texto completo
-- (incluido por defecto en SQLite 3.9+ — casi todas las versiones modernas)

-- 1. Tabla principal de caché (sin vectores, búsqueda exacta normalizada)
CREATE TABLE IF NOT EXISTS edu_cache (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    prompt      TEXT NOT NULL,
    prompt_norm TEXT NOT NULL,              -- versión normalizada para búsqueda exacta
    response    TEXT NOT NULL,
    model       TEXT NOT NULL DEFAULT 'unknown',
    tokens_used INTEGER NOT NULL DEFAULT 0,
    context_key TEXT,
    created_at  TEXT DEFAULT (datetime('now')),
    last_hit_at TEXT DEFAULT (datetime('now')),
    hit_count   INTEGER NOT NULL DEFAULT 0
);

-- 2. Índice por prompt_norm para búsqueda exacta rápida
CREATE INDEX IF NOT EXISTS edu_cache_prompt_idx
    ON edu_cache (prompt_norm);

-- 3. Índice por context_key para filtrado por materia/curso
CREATE INDEX IF NOT EXISTS edu_cache_context_key_idx
    ON edu_cache (context_key);

-- 4. Tabla FTS5 para búsqueda de palabras clave (aproximada)
--    Nota: FTS5 mejora el matching pero no es semántico como pgvector.
--    Dos preguntas con las mismas palabras clave coinciden aunque tengan distinto orden.
CREATE VIRTUAL TABLE IF NOT EXISTS edu_cache_fts USING fts5(
    prompt_norm,
    content='edu_cache',
    content_rowid='id'
);

-- 5. Trigger para mantener sincronizado el índice FTS
CREATE TRIGGER IF NOT EXISTS edu_cache_fts_insert
    AFTER INSERT ON edu_cache BEGIN
        INSERT INTO edu_cache_fts(rowid, prompt_norm)
        VALUES (new.id, new.prompt_norm);
    END;

CREATE TRIGGER IF NOT EXISTS edu_cache_fts_delete
    AFTER DELETE ON edu_cache BEGIN
        INSERT INTO edu_cache_fts(edu_cache_fts, rowid, prompt_norm)
        VALUES ('delete', old.id, old.prompt_norm);
    END;

CREATE TRIGGER IF NOT EXISTS edu_cache_fts_update
    AFTER UPDATE ON edu_cache BEGIN
        INSERT INTO edu_cache_fts(edu_cache_fts, rowid, prompt_norm)
        VALUES ('delete', old.id, old.prompt_norm);
        INSERT INTO edu_cache_fts(rowid, prompt_norm)
        VALUES (new.id, new.prompt_norm);
    END;

-- ─────────────────────────────────────────────────────────────
-- CONSULTAS ÚTILES (para monitoreo con SQLite)
-- ─────────────────────────────────────────────────────────────

-- Ver estadísticas del caché:
-- SELECT
--     COUNT(*) AS total_entradas,
--     SUM(hit_count) AS total_hits,
--     SUM(tokens_used * hit_count) AS tokens_ahorrados
-- FROM edu_cache;

-- Ver las preguntas más frecuentes (top 10):
-- SELECT prompt, hit_count, tokens_used, last_hit_at
-- FROM edu_cache
-- ORDER BY hit_count DESC
-- LIMIT 10;

-- Búsqueda FTS (palabras clave):
-- SELECT e.id, e.prompt, e.response, fts.rank
-- FROM edu_cache_fts fts
-- JOIN edu_cache e ON e.id = fts.rowid
-- WHERE edu_cache_fts MATCH 'fotosintesis'
-- ORDER BY fts.rank
-- LIMIT 5;

-- Limpiar entradas antiguas (más de 30 días):
-- DELETE FROM edu_cache
-- WHERE datetime(last_hit_at) < datetime('now', '-30 days');
