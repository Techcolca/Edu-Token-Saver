# Despliegue en Producción

Guía para correr EduTokenSaver en un servidor real (no solo en tu computadora local).

---

## Opción A — Railway (recomendada, gratis para proyectos pequeños)

Railway es la plataforma más fácil para desplegar Node.js con PostgreSQL incluido.

### 1. Crea una cuenta en Railway

Ve a [railway.app](https://railway.app) y regístrate con GitHub.

### 2. Despliega desde GitHub

1. En Railway, haz clic en **"New Project"**
2. Selecciona **"Deploy from GitHub repo"**
3. Elige tu repositorio `edu-token-saver`
4. Railway detecta Node.js automáticamente

### 3. Agrega PostgreSQL con pgvector

1. En tu proyecto de Railway, haz clic en **"+ Add"** → **"Database"** → **"PostgreSQL"**
2. Railway crea la BD y te da `DATABASE_URL` automáticamente
3. En el Query Editor de Railway, ejecuta:
   ```sql
   CREATE EXTENSION IF NOT EXISTS vector;
   ```
4. En las variables de entorno de Railway, agrega:
   ```
   GROQ_API_KEY=gsk_...
   OPENAI_API_KEY=sk-...  (opcional)
   SIMILARITY_THRESHOLD=0.88
   CACHE_TTL_DAYS=30
   ```

### 4. Script de inicio

Railway ejecuta el comando de `package.json`. Asegúrate de tener en `scripts`:

```json
"start": "node dist/index.js",
"build": "tsc"
```

Railway correrá `npm run build && npm start` automáticamente.

---

## Opción B — Render (gratis con limitaciones)

[Render.com](https://render.com) ofrece plan gratuito para Node.js.

1. Crea cuenta en Render
2. **New** → **Web Service** → conecta tu repo de GitHub
3. Configura:
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `node dist/index.js`
4. Agrega las variables de entorno en el panel de Render
5. Para la base de datos: Render ofrece PostgreSQL gratis (90 días), luego usa Neon.tech

---

## Opción C — VPS propio (Digital Ocean, Hetzner, etc.)

Para instituciones con servidor propio:

```bash
# 1. Instala Node.js 18+
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# 2. Clona el repositorio
git clone https://github.com/TU_USUARIO/edu-token-saver.git
cd edu-token-saver

# 3. Instala dependencias y compila
npm install
npm run build

# 4. Configura variables de entorno
cp .env.example .env
nano .env  # Edita con tus API keys

# 5. Instala pgvector en PostgreSQL
sudo apt install postgresql-15-pgvector

# 6. Configura la base de datos
node scripts/run-setup.js

# 7. Corre con PM2 (mantenimiento automático)
npm install -g pm2
pm2 start dist/index.js --name edu-token-saver
pm2 startup  # Para que arranque al reiniciar el servidor
pm2 save
```

---

## Variables de entorno en producción

| Variable | Requerida | Descripción |
|---|---|---|
| `GROQ_API_KEY` | Sí (o OpenAI) | API key gratuita de Groq |
| `OPENAI_API_KEY` | Opcional | Para calidad máxima y embeddings |
| `DATABASE_URL` | Recomendada | PostgreSQL con pgvector |
| `SIMILARITY_THRESHOLD` | No | Default: 0.88 |
| `CACHE_TTL_DAYS` | No | Default: 30 días |
| `NODE_ENV` | Sí | Siempre `production` en el servidor |

---

## Monitoreo en producción

Ver estadísticas del caché en tiempo real:

```sql
-- En tu consola de PostgreSQL
SELECT
    COUNT(*) AS entradas,
    SUM(hit_count) AS hits_totales,
    ROUND(SUM(tokens_used * hit_count)::numeric / 1000000, 2) AS millones_tokens_ahorrados,
    ROUND(SUM(tokens_used * hit_count) * 0.00000015, 4) AS usd_ahorrados
FROM edu_cache;
```

---

## Costos estimados en producción

| Plan | Costo mensual | Capacidad |
|---|---|---|
| Railway + Neon free | **$0** | ~500 estudiantes |
| Railway + Neon pro | ~$5/mes | ~5,000 estudiantes |
| Railway + Railway DB | ~$10/mes | ~10,000 estudiantes |
| VPS Hetzner CX21 | ~$6/mes | Sin límite (auto-gestionado) |
