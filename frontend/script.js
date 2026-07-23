/* ============================================================
   EYVO AI - Frontend Script
   Comunica com o backend REST em http://localhost:3001
   ============================================================ */

// ---- CONFIG ----
const API_BASE = window.location.origin + '/api';

// ---- STATE ----
let profile = null;
let contacts = [];
let trips = [];
let incidents = [];

// ---- API HELPERS ----
async function apiGet(endpoint) {
  try {
    const res = await fetch(`${API_BASE}${endpoint}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (e) {
    console.warn(`[API GET ${endpoint}]`, e.message);
    return null;
  }
}

async function apiPost(endpoint, data) {
  try {
    const res = await fetch(`${API_BASE}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (e) {
    console.warn(`[API POST ${endpoint}]`, e.message);
    return null;
  }
}

// ---- DATA LOAD / SAVE ----
async function loadAll() {
  profile = await apiGet('/profile');
  contacts = (await apiGet('/contacts')) || [];
  trips = (await apiGet('/trips')) || [];
  incidents = (await apiGet('/incidents')) || [];
}

async function saveProfileToAPI() {
  return await apiPost('/profile', profile);
}

async function saveContactsToAPI() {
  return await apiPost('/contacts', contacts);
}

async function saveTripsToAPI() {
  return await apiPost('/trips', trips);
}

async function saveIncidentsToAPI() {
  return await apiPost('/incidents', incidents);
}

// ---- NAV ----
function go(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
  document.getElementById('tabbar').style.display =
    (id === 'dashboard' || id === 'history') ? 'flex' : 'none';
  if (id === 'dashboard') renderDashboard();
  if (id === 'history') renderHistory();
}

function switchTab(id) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === id));
  go(id);
}

// ---- SPLASH ----
const splashSteps = [
  'Inicializando sistema de IA…',
  'Verificando câmera…',
  'Verificando localização…',
  'Verificando sensores…',
  'EYVO AI está pronto.'
];

