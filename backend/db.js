const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const DB_PATH = path.resolve(process.env.DB_PATH || path.join(__dirname, '../db/doclist.db'));
const SCHEMA_PATH = path.resolve(__dirname, '../db/schema.sql');

function openDatabase() {
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  return new sqlite3.Database(DB_PATH);
}

function runQuery(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) return reject(err);
      resolve(this);
    });
  });
}

function getAll(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) return reject(err);
      resolve(rows);
    });
  });
}

function getOne(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) return reject(err);
      resolve(row);
    });
  });
}

async function ensureDatabase() {
  const db = openDatabase();
  const schema = fs.readFileSync(SCHEMA_PATH, 'utf-8');

  return new Promise((resolve, reject) => {
    db.exec(schema, (err) => {
      if (err) return reject(err);
      resolve(db);
    });
  });
}

async function saveDocumentChunks(fileName, chunks) {
  const db = openDatabase();

  await new Promise((resolve, reject) => {
    db.serialize(() => {
      const stmt = db.prepare(`INSERT INTO documents (id, file_name, chunk_text, embedding) VALUES (?, ?, ?, ?)`);
      for (const chunk of chunks) {
        stmt.run(`${fileName}-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`, fileName, chunk.chunk_text, JSON.stringify(chunk.embedding));
      }
      stmt.finalize((err) => {
        if (err) return reject(err);
        resolve();
      });
    });
  });

  db.close();
}

async function getAllDocumentChunks() {
  const db = openDatabase();
  const rows = await getAll(db, `SELECT id, file_name, chunk_text, embedding FROM documents ORDER BY created_at DESC`);
  db.close();
  return rows;
}

async function fetchSetting(key) {
  const db = openDatabase();
  const row = await getOne(db, `SELECT value FROM settings WHERE id = ?`, [key]);
  db.close();
  return row ? row.value : null;
}

async function saveSetting(key, value) {
  const db = openDatabase();
  await runQuery(db, `INSERT INTO settings (id, value) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET value = excluded.value`, [key, value]);
  db.close();
}

module.exports = {
  ensureDatabase,
  saveDocumentChunks,
  getAllDocumentChunks,
  fetchSetting,
  saveSetting
};
