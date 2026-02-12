const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'data', 'uptime.db');
const db = new sqlite3.Database(dbPath);

console.log('📦 Database verbonden:', dbPath);

// Tabellen aanmaken
db.serialize(() => {
  // Studenten tabel
  db.run(`
    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE,
      url TEXT,
      github TEXT,
      docs TEXT,
      email TEXT,
      comments TEXT,
      submitted_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `, (err) => {
    if (err) console.error('Fout bij maken students tabel:', err);
    else console.log('✅ students tabel klaar');
  });

  // Checks tabel (status geschiedenis)
  db.run(`
    CREATE TABLE IF NOT EXISTS checks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER,
      status TEXT,
      latency INTEGER,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(student_id) REFERENCES students(id)
    )
  `, (err) => {
    if (err) console.error('Fout bij maken checks tabel:', err);
    else console.log('✅ checks tabel klaar');
  });
});

module.exports = db;
