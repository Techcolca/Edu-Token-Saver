# Configuración de SQLite (sin PostgreSQL)

SQLite es la opción más sencilla para persistir el caché sin instalar una base de datos externa.

## ¿Cuándo usar SQLite?

| Situación | Recomendación |
|---|---|
| Tienes PostgreSQL + OpenAI API key | Usa **SemanticCache** (pgvector) — mejor ahorro |
| No tienes PostgreSQL pero quieres persistencia | Usa **SqliteCache** ← esta guía |
| Solo quieres probar rápido | Usa caché en memoria (sin configurar nada) |

## Ahorro estimado con SQLite

- **~35-45% ahorro** — cuando los estudiantes hacen preguntas con las mismas palabras clave
- **~15-25% ahorro** — preguntas con vocabulario muy diferente
- El caché persiste entre reinicios del servidor (a diferencia de la caché en memoria)

## Instalación

### Paso 1 — Instala better-sqlite3

```bash
cd edu-token-saver
npm install better-sqlite3
```

### Paso 2 — Configura tu .env

Abre `.env` (o crea uno desde `.env.example`) y agrega:

```env
SQLITE_PATH=./edu_cache.db
```

Asegúrate de que **NO tengas `DATABASE_URL`** configurada (o comenta esa línea), ya que PostgreSQL tiene prioridad.

### Paso 3 — Inicializa la base de datos

```bash
npm run setup:sqlite
```

Verás algo como:

```
🔧 Configurando base de datos SQLite para EduTokenSaver...
   Archivo: /ruta/a/edu_cache.db

  ✅ CREATE TABLE edu_cache
  ✅ CREATE INDEX idx_prompt_norm
  ✅ CREATE INDEX idx_context_key
  ✅ CREATE VIRTUAL TABLE edu_cache_fts (FTS5)
  ✅ CREATE TRIGGERS FTS5 (insert/update/delete)
  ✅ FTS5 verificado y funcional

✅ SQLite configurado correctamente
```

### Paso 4 — Prueba el ejemplo

```bash
npm run example:sqlite
```

---

## ¿Cómo funciona la búsqueda en SQLite?

SQLite no tiene vectores matemáticos como pgvector, pero usa **FTS5** (Full-Text Search):

```
Pregunta: "¿Qué es la fotosíntesis?"
Palabras clave normalizadas: "que es la fotosintesis"

Nueva pregunta: "Explica el proceso de fotosíntesis en las plantas"
Palabras clave: "explica proceso fotosintesis plantas"

Coincidencia: "fotosintesis" aparece en ambas → Hit del caché ✅
```

### Tipos de coincidencia

| Tipo | Descripción | Precisión |
|---|---|---|
| `exact` | La pregunta normalizada es idéntica | 100% |
| `keyword` | Al menos una palabra clave coincide | Variable |

---

## Mantenimiento del caché

### Ver estadísticas

```typescript
const ai = createEduAI();
const stats = await ai.getCacheStats();
console.log(stats);
// { totalEntries: 150, totalHits: 423, tokensSaved: 310500, dbSizeBytes: 245760 }
```

### Limpiar entradas expiradas

```bash
npm run cache:cleanup
```

Elimina entradas que no han sido consultadas en `CACHE_TTL_DAYS` días y compacta el archivo.

### Inspeccionar manualmente con SQLite CLI

```bash
sqlite3 edu_cache.db

# Ver todas las entradas
.mode table
SELECT id, substr(prompt, 1, 50) as pregunta, hit_count, tokens_used FROM edu_cache;

# Estadísticas de ahorro
SELECT COUNT(*) as entradas, SUM(hit_count) as hits, SUM(tokens_used * hit_count) as tokens_ahorrados FROM edu_cache;

# Buscar por palabras clave
SELECT prompt, hit_count FROM edu_cache WHERE prompt_norm LIKE '%fotosintesis%';
```

---

## Limitaciones de SQLite vs SemanticCache

| Característica | SQLite | SemanticCache (pgvector) |
|---|---|---|
| Instalación | `npm install better-sqlite3` | PostgreSQL + pgvector |
| Entiende sinónimos | ❌ No | ✅ Sí |
| Entiende parafraseo | Parcial (palabras clave) | ✅ Sí |
| Persistencia | ✅ Sí | ✅ Sí |
| Costo adicional | $0 | $0 (Neon/Supabase gratis) |
| Ahorro estimado | ~30-45% | ~60-70% |

**Recomendación:** Empieza con SQLite. Si tienes GROQ_API_KEY y quieres mayor ahorro, agrega después OPENAI_API_KEY + DATABASE_URL para la caché semántica completa.
