const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '50mb' }));

// ---- SERVE STATIC FRONTEND (production) ----
const frontendPath = path.join(__dirname, '..', 'frontend');
app.use(express.static(frontendPath));
 
// ---- DATA DIRECTORY ----
const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// ---- HELPERS ----
function readJSON(filename) {
  const filepath = path.join(DATA_DIR, filename);
  try {
    if (!fs.existsSync(filepath)) return null;
    const data = fs.readFileSync(filepath, 'utf-8');
    return JSON.parse(data);
  } catch (e) {
    console.error(`Erro ao ler ${filename}:`, e.message);
    return null;
  }
}

function writeJSON(filename, data) {
  const filepath = path.join(DATA_DIR, filename);
  try {
    fs.writeFileSync(filepath, JSON.stringify(data, null, 2), 'utf-8');
    return true;
  } catch (e) {
    console.error(`Erro ao escrever ${filename}:`, e.message);
    return false;
  }
}

// ---- PROFILE ----
app.get('/api/profile', (req, res) => {
  const profile = readJSON('profile.json');
  res.json(profile || { name: null, birth: null });
});

app.post('/api/profile', (req, res) => {
  const { name, birth } = req.body;
  const profile = { name: name || 'Motorista', birth: birth || null };
  writeJSON('profile.json', profile);
  res.json({ success: true, profile });
});

// ---- CONTACTS ----
app.get('/api/contacts', (req, res) => {
  const contacts = readJSON('contacts.json');
  res.json(contacts || []);
});

app.post('/api/contacts', (req, res) => {
  const contacts = req.body;
  if (!Array.isArray(contacts)) {
    return res.status(400).json({ error: 'Formato inválido. Esperado array de contatos.' });
  }
  writeJSON('contacts.json', contacts);
  res.json({ success: true, contacts });
});

// ---- TRIPS ----
app.get('/api/trips', (req, res) => {
  const trips = readJSON('trips.json');
  res.json(trips || []);
});

app.post('/api/trips', (req, res) => {
  const trips = req.body;
  if (!Array.isArray(trips)) {
    return res.status(400).json({ error: 'Formato inválido. Esperado array de viagens.' });
  }
  writeJSON('trips.json', trips);
  res.json({ success: true, trips });
});

// ---- INCIDENTS ----
app.get('/api/incidents', (req, res) => {
  const incidents = readJSON('incidents.json');
  res.json(incidents || []);
});

app.post('/api/incidents', (req, res) => {
  const incidents = req.body;
  if (!Array.isArray(incidents)) {
    return res.status(400).json({ error: 'Formato inválido. Esperado array de incidentes.' });
  }
  writeJSON('incidents.json', incidents);
  res.json({ success: true, incidents });
});

// ---- HEALTH CHECK ----
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ---- FALLBACK to index.html (SPA) ----
app.get('*', (req, res) => {
  res.sendFile(path.join(frontendPath, 'index.html'));
});

// ---- START ----
app.listen(PORT, () => {
  console.log(`🏁 EYVO AI Backend rodando em http://localhost:${PORT}`);
  console.log(`📁 Dados salvos em: ${DATA_DIR}`);
  console.log(`🌐 Frontend servido em: http://localhost:${PORT}`);
});

