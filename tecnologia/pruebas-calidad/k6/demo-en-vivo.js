// EQ-03 · Demostración en vivo: carga progresiva corta (2 minutos, hasta 500 usuarios) con el panel web de k6.
// La medición completa de 9 minutos y 2 000 usuarios es carga-progresiva.js; esta versión es para mostrarla en clase.
//
// Uso (PowerShell, desde tecnologia/pruebas-calidad/k6, con el sistema levantado con docker compose up -d):
//   $env:K6_WEB_DASHBOARD="true"; $env:K6_WEB_DASHBOARD_OPEN="true"; $env:K6_WEB_DASHBOARD_PERIOD="2s"
//   $env:K6_WEB_DASHBOARD_EXPORT="reporte-en-vivo.html"
//   k6 run demo-en-vivo.js
// El panel se abre en http://localhost:5665 y se actualiza cada 2 segundos.
import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE = __ENV.BASE || 'http://localhost:3000/api';

export const options = {
  stages: [
    { duration: '15s', target: 50 },
    { duration: '30s', target: 300 },
    { duration: '30s', target: 500 },
    { duration: '30s', target: 500 }, // 500 usuarios sostenidos
    { duration: '15s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<1000'], // EQ-03: p95 ≤ 1 s hasta 1 000 usuarios
    http_req_failed: ['rate<0.01'], // errores < 1 %
  },
};

const json = { headers: { 'Content-Type': 'application/json' } };
const login = (usuario) => http.post(`${BASE}/auth/login`, JSON.stringify({ usuario, clave: 'demo123' }), json).json('token');

// Se inicia sesión una sola vez con las cuentas de demostración.
export function setup() {
  return { postulante: login('45892014'), gestor: login('gestor') };
}

export default function (tokens) {
  const r1 = http.get(`${BASE}/requisitos?tramite=EMISION&categoria=II-B`, { tags: { consulta: 'requisitos' } });
  check(r1, { 'requisitos 200': (r) => r.status === 200 });
  sleep(Math.random() * 2 + 1);

  const r2 = http.get(`${BASE}/expedientes/mios`, { headers: { Authorization: `Bearer ${tokens.postulante}` }, tags: { consulta: 'mis-tramites' } });
  check(r2, { 'mis trámites 200': (r) => r.status === 200 });
  sleep(Math.random() * 2 + 1);

  if (Math.random() < 0.2) {
    const r3 = http.get(`${BASE}/expedientes?etapa=DOCUMENTOS&tamano=20`, { headers: { Authorization: `Bearer ${tokens.gestor}` }, tags: { consulta: 'bandeja' } });
    check(r3, { 'bandeja 200': (r) => r.status === 200 });
  }
}