async function runSplash() {
  await loadAll();
  const statusEl = document.getElementById('splashStatus');
  for (let i = 0; i < 4; i++) {
    statusEl.textContent = splashSteps[i];
    await sleep(420);
    document.querySelector(`.check-item[data-i="${i}"]`).classList.add('done');
  }
  statusEl.textContent = splashSteps[4];
  await sleep(500);
  if (profile && profile.name && contacts.length) {
    go('dashboard');
  } else if (profile && profile.name) {
    go('contacts');
  } else {
    go('login');
  }
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
runSplash();

// ---- LOGIN ----
function doLogin() {
  const name = document.getElementById('loginName').value.trim() || 'Motorista';
  profile = { name, birth: null };
  saveProfileToAPI();
  go('onboarding');
}

// ---- ONBOARDING ----
const obSteps = [
  { t: 'Olá. Eu sou o EYVO.', s: 'Durante sua viagem, vou monitorar sinais de fadiga e distração para ajudar a manter você seguro.', icon: '◎' },
  { t: 'Monitoramento por câmera', s: 'Uso a câmera frontal para observar seus olhos e sua cabeça, e detectar sinais de cansaço. As imagens não saem do seu aparelho, a não ser em caso de incidente.', icon: '◉', perm: 'camera' },
  { t: 'Localização', s: 'Uso o GPS para acompanhar sua rota e, em caso de emergência, compartilhar sua posição com seus contatos autorizados.', icon: '⌖', perm: 'location' },
  { t: 'Notificações e alertas', s: 'Vou te avisar por som, vibração e voz quando notar sinais de fadiga ou distração.', icon: '♫', perm: 'notif' },
];
let obIdx = 0;

function renderOb() {
  const step = obSteps[obIdx];
  document.getElementById('obTitle').textContent = step.t;
  document.getElementById('obSub').textContent = step.s;
  document.getElementById('obVisual').innerHTML = `<div style="font-size:46px; color:var(--cyan); opacity:0.85;">${step.icon}</div>`;
  document.getElementById('obDots').innerHTML = obSteps.map((_, i) => `<span class="${i === obIdx ? 'on' : ''}"></span>`).join('');
  document.getElementById('obBtn').textContent = obIdx === obSteps.length - 1 ? 'Ativar e continuar' : 'Continuar';
}

async function obNext() {
  const step = obSteps[obIdx];
  if (step.perm === 'camera') await requestCamera();
  if (step.perm === 'location') await requestLocation();
  obIdx++;
  if (obIdx >= obSteps.length) { go('profile'); return; }
  renderOb();
}
renderOb();

// ---- PROFILE ----
function saveProfile() {
  const name = document.getElementById('pName').value.trim();
  const birth = document.getElementById('pBirth').value;
  if (name) profile.name = name;
  profile.birth = birth || null;
  saveProfileToAPI();
  go('contacts');
}

// ---- CONTACTS ----
function renderContactList() {
  const el = document.getElementById('contactList');
  el.innerHTML = contacts.map((c, i) => `
    <div class="contact-row">
      <div class="avatar">${c.name.charAt(0).toUpperCase()}</div>
      <div style="flex:1;">
        <div style="font-weight:600; font-size:14px;">${c.name}</div>
        <div class="sub" style="margin-top:2px;">${c.rel || 'Contato'} · ${c.phone}</div>
      </div>
      <div class="icon-btn" onclick="removeContact(${i})">✕</div>
    </div>`).join('');
}

function addContact() {
  const name = document.getElementById('cName').value.trim();
  const rel = document.getElementById('cRel').value.trim();
  const phone = document.getElementById('cPhone').value.trim();
  if (!name || !phone) return;
  contacts.push({ name, rel, phone });
  saveContactsToAPI();
  document.getElementById('cName').value = '';
  document.getElementById('cRel').value = '';
  document.getElementById('cPhone').value = '';
  renderContactList();
}

function removeContact(i) {
  contacts.splice(i, 1);
  saveContactsToAPI();
  renderContactList();
}

function finishSetup() { go('dashboard'); }

// ---- CAMERA / LOCATION / VOICE ----
let camStream = null, camReal = false, camError = null;

async function requestCamera() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    camReal = false; camError = 'Navegador sem suporte a câmera'; refreshPermBadges(); return;
  }
  try {
    // Stop any existing stream first
    if (camStream) {
      camStream.getTracks().forEach(t => t.stop());
    }
    camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
    camReal = true; camError = null;
    ensureFaceMesh();
    const v = document.getElementById('camVideo');
    if (v) {
      v.srcObject = camStream;
      v.style.display = 'block';
      // Force video to play
      v.play().catch(e => console.warn('Video play error:', e));
    }
  } catch (e) {
    camReal = false;
    camError = e && e.name ? e.name : 'Erro desconhecido';
    console.warn('Camera request error:', e);
  }
  refreshPermBadges();
}

/**
 * Captura um frame da câmera e retorna como base64 data URL
 */
function captureFrame() {
  const video = document.getElementById('camVideo');
  if (!video || !video.videoWidth) return null;
  
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(video, 0, 0);
  
  // Also draw the overlay landmarks if present
  const overlay = document.getElementById('camOverlay');
  if (overlay) {
    ctx.drawImage(overlay, 0, 0);
  }
  
  return canvas.toDataURL('image/jpeg', 0.85);
}

let geoReal = false, geoError = null, lastCoords = null, geoWatchId = null;

async function requestLocation() {
  if (!('geolocation' in navigator)) { geoReal = false; geoError = 'Navegador sem suporte a GPS'; refreshPermBadges(); return; }
  try {
    await new Promise((res, rej) => {
      navigator.geolocation.getCurrentPosition(pos => {
        lastCoords = { lat: pos.coords.latitude, lng: pos.coords.longitude, acc: pos.coords.accuracy };
        geoReal = true; geoError = null; res();
      }, err => { geoReal = false; geoError = geoErrName(err); rej(err); }, { timeout: 6000, enableHighAccuracy: true });
    });
    if (geoWatchId) navigator.geolocation.clearWatch(geoWatchId);
    geoWatchId = navigator.geolocation.watchPosition(pos => {
      lastCoords = { lat: pos.coords.latitude, lng: pos.coords.longitude, acc: pos.coords.accuracy };
      geoReal = true;
      refreshPermBadges();
    }, () => { }, { enableHighAccuracy: true, maximumAge: 5000 });
  } catch (e) { /* error already stored */ }
  refreshPermBadges();
}

