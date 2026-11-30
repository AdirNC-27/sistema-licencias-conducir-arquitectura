// EQ-03 (rendimiento ≥ 80) y EQ-05 (accesibilidad ≥ 90): Lighthouse sobre el portal, con sesión iniciada en cada rol.
// Uso: npm install && CHROME=/ruta/a/chrome PORTAL_URL=http://localhost:8080 node medir.mjs resultado
import { writeFileSync, mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
import { startFlow } from 'lighthouse';

const BASE = process.env.PORTAL_URL ?? 'http://localhost:8080';
const SALIDA = process.argv[2] ?? 'resultado';
mkdirSync(SALIDA, { recursive: true });

const paginas = [
  { nombre: 'inicio-de-sesion', cuenta: null, ruta: '/login' },
  { nombre: 'postulante-inicio', cuenta: '45892014', ruta: '/postulante' },
  { nombre: 'gestor-bandeja', cuenta: 'gestor', ruta: '/gestor' },
  { nombre: 'supervisor-panel', cuenta: 'supervisor', ruta: '/supervisor' },
];

// CHROME: ruta de Chrome o Chromium
const navegador = await puppeteer.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox'] });
const resumen = [];
for (const p of paginas) {
  const pagina = await navegador.newPage();
  if (p.cuenta) {
    await pagina.goto(`${BASE}/login`, { waitUntil: 'networkidle0' });
    await pagina.type('#usuario', p.cuenta);
    await pagina.type('#clave', 'demo123');
    await Promise.all([pagina.waitForNavigation({ waitUntil: 'networkidle0' }), pagina.click('button.btn-acento')]);
  }
  const flujo = await startFlow(pagina, { config: { extends: 'lighthouse:default', settings: { onlyCategories: ['performance', 'accessibility', 'best-practices'] } }, flags: { disableStorageReset: true } });
  await flujo.navigate(`${BASE}${p.ruta}`);
  const [paso] = (await flujo.createFlowResult()).steps;
  const c = paso.lhr.categories;
  const fila = {
    pagina: p.nombre,
    ruta: p.ruta,
    url_final: paso.lhr.finalDisplayedUrl,
    rendimiento: Math.round(c.performance.score * 100),
    accesibilidad: Math.round(c.accessibility.score * 100),
    buenas_practicas: Math.round(c['best-practices'].score * 100),
    lcp_s: +(paso.lhr.audits['largest-contentful-paint'].numericValue / 1000).toFixed(2),
  };
  resumen.push(fila);
  writeFileSync(`${SALIDA}/${p.nombre}.html`, await flujo.generateReport());
  console.log(JSON.stringify(fila));
  await pagina.close();
}
await navegador.close();
writeFileSync(`${SALIDA}/resumen.json`, JSON.stringify({ fecha: new Date().toISOString(), modo: 'móvil (Moto G Power, red 4G lenta de Lighthouse)', lighthouse: '12.6.1', paginas: resumen }, null, 2));
