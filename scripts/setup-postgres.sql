-- ─────────────────────────────────────────────────────────────
-- EduTokenSaver — Setup PostgreSQL con pgvector
-- Ejecutar UNA sola vez en tu base de datos PostgreSQL
-- ─────────────────────────────────────────────────────────────

-- 1. Habilitar la extensión pgvector (requiere PostgreSQL 14+ con pgvector instalado)
--    En Supabase, Railway, Neon: ya viene instalado — solo ejecuta este comando.
CREATE EXTENSION IF NOT EXISTS vector;

-- 2. Tabla principal de caché semántica
CREATE TABLE IF NOT EXISTS edu_cache (
    id          SERIAL PRIMARY KEY,
    prompt      TEXT NOT NULL,
    response    TEXT NOT NULL,
    embedding   vector(1536),           -- OpenAI text-embedding-3-small
    model       TEXT NOT NULL DEFAULT 'unknown',
    tokens_used INTEGER NOT NULL DEFAULT 0,
    context_key TEXT,                   -- Para separar cachés por materia/curso
    created_at  TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    last_hit_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    hit_count   INTEGER NOT NULL DEFAULT 0
);

-- 3. Índice vectorial para búsqueda semántica rápida (cosine similarity)
--    ivfflat es el mejor para tablas <1M filas
CREATE INDEX IF NOT EXISTS edu_cache_embedding_idx
    ON edu_cache USING ivfflat (embedding vector_cosine_ops)
    WITH (lists = 100);

-- 4. Índice por context_key para filtrado por materia/curso
CREATE INDEX IF NOT EXISTS edu_cache_context_key_idx
    ON edu_cache (context_key);

-- 5. Índice por fecha para limpiar entradas viejas fácilmente
CREATE INDEX IF NOT EXISTS edu_cache_created_at_idx
    ON edu_cache (created_at);

-- ─────────────────────────────────────────────────────────────
-- CONSULTAS ÚTILES (para monitoreo)
-- ─────────────────────────────────────────────────────────────

-- Ver estadísticas del caché:
-- SELECT
--     COUNT(*) AS total_entradas,
--     SUM(hit_count) AS total_hits,
--     SUM(tokens_used * hit_count) AS tokens_ahorrados,
--     ROUND(AVG(tokens_used)) AS tokens_prom_por_respuesta
-- FROM edu_cache;

-- Ver las preguntas más frecuentes (top 10):
-- SELECT prompt, hit_count, tokens_used, last_hit_at
-- FROM edu_cache
-- ORDER BY hit_count DESC
-- LIMIT 10;

-- Limpiar entradas antiguas (más de 30 días sin ser consultadas):
-- DELETE FROM edu_cache
-- WHERE last_hit_at < NOW() - INTERVAL '30 days';

-- Ver ahorro por context_key (materia/curso):
-- SELECT
--     COALESCE(context_key, 'sin_contexto') AS materia,
--     COUNT(*) AS entradas,
--     SUM(hit_count) AS hits,
--     SUM(tokens_used * hit_count) AS tokens_ahorrados
-- FROM edu_cache
-- GROUP BY context_key
-- ORDER BY tokens_ahorrados DESC;