function geoErrName(err) {
  if (err.code === 1) return 'PERMISSION_DENIED';
  if (err.code === 2) return 'POSITION_UNAVAILABLE';
  if (err.code === 3) return 'TIMEOUT';
  return 'ERRO';
}

function refreshPermBadges() {
  const dashCam = document.getElementById('camStatus');
  const dashGps = document.getElementById('gpsStatus');
  if (dashCam) dashCam.textContent = camReal ? 'Ativa' : 'Bloqueada';
  if (dashGps) dashGps.textContent = geoReal ? (lastCoords ? `${lastCoords.lat.toFixed(4)}, ${lastCoords.lng.toFixed(4)}` : 'Ativo') : 'Bloqueado';
  const banner = document.getElementById('permBanner');
  if (banner) banner.style.display = (!camReal || !geoReal) ? 'block' : 'none';
  const camTag = document.getElementById('camFallbackTag');
  if (camTag) camTag.style.display = camReal ? 'none' : 'block';
  const gpsLive = document.getElementById('tripGpsLive');
  if (gpsLive) gpsLive.textContent = geoReal && lastCoords ?
    `${lastCoords.lat.toFixed(5)}, ${lastCoords.lng.toFixed(5)} · ±${Math.round(lastCoords.acc)}m` :
    (geoError ? `GPS: ${geoError}` : 'GPS: aguardando…');
}

async function retryPermissions() {
  await requestCamera();
  await requestLocation();
}

// ---- REAL FATIGUE DETECTION (MediaPipe Face Mesh) ----
const RIGHT_EYE = [33, 160, 158, 133, 153, 144];
const LEFT_EYE = [362, 385, 387, 263, 373, 380];
const EAR_THRESH = 0.21;
const MAR_THRESH = 0.5;

let faceMesh = null, mpReady = false, mpLoopRunning = false, faceDetected = false, mpLastFaceSeen = 0;
let earBuffer = [], yawnEvents = [], blinkEvents = [], microsleepEvents = [];
let eyeClosedStart = null, microsleepFlagged = false, mouthOpenStart = null, yawnFlagged = false;
let attentionRT = 92;

function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

function calcEAR(lm, idx) {
  const p = idx.map(i => lm[i]);
  const v1 = dist(p[1], p[5]), v2 = dist(p[2], p[4]), h = dist(p[0], p[3]);
  return h > 0 ? (v1 + v2) / (2 * h) : 0.3;
}

function calcMAR(lm) {
  const top = lm[13], bottom = lm[14], left = lm[78], right = lm[308];
  const h = dist(left, right);
  return h > 0 ? dist(top, bottom) / h : 0;
}

