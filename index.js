const express = require('express');
const { CronJob } = require('cron');
const path = require('path');
const db = require('./database');
const { checkAllStudents } = require('./uptimeChecker');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.static('public'));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// 📊 DASHBOARD - Homepage
app.get('/', (req, res) => {
  // Haal alle studenten op met hun laatste status
  db.all(`
    SELECT 
      s.*,
      (SELECT status FROM checks WHERE student_id = s.id ORDER BY timestamp DESC LIMIT 1) as last_status,
      (SELECT latency FROM checks WHERE student_id = s.id ORDER BY timestamp DESC LIMIT 1) as last_latency,
      (SELECT timestamp FROM checks WHERE student_id = s.id ORDER BY timestamp DESC LIMIT 1) as last_check,
      (SELECT COUNT(*) FROM checks WHERE student_id = s.id AND status = 'offline' AND timestamp > datetime('now', '-30 days')) as offline_count,
      (SELECT ROUND(AVG(CASE WHEN status = 'online' THEN 100 ELSE 0 END), 2) 
       FROM (SELECT status FROM checks WHERE student_id = s.id ORDER BY timestamp DESC LIMIT 1000)) as uptime
    FROM students s
    ORDER BY s.name ASC
  `, (err, students) => {
    if (err) {
      console.error('❌ Fout bij ophalen studenten:', err);
      return res.status(500).send('Database error');
    }
    
    const online = students.filter(s => s.last_status === 'online').length;
    const offline = students.filter(s => s.last_status === 'offline').length;
    
    res.render('dashboard', { 
      students, 
      online, 
      offline, 
      total: students.length 
    });
  });
});

// 📜 STATUS GESCHIEDENIS
app.get('/history/:studentId', (req, res) => {
  const studentId = req.params.studentId;
  
  db.get('SELECT name FROM students WHERE id = ?', [studentId], (err, student) => {
    if (err || !student) {
      return res.status(404).send('Student niet gevonden');
    }
    
    db.all(`
      SELECT * FROM checks 
      WHERE student_id = ? 
      ORDER BY timestamp DESC 
      LIMIT 50
    `, [studentId], (err, checks) => {
      res.render('history', { student, checks });
    });
  });
});

// 👤 STUDENT DETAILS
app.get('/student/:studentId', (req, res) => {
  const studentId = req.params.studentId;
  
  db.get('SELECT * FROM students WHERE id = ?', [studentId], (err, student) => {
    if (err || !student) {
      return res.status(404).send('Student niet gevonden');
    }
    
    db.all(`
      SELECT * FROM checks 
      WHERE student_id = ? 
      ORDER BY timestamp DESC 
      LIMIT 10
    `, [studentId], (err, checks) => {
      
      // Haal laatste status op
      db.get(`
        SELECT status, latency, timestamp 
        FROM checks 
        WHERE student_id = ? 
        ORDER BY timestamp DESC 
        LIMIT 1
      `, [studentId], (err, lastCheck) => {
        
        student.last_status = lastCheck?.status || 'offline';
        student.last_latency = lastCheck?.latency;
        student.last_check = lastCheck?.timestamp;
        
        res.render('student', { student, checks });
      });
    });
  });
});

// 🔄 MANUELE REFRESH
app.post('/refresh/:studentId', (req, res) => {
  const studentId = req.params.studentId;
  
  db.get('SELECT url FROM students WHERE id = ?', [studentId], async (err, student) => {
    if (err || !student) {
      return res.status(404).send('Student niet gevonden');
    }
    
    const axios = require('axios');
    
    try {
      const start = Date.now();
      const response = await axios.get(student.url, { 
        timeout: 10000,
        validateStatus: false
      });
      const latency = Date.now() - start;
      const isOnline = response.status < 500;
      
      db.run(
        'INSERT INTO checks (student_id, status, latency) VALUES (?, ?, ?)',
        [studentId, isOnline ? 'online' : 'offline', isOnline ? latency : null]
      );
      
    } catch (error) {
      db.run(
        'INSERT INTO checks (student_id, status, latency) VALUES (?, ?, ?)',
        [studentId, 'offline', null]
      );
    }
    
    res.redirect('/#' + studentId);
  });
});

// 🕐 Cron job: elke 5 minuten checken
try {
  const job = new CronJob('*/5 * * * *', async () => {
    await checkAllStudents();
  });
  job.start();
  console.log('⏰ Cron job gestart: elke 5 minuten');
} catch (error) {
  console.error('❌ Fout bij starten cron job:', error);
}

// Eerste check bij opstarten
setTimeout(() => {
  console.log('🚀 Eerste uptime check wordt gestart...');
  checkAllStudents();
}, 1000);

app.listen(PORT, '0.0.0.0', () => {
  console.log(`\n🚀 Server draait op http://localhost:${PORT}`);
  console.log(`📊 Dashboard: http://localhost:${PORT}\n`);
});
