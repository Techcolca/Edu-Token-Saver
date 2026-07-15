# Configuración de PostgreSQL con pgvector

La caché semántica requiere PostgreSQL con la extensión pgvector. Tienes 3 opciones:

---

## Opción A — Neon.tech (recomendada, gratis)

Neon es una base de datos PostgreSQL en la nube con pgvector incluido. **Plan gratuito permanente.**

1. Ve a [neon.tech](https://neon.tech) y crea una cuenta gratuita
2. Crea un nuevo proyecto (elige la región más cercana a ti)
3. En el dashboard, copia la **Connection string** que se ve así:
   ```
   postgresql://usuario:contraseña@ep-xxxxx.us-east-2.aws.neon.tech/neondb?sslmode=require
   ```
4. Pega esa URL en tu `.env`:
   ```
   DATABASE_URL=postgresql://usuario:contraseña@ep-xxxxx.us-east-2.aws.neon.tech/neondb?sslmode=require
   ```
5. Ejecuta el setup:
   ```bash
   node scripts/run-setup.js
   ```

✅ pgvector ya viene instalado en Neon — no necesitas hacer nada extra.

---

## Opción B — Supabase (gratis con más funciones)

1. Ve a [supabase.com](https://supabase.com) y crea un proyecto gratuito
2. Ve a **Settings** → **Database** → copia la **Connection string**
3. Pégala en `.env` como `DATABASE_URL`
4. En el SQL Editor de Supabase, ejecuta:
   ```sql
   CREATE EXTENSION IF NOT EXISTS vector;
   ```
5. Luego ejecuta: `node scripts/run-setup.js`

---

## Opción C — Railway (si ya lo usas para tu app)

Si ya tienes Railway, agrega un plugin de PostgreSQL:

1. En Railway, abre tu proyecto → **"+ Add"** → **"Database"** → **"PostgreSQL"**
2. Railway crea la DB y te da la variable `DATABASE_URL` automáticamente
3. Para instalar pgvector en Railway:
   ```sql
   -- Ejecuta esto en el Query Editor de Railway
   CREATE EXTENSION IF NOT EXISTS vector;
   ```
4. Ejecuta: `node scripts/run-setup.js`

---

## Opción D — Sin base de datos (SimpleCache)

Si no quieres instalar nada, simplemente **no configures DATABASE_URL** en tu `.env`.

EduTokenSaver usará automáticamente la caché en memoria (SimpleCache):
- ✅ No requiere instalación
- ✅ Funciona inmediatamente
- ❌ Solo guarda preguntas exactamente iguales (no sinónimos)
- ❌ Se pierde al reiniciar el servidor
- Ahorro estimado: ~20-40% (preguntas idénticas repetidas)

---

## Verificar que funciona

Después del setup, ejecuta:

```bash
node -e "
const { Pool } = require('pg');
require('dotenv').config();
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
pool.query(\"SELECT extname FROM pg_extension WHERE extname='vector'\")
  .then(r => {
    console.log(r.rows.length > 0 ? '✅ pgvector instalado' : '❌ pgvector no encontrado');
    pool.end();
  })
  .catch(e => { console.error('❌ Error:', e.message); pool.end(); });
"
```

Si ves `✅ pgvector instalado`, estás listo.