function ensureFaceMesh() {
  if (faceMesh) { startDetectionLoop(); return; }
  if (typeof FaceMesh === 'undefined') { setTimeout(ensureFaceMesh, 300); return; }
  faceMesh = new FaceMesh({ locateFile: (f) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${f}` });
  faceMesh.setOptions({ maxNumFaces: 1, refineLandmarks: true, minDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
  faceMesh.onResults(onFaceResults);
  mpReady = true;
  startDetectionLoop();
}

function startDetectionLoop() {
  if (mpLoopRunning) return;
  mpLoopRunning = true;
  const loop = async () => {
    const video = document.getElementById('camVideo');
    if (tripActive && camReal && faceMesh && video && video.readyState >= 2) {
      try { await faceMesh.send({ image: video }); } catch (e) { }
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

function onFaceResults(results) {
  const now = performance.now();
  if (!results.multiFaceLandmarks || !results.multiFaceLandmarks.length) {
    faceDetected = false; drawOverlay(null); return;
  }
  faceDetected = true; mpLastFaceSeen = now;
  const lm = results.multiFaceLandmarks[0];
  const ear = (calcEAR(lm, RIGHT_EYE) + calcEAR(lm, LEFT_EYE)) / 2;
  const mar = calcMAR(lm);
  processSignals(ear, mar, now);
  drawOverlay(lm);
}

function processSignals(ear, mar, now) {
  earBuffer.push({ t: now, v: ear });
  const cutoff = now - 20000;
  earBuffer = earBuffer.filter(e => e.t >= cutoff);

  if (ear < EAR_THRESH) {
    if (!eyeClosedStart) eyeClosedStart = now;
    const closedDur = now - eyeClosedStart;
    if (closedDur > 1200 && !microsleepFlagged) {
      microsleepFlagged = true;
      microsleepEvents.push(now);
      speak('Atenção. Seus olhos permaneceram fechados por um período prolongado.');
    }
  } else {
    if (eyeClosedStart) {
      const dur = now - eyeClosedStart;
      if (dur < 500) blinkEvents.push(now);
    }
    eyeClosedStart = null; microsleepFlagged = false;
  }

  if (mar > MAR_THRESH) {
    if (!mouthOpenStart) mouthOpenStart = now;
    if (now - mouthOpenStart > 1500 && !yawnFlagged) { yawnFlagged = true; yawnEvents.push(now); }
  } else { mouthOpenStart = null; yawnFlagged = false; }

  const closedSamples = earBuffer.filter(e => e.v < EAR_THRESH).length;
  const perclos = earBuffer.length ? closedSamples / earBuffer.length : 0;
  const recentYawns = yawnEvents.filter(t => now - t < 120000).length;

  let score = 100 - perclos * 140 - recentYawns * 10;
  score = Math.max(3, Math.min(99, score));
  attentionRT = attentionRT * 0.75 + score * 0.25;
}

function drawOverlay(lm) {
  const canvas = document.getElementById('camOverlay');
  const video = document.getElementById('camVideo');
  if (!canvas || !video || !video.videoWidth) return;
  if (canvas.width !== video.videoWidth) { canvas.width = video.videoWidth; canvas.height = video.videoHeight; }
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!lm) return;
  ctx.fillStyle = '#3ED6E0';
  [...RIGHT_EYE, ...LEFT_EYE, 13, 14, 78, 308].forEach(i => {
    const p = lm[i];
    ctx.beginPath(); ctx.arc(p.x * canvas.width, p.y * canvas.height, 2.5, 0, Math.PI * 2); ctx.fill();
  });
}

function refreshDetectionHud() {
  const c = document.getElementById('hudCounts');
  if (c) c.textContent = `Piscadas ${blinkEvents.length} · Bocejos ${yawnEvents.length} · Microcochilos ${microsleepEvents.length}`;
  const st = document.getElementById('hudAiStatus');
  if (st) st.textContent = !camReal ? 'IA: modo demo' : (mpReady ? (faceDetected ? 'IA: rosto detectado' : 'IA: procurando rosto…') : 'IA: carregando modelo…');
}

function speak(text) {
  document.getElementById('voiceText').textContent = text;
  const cap = document.getElementById('voiceCaption');
  cap.classList.add('show');
  clearTimeout(speak._t);
  speak._t = setTimeout(() => cap.classList.remove('show'), 5000);
  try {
    if ('speechSynthesis' in window) {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'pt-BR'; u.rate = 1;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    }
  } catch (e) { }
}

// ---- DASHBOARD ----
function ringColor(score) {
  if (score >= 70) return getComputedStyle(document.documentElement).getPropertyValue('--cyan');
  if (score >= 40) return getComputedStyle(document.documentElement).getPropertyValue('--amber');
  return getComputedStyle(document.documentElement).getPropertyValue('--red');
}

function setRing(elId, score, circumference) {
  const el = document.getElementById(elId);
  const offset = circumference - (score / 100) * circumference;
  el.style.strokeDashoffset = offset;
  el.style.stroke = ringColor(score);
}

function renderDashboard() {
  document.getElementById('dashHi').textContent = 'Olá,';
  document.getElementById('dashName').textContent = profile?.name || 'Motorista';
  document.getElementById('scoreDash').textContent = '92%';
  setRing('ringFg', 92, 515);
  refreshPermBadges();
}

// ---- TRIP MODE ----
let tripActive = false, tripStart = null, tripTimerInt = null, fatigueScore = 92, simBoost = 0;

async function startTrip() {
  tripActive = true; tripStart = Date.now(); fatigueScore = 92; simBoost = 0;
  earBuffer = []; yawnEvents = []; blinkEvents = []; microsleepEvents = []; eyeClosedStart = null; mouthOpenStart = null; attentionRT = 92;
  go('trip'); document.getElementById('tabbar').style.display = 'none';
  if (!camReal) await requestCamera();
  if (!geoReal) await requestLocation();
  const video = document.getElementById('camVideo');
  if (camReal && camStream) { video.srcObject = camStream; ensureFaceMesh(); } else { video.style.background = '#0c0e11'; }
  refreshPermBadges(); refreshDetectionHud();
  tripTimerInt = setInterval(tripTick, 1000);
  spokenLevels = {};
}

async function retryCameraInTrip() {
  await requestCamera();
  const video = document.getElementById('camVideo');
  if (camReal && camStream) { video.srcObject = camStream; }
  refreshPermBadges();
}

function tripTick() {
  const elapsed = Math.floor((Date.now() - tripStart) / 1000);
  const mm = String(Math.floor(elapsed / 60)).padStart(2, '0'), ss = String(elapsed % 60).padStart(2, '0');
  document.getElementById('tripTimer').textContent = `${mm}:${ss}`;
  refreshPermBadges(); refreshDetectionHud();

  const usingRealDetection = camReal && mpReady;
  if (usingRealDetection) {
    if (faceDetected && performance.now() - mpLastFaceSeen > 1500) { faceDetected = false; }
    if (!faceDetected) { attentionRT = Math.max(8, attentionRT - 3); }
    fatigueScore = attentionRT;
  } else {
    const drift = (Math.random() - 0.5) * 3;
    fatigueScore = Math.max(5, Math.min(97, fatigueScore + drift - simBoost * 0.6));
    simBoost = Math.max(0, simBoost - 0.15);
  }
  updateTripUI(Math.round(fatigueScore));
}

let spokenLevels = {};
let alarmInterval = null;
let alarmTriggered = false;
const ALARM_THRESHOLD = 3;

function playAlarm() {
  if (alarmInterval) return;
  const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  alarmInterval = setInterval(() => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.frequency.value = 880;
    osc.type = 'square';
    gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);
    osc.start(audioCtx.currentTime);
    osc.stop(audioCtx.currentTime + 0.5);
  }, 800);
  const alarmOverlay = document.getElementById('criticalAlarmOverlay') || createAlarmOverlay();
  alarmOverlay.classList.add('show');
  alarmTriggered = true;
}

function stopAlarm() {
  if (alarmInterval) {
    clearInterval(alarmInterval);
    alarmInterval = null;
  }
  const alarmOverlay = document.getElementById('criticalAlarmOverlay');
  if (alarmOverlay) alarmOverlay.classList.remove('show');
  alarmTriggered = false;
}

function createAlarmOverlay() {
  const div = document.createElement('div');
  div.id = 'criticalAlarmOverlay';
  div.innerHTML = `
    <div style="font-size:60px; margin-bottom:10px;">🚨</div>
    <div class="eyebrow" style="color:var(--red); font-size:14px;">ALARME CRÍTICO</div>
    <h1 class="title" style="font-size:20px; margin-top:6px;">Atenção em nível crítico!</h1>
    <p class="sub">Pare o veículo imediatamente assim que for seguro.</p>
    <div style="margin-top:16px; display:flex; gap:10px; width:100%;">
      <button class="btn btn-danger" onclick="stopAlarm()">Parar alarme</button>
    </div>`;
  div.style.cssText = `
    position:absolute; inset:0; background:rgba(255,0,0,0.15);
    z-index:90; display:none; flex-direction:column;
    align-items:center; justify-content:center; text-align:center;
    padding:30px; animation: pulse-alarm 0.9s ease-in-out infinite;
    backdrop-filter: blur(4px);`;
  document.getElementById('trip').appendChild(div);
  return div;
}

function updateTripUI(score) {
  document.getElementById('scoreTrip').textContent = score + '%';
  document.getElementById('hudAttention').textContent = score + '%';
  setRing('ringFgTrip', score, 352);

  let word, sub, level;
  if (score >= 70) { word = 'Tudo normal'; sub = 'Mantendo monitoramento contínuo de fadiga e distração.'; level = 0; }
  else if (score >= 50) { word = 'Atenção reduzida'; sub = 'Pequena queda de atenção detectada. Continue monitorando.'; level = 1; }
  else if (score >= 30) { word = 'Fadiga detectada'; sub = 'Sinais de cansaço identificados. Considere uma pausa em breve.'; level = 2; }
  else { word = 'Risco crítico'; sub = 'Fadiga elevada. Recomendado parar o veículo com segurança.'; level = 3; }

  document.getElementById('tripWord').textContent = word;
  document.getElementById('tripSub').textContent = sub;

  // ---- ALARME CRÍTICO quando atenção <= 3% ----
  if (score <= ALARM_THRESHOLD && !alarmTriggered && tripActive) {
    playAlarm();
    speak('🚨 ALARME! Atenção crítica! Pare o veículo imediatamente!');
  } else if (score > ALARM_THRESHOLD && alarmTriggered) {
    stopAlarm();
  }

  if (level >= 1 && !spokenLevels[level]) {
    spokenLevels[level] = true;
    const name = (profile?.name || '').split(' ')[0];
    const msgs = {
      1: `${name}, percebi sinais de cansaço. Mantenha a atenção.`,
      2: `Sua atenção está diminuindo. Considere fazer uma pausa.`,
      3: `Alerta crítico. Recomendo parar o veículo assim que for seguro.`
    };
    speak(msgs[level]);
  }
  if (level === 0) { spokenLevels = {}; }
}

function simulateFatigueRise() { simBoost += 8; }

function endTrip() {
  clearInterval(tripTimerInt);
  const durationSec = Math.floor((Date.now() - tripStart) / 1000);
  const usingRealDetection = camReal && mpReady;
  trips.unshift({
    date: new Date().toISOString(),
    durationSec,
    avgFadiga: fatigueScore >= 70 ? 'Baixa' : fatigueScore >= 50 ? 'Moderada' : fatigueScore >= 30 ? 'Alta' : 'Crítica',
    alerts: Object.keys(spokenLevels).length,
    detectionReal: usingRealDetection,
    blinks: blinkEvents.length,
    yawns: yawnEvents.length,
    microsleeps: microsleepEvents.length
  });
  saveTripsToAPI();
  tripActive = false;
  go('dashboard');
}

// ---- INCIDENT PROTOCOL ----
let countInt = null, countVal = 10;

function triggerIncident() {
  clearInterval(tripTimerInt);
  countVal = 10;
  document.getElementById('countNum').textContent = countVal;
  document.getElementById('incident').classList.add('show');
  speak('Detectamos um possível incidente. Você está bem?');
  countInt = setInterval(() => {
    countVal--;
    document.getElementById('countNum').textContent = Math.max(countVal, 0);
    if (countVal <= 0) { clearInterval(countInt); resolveIncident(false); }
  }, 1000);
}

async function resolveIncident(ok) {
  clearInterval(countInt);
  document.getElementById('incident').classList.remove('show');
  const now = new Date();
  const loc = geoReal && lastCoords ? `${lastCoords.lat.toFixed(4)}, ${lastCoords.lng.toFixed(4)}` : '−22.9068, −43.1729 (simulado)';
  
  // Captura o frame da câmera no momento do incidente
  const screenshot = captureFrame();
  
  const record = {
    id: incidents.length + 1,
    date: now.toISOString(),
    loc,
    fadiga: fatigueScore >= 70 ? 'Baixa' : fatigueScore >= 50 ? 'Moderada' : fatigueScore >= 30 ? 'Alta' : 'Crítica',
    attention: Math.round(fatigueScore) + '%',
    response: ok ? 'Estou bem (confirmado pelo motorista)' : 'Sem resposta / Precisa de ajuda',
    contactsNotified: ok ? 'Nenhum (motorista confirmou segurança)' : contacts.map(c => c.name).join(', ') || 'Nenhum contato cadastrado',
    screenshot: screenshot // base64 da imagem capturada
  };
  incidents.unshift(record);
  await saveIncidentsToAPI();
  if (!ok) { speak('Notificando seus contatos de emergência com sua localização.'); }
  else { speak('Que bom que você está bem. Retomando o monitoramento.'); }
  openBlackBox(record);
  tripTimerInt = setInterval(tripTick, 1000);
}

function openBlackBox(r) {
  document.getElementById('bbTitle').textContent = `Incidente #${String(r.id).padStart(5, '0')}`;
  document.getElementById('bbTime').textContent = new Date(r.date).toLocaleString('pt-BR');
  document.getElementById('bbLoc').textContent = r.loc;
  document.getElementById('bbFadiga').textContent = r.fadiga;
  document.getElementById('bbAtt').textContent = r.attention;
  document.getElementById('bbResp').textContent = r.response;
  document.getElementById('bbContacts').textContent = r.contactsNotified;
  
  // Exibe o screenshot se existir
  const img = document.getElementById('bbScreenshot');
  const empty = document.getElementById('bbScreenshotEmpty');
  if (r.screenshot) {
    img.src = r.screenshot;
    img.style.display = 'block';
    empty.style.display = 'none';
  } else {
    img.style.display = 'none';
    empty.style.display = 'block';
  }
  
  go('blackbox');
}

// ---- HISTORY ----
function renderHistory() {
  const tl = document.getElementById('tripList'), te = document.getElementById('tripListEmpty');
  te.style.display = trips.length ? 'none' : 'block';
  tl.innerHTML = trips.slice(0, 8).map(t => {
    const mm = Math.floor(t.durationSec / 60), ss = String(t.durationSec % 60).padStart(2, '0');
    const detTag = t.detectionReal ? `👁️ ${t.blinks} · 🥱 ${t.yawns} · 😴 ${t.microsleeps}` : `${t.alerts} alerta(s) (demo)`;
    return `<div class="trip-row"><div><div style="font-weight:600; font-size:13.5px;">${new Date(t.date).toLocaleDateString('pt-BR')}</div><div class="sub" style="margin-top:2px;">${mm}min ${ss}s · Fadiga ${t.avgFadiga}</div></div><div class="mono" style="font-size:11px; color:var(--text-dim);">${detTag}</div></div>`;
  }).join('');

  const il = document.getElementById('incList'), ie = document.getElementById('incListEmpty');
  ie.style.display = incidents.length ? 'none' : 'block';
  il.innerHTML = incidents.slice(0, 8).map(r => `<div class="trip-row" style="cursor:pointer;" onclick='openBlackBox(${JSON.stringify(r)})'><div><div style="font-weight:600; font-size:13.5px;">#${String(r.id).padStart(5, '0')}</div><div class="sub" style="margin-top:2px;">${new Date(r.date).toLocaleDateString('pt-BR')}</div></div><div class="mono" style="font-size:12px; color:var(--red);">${r.response.includes('bem') ? 'Resolvido' : 'Emergência'}</div></div>`).join('');

  const hc = document.getElementById('histContacts');
  hc.innerHTML = contacts.length ?
    contacts.map(c => `<div class="contact-row"><div class="avatar">${c.name.charAt(0).toUpperCase()}</div><div><div style="font-weight:600; font-size:13.5px;">${c.name}</div><div class="sub" style="margin-top:2px;">${c.rel || 'Contato'} · ${c.phone}</div></div></div>`).join('') :
    `<div class="sub" style="margin-top:0;">Nenhum contato cadastrado.</div>`;
}

