const { ensureDatabase } = require('../db');

(async () => {
  try {
    await ensureDatabase();
    console.log('SQLite database initialized successfully.');
  } catch (error) {
    console.error('Database migration failed:', error);
    process.exit(1);
  }
})();
