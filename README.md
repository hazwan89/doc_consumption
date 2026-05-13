# doclist_embedding

A full-stack RAG prototype for Markdown documents with React + Vite + Tailwind, Node.js + Express, and SQLite.

## Features

- Upload `.md` files up to 100MB.
- Parse markdown into chunks and store embeddings.
- RAG chat interface with retrieval and external LLM integration.
- Local settings stored in IndexedDB.
- Docker Compose ready for backend + SQLite.

## Setup

1. Clone the repo

```bash
git clone https://github.com/YourUsername/doclist_embedding.git
cd doclist_embedding
```

2. Install dependencies

```bash
npm install
npm --prefix frontend install
npm --prefix backend install
```

3. Copy environment variables

```bash
cp .env.example .env
```

4. Start dev servers

```bash
npm --prefix backend start
npm --prefix frontend run dev
```

5. Or start backend + SQLite with Docker Compose

```bash
docker-compose up --build
```

## Project Structure

- `frontend/` — React + Vite + Tailwind app
- `backend/` — Express API with upload, chat, and SQLite storage
- `uploads/` — Markdown upload storage
- `db/` — SQLite schema and migration files
- `.github/workflows/ci.yml` — CI run `npm test`

## Environment

Use `.env` for the following values:

- `EXTERNAL_API_URL` — URL of your external embedding + LLM API
- `EXTERNAL_API_KEY` — API key for the external service
- `PORT` — backend port (default `4000`)
- `DB_PATH` — path to the SQLite DB file
- `UPLOAD_DIR` — upload directory path

## Notes

- The backend includes a local SQLite fallback for vector retrieval by storing embeddings as JSON and computing cosine similarity.
- `db/schema.sql` contains the SQLite schema and settings table.
