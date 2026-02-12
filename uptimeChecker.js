const db = require('./database');
const axios = require('axios');

async function checkWebsite(url) {
  try {
    const start = Date.now();
    const response = await axios.get(url, { 
      timeout: 10000,
      validateStatus: false // accepteer alle status codes
    });
    const latency = Date.now() - start;
    
    // Beschouw alles behalve 5xx errors als online
    const isOnline = response.status < 500;
    
    return { 
      status: isOnline ? 'online' : 'offline', 
      latency: isOnline ? latency : null 
    };
  } catch (error) {
    console.log(`  ❌ Fout bij ${url}:`, error.message);
    return { status: 'offline', latency: null };
  }
}

async function checkAllStudents() {
  console.log('\n🔍 Uptime check gestart:', new Date().toLocaleString('nl-BE'));
  
  db.all('SELECT id, name, url FROM students', async (err, students) => {
    if (err) {
      console.error('❌ Fout bij ophalen studenten:', err);
      return;
    }
    
    if (students.length === 0) {
      console.log('⚠️ Geen studenten gevonden. Run eerst: npm run seed');
      return;
    }
    
    for (const student of students) {
      console.log(`  ⏳ Controleren: ${student.name}...`);
      const result = await checkWebsite(student.url);
      
      db.run(
        'INSERT INTO checks (student_id, status, latency) VALUES (?, ?, ?)',
        [student.id, result.status, result.latency],
        (err) => {
          if (err) console.error(`❌ Fout bij opslaan check voor ${student.name}:`, err);
        }
      );
      
      const latencyText = result.latency ? `(${result.latency}ms)` : '';
      console.log(`  ${result.status === 'online' ? '✅' : '❌'} ${student.name}: ${result.status} ${latencyText}`);
    }
    
    console.log('✅ Check ronde voltooid!\n');
  });
}

module.exports = { checkAllStudents };
