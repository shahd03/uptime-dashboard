const db = require('./database');

const students = [
  {
    name: 'Shahd',
    url: 'https://toledo.kuleuven.be',
    github: 'x',
    docs: 'x',
    email: 'shahd.abuzubaida@student.vives.be',
    comments: 'hey!'
  }
];

console.log('🌱 Studenten toevoegen aan database...');

let successCount = 0;

students.forEach(student => {
  db.run(
    'INSERT OR IGNORE INTO students (name, url, github, docs, email, comments) VALUES (?, ?, ?, ?, ?, ?)',
    [student.name, student.url, student.github, student.docs, student.email, student.comments],
    function(err) {
      if (err) {
        console.error(`❌ Fout bij ${student.name}:`, err.message);
      } else if (this.changes > 0) {
        console.log(`✅ Toegevoegd: ${student.name}`);
        successCount++;
      } else {
        console.log(`ℹ️ Bestaat al: ${student.name}`);
      }
      
      // Als alle studenten verwerkt zijn
      if (++successCount >= students.length) {
        console.log('\n🎉 Klaar! Database is gevuld.');
        db.close();
      }
    }
  );
});

// Sluit database na 2 seconden (fallback)
setTimeout(() => {
  db.close();
}, 2000);
