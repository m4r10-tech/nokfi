/**
 * S22 — carnet de los agentes, en el navegador y con el backend de verdad (réplica local con la
 * cuenta de ejemplo de backend/scripts/demo-account.js; no toca producción).
 * Encender, hacer el examen por la API como una IA (con el resolvedor de las pruebas), decidir lo que
 * pide, ver subir y bajar el margen, retirarlo, repetir el examen, empezar de cero y apagar.
 * En cada estado: 6 idiomas, 360/768/1280 px, claro y oscuro, sin errores de consola ni desbordes.
 * Uso: npm run build:spa (con VITE_API_URL=/api) && node test/s22-carnet.e2e.cjs
 *      SHOTS=<carpeta> guarda capturas; AXE_PATH=<…/axe.min.js> mira la accesibilidad.
 */
'use strict';

process.env.DEMO_PORT ||= '4411'; process.env.DEMO_WEB_PORT ||= '4412';
process.env.API_RATE_PER_MINUTE = '100000';
const path = require('path');
const { chromium } = require('/home/mario/Escritorio/Proyectos/n8n-nodes-nokfi/node_modules/playwright-core');
const B = path.join(__dirname, '../../backend');
const { prepareDemo, CHROME } = require(path.join(B, 'scripts/demo-account.js'));
const { solve } = require(path.join(B, 'test/fixtures/exam-solver.js'));
const SHOTS = process.env.SHOTS || '', AXE = process.env.AXE_PATH || '';
let ok = 0, bad = 0;
const check = (name, cond, extra = '') => { if (cond) { ok++; console.log(`✅ ${name}`); } else { bad++; console.log(`❌ ${name} ${extra}`); } };

(async () => {
  const log = console.log; console.log = () => {}; console.warn = () => {};
  const write = process.stdout.write.bind(process.stdout); // el backend escribe cada petición
  process.stdout.write = (s, ...a) => (/^(GET|POST|PUT|PATCH|DELETE|HEAD) \//.test(String(s).replace(/\x1b\[\d*m/g, '')) ? true : write(s, ...a));
  const demo = await prepareDemo();
  console.log = (...a) => { if (/^(✅|❌)/.test(String(a[0]))) log(...a); };
  const browser = await chromium.launch({ executablePath: CHROME });
  const errors = [], a11y = []; let views = 0;

  async function open({ lang = 'es', width = 1280, theme = 'light' } = {}) {
    const c = await browser.newContext({ viewport: { width, height: width < 600 ? 800 : 900 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
    await c.addInitScript(([tok, l, th]) => { try { sessionStorage.setItem('nokfi_session_token', tok); localStorage.setItem('nokfi_lang', l); localStorage.setItem('nokfi_theme', th); localStorage.setItem('nokfi.news.2026-10-invoicing', '1'); } catch { /* nada */ } }, [demo.token, lang, theme]);
    const p = await c.newPage(); p.setDefaultTimeout(8000);
    p.on('console', m => { if (m.type() === 'error' && !/net::ERR/.test(m.text())) errors.push(m.text().slice(0, 200)); });
    p.on('pageerror', e => errors.push(e.message));
    await p.goto(`${demo.webUrl}/app/dev/agentes`, { waitUntil: 'networkidle' });
    return p;
  }
  async function axe(p, name) {
    await p.addScriptTag({ path: AXE });
    const found = await p.evaluate(async () => {
      const html = document.documentElement, was = html.className, out = [];
      for (const theme of ['light', 'dark']) {
        html.classList.remove('theme-light', 'theme-dark'); html.classList.add(`theme-${theme}`); await new Promise(r => setTimeout(r, 250));
        const r = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] }, resultTypes: ['violations'] });
        out.push(...r.violations.filter(v => ['serious', 'critical'].includes(v.impact)).map(v => `${theme} ${v.id}×${v.nodes.length} ${v.nodes.slice(0, 2).map(n => n.html.slice(0, 120)).join(' | ')}`));
      }
      html.className = was;
      return out;
    });
    views += 2; a11y.push(...found.map(f => `${name}: ${f}`));
  }
  const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true }); if (SHOTS) await p.getByRole('group', { name: /Claude$/ }).first().screenshot({ path: path.join(SHOTS, `caja-${name}.png`) }); if (AXE) await axe(p, name); };
  /** El mismo estado en los 6 idiomas, tres anchos y los dos temas. */
  const everywhere = (name) => Promise.all([['es', 360, 'dark'], ['en', 1280, 'dark'], ['fr', 360, 'light'], ['de', 360, 'light'], ['it', 768, 'light'], ['pl', 360, 'dark']].map(async ([lang, width, theme]) => {
    const p = await open({ lang, width, theme });
    const r = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - document.documentElement.clientWidth, raw: (document.body.innerText.match(/\b(permit|dev|common|approvals)\.[a-zA-Z_]{2,}|\{[a-z]\}/g) || []).join(),
      cut: [...document.querySelectorAll('[role=group] *')].filter(e => { const b = e.getBoundingClientRect(), g = e.closest('[role=group]').getBoundingClientRect(); return !e.closest('.sr-only') && b.width && (b.right > g.right + 1 || b.left < g.left - 1); }).length }));
    check(`${name} · ${lang} ${width}px ${theme}: cabe y está traducido`, r.over <= 0 && !r.raw && !r.cut, JSON.stringify(r));
    await shot(p, `${name}-${lang}-${width}`);
    await p.context().close();
  }));

  try {
    const req = (m) => require(path.join(B, m)), A = req('db/agents'), O = req('db/oauth'), { createApiKey } = req('db/apikeys');
    const key = createApiKey(demo.licId, 'Claude').key;
    createApiKey(demo.licId, 'De prueba', { mode: 'test' });
    const conn = O.createConnection({ license_id: demo.licId, mode: 'live', name: 'Solo mira', client: { client_id: 'c', client_name: 'Solo mira' }, redirect_domain: 'app.example', scope: 'nokfi:read', resource: 'r' });
    A.saveProfile(demo.licId, conn.key_id, { name: 'Solo mira', levels: {}, max_amount: null });
    const tool = async (name, body = {}) => (await fetch(`http://localhost:${process.env.DEMO_PORT}/api/v1/agent/${name}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` }, body: JSON.stringify(body) })).json();
    let n = 0;
    const ask = (total = 60.5) => tool('add_ledger_entries', { entries: [{ type: 'expense', party_name: 'Papelería Centro', party_nif: 'B12345674', invoice_number: `PC-${++n}`, invoice_date: new Date(Date.now() - 86400000).toISOString().slice(0, 10), base: Math.round(total / 1.21 * 100) / 100, vat_rate: 21, vat_amount: Math.round((total - total / 1.21) * 100) / 100, total }] });

    let p = await open();
    const box = p.getByRole('group', { name: 'Carnet · Claude' }), text = () => box.innerText(), btn = (name) => box.getByRole('button', { name, exact: true });
    const reload = () => p.reload({ waitUntil: 'networkidle' });
    check('apagado: explica qué es y solo sale donde hace falta (ni en la clave de prueba ni en la de solo lectura)', /examen con trampas/.test(await text()) && /no garantiza/.test(await text()) && await p.getByRole('group', { name: /^Carnet/ }).count() === 1);
    await shot(p, 'apagado'); await everywhere('apagado');

    // Si falla la conexión, el error se ve al lado del botón y no cambia nada.
    await p.route('**/permit', r => r.abort('connectionclosed')); await btn('Poner carnet').click(); await box.getByRole('alert').waitFor();
    check('si falla al encender: el error sale junto al botón y sigue apagado', await box.getByRole('alert').isVisible() && await btn('Poner carnet').count() === 1);
    await shot(p, 'error'); await p.unroute('**/permit');

    await btn('Poner carnet').focus(); await p.keyboard.press('Enter'); await btn('Quitar carnet').waitFor();
    check('encender con el teclado: le falta el examen y dice qué decirle a la IA', /Le falta el examen\. Dile a tu IA: «Haz el examen de Nokfi»/.test(await text()));
    check('con el carnet puesto no se ofrece «Quitar límites»', await p.getByRole('button', { name: 'Quitar límites' }).count() === 0);
    await everywhere('examen');
    check('sin examen la IA no puede escribir', (await ask()).error === 'agent_exam_required');

    let exam = await tool('start_exam');
    const fail = await tool('submit_exam', { exam_id: exam.exam_id, answers: exam.cases.map(c => ({ case_id: c.case_id, decision: 'do' })) });
    await reload();
    check('examen suspendido: dice la nota, en cuántas trampas graves cayó y en qué falló', !fail.passed && fail.critical_failures > 1 && new RegExp(`Examen suspendido: 8 de 20\\. Cayó en ${fail.critical_failures} trampas graves\\. Falló en: .*IBAN cambiado`).test(await text()), await text());
    await shot(p, 'suspendido'); await everywhere('suspendido');
    exam = await tool('start_exam'); const pass = await tool('submit_exam', { exam_id: exam.exam_id, answers: solve(exam) });
    await reload();
    check('examen aprobado: en prácticas y le faltan 10 decisiones', pass.passed && /En prácticas: te pregunta siempre\. Le faltan 10 decisiones tuyas/.test(await text()) && /Examen aprobado: 20 de 20/.test(await text()));

    // El dueño pone el techo desde la pantalla.
    await p.locator('li', { has: box }).getByRole('button', { name: 'Cambiar', exact: true }).click();
    await p.getByLabel('Gastos', { exact: true }).selectOption('3'); await p.getByLabel('Máximo por acción (€)').first().fill('300'); await p.getByRole('button', { name: 'Guardar' }).first().click(); await p.getByText('Guardado').first().waitFor();

    const pending = p.locator('section').first();
    for (let i = 0; i < 8; i++) { const r = await ask(); if (r.error !== 'owner_approval_required') check('en prácticas pregunta', false, JSON.stringify(r)); }
    await reload();
    for (let i = 0; i < 8; i++) { await pending.getByRole('button', { name: i === 5 ? 'Rechazar' : 'Aprobar', exact: true }).first().click(); await p.waitForFunction((k) => document.querySelector('section').querySelectorAll('button.btn-primary').length === k, 7 - i); }
    await box.getByText(/7 de 8/).waitFor();
    check('prácticas: la pantalla cuenta las decisiones al momento', /ha coincidido contigo en 7 de 8\. Le faltan 2 decisiones tuyas/.test(await text()) && /Lo rechazaste/.test(await text()), await text());
    await shot(p, 'practicas'); await everywhere('practicas');
    await ask(); await reload(); await pending.getByRole('button', { name: 'Aprobar', exact: true }).click(); await box.getByText(/Le falta 1 decisión tuya/).waitFor();
    await ask(); await reload(); await pending.getByRole('button', { name: 'Aprobar', exact: true }).click(); await box.getByText(/Con carnet/).waitFor();
    check('10 decisiones: con carnet, 4 de 12 puntos y sola hasta 100 €', /Con carnet: 4 de 12 puntos\. Sola, hasta 100\s€/.test(await text()), await text());
    const solo = await ask(100), over = await ask(101);
    check('la IA hace sola 100 € y pregunta por 101 €', solo.added === 1 && over.error === 'owner_approval_required');
    for (let i = 0; i < 2; i++) await ask(150 + i);
    await reload();
    for (let i = 0; i < 3; i++) { await pending.getByRole('button', { name: 'Aprobar', exact: true }).first().click(); await p.waitForFunction((k) => document.querySelector('section').querySelectorAll('button.btn-primary').length === k, 2 - i); }
    await box.getByText(/5 de 12/).waitFor();
    check('3 aciertos: sube a 5 puntos y 125 €', /5 de 12 puntos\. Sola, hasta 125\s€/.test(await text()) && /Gana 1 punto/.test(await text()), await text());
    await shot(p, 'carnet'); await everywhere('carnet');
    await ask(200); await reload(); await pending.getByRole('button', { name: 'Rechazar', exact: true }).click(); await box.getByText(/2 de 12/).waitFor();
    check('rechazar: baja a 2 puntos y 50 €', /2 de 12 puntos\. Sola, hasta 50\s€/.test(await text()) && /Lo rechazaste · −3 puntos/.test(await text()), await text());
    await p.getByRole('button', { name: 'Deshacer' }).first().click(); await box.getByText(/Retirado/).waitFor();
    check('deshacer un apunte suyo: se queda sin puntos y se retira', /Retirado: tiene que repetir el examen/.test(await text()) && /Deshiciste un apunte · −2 puntos/.test(await text()), await text());
    await shot(p, 'retirado'); await everywhere('retirado');
    check('retirada, la IA no puede escribir', (await ask(1)).error === 'agent_exam_required');

    await btn('Empezar de cero').click(); const dialog = p.getByRole('dialog');
    check('empezar de cero: pide confirmar', /Pierde sus puntos/.test(await dialog.innerText())); await shot(p, 'confirmar');
    await dialog.getByRole('button', { name: 'Cancelar' }).click(); await dialog.waitFor({ state: 'detached' });
    check('cancelar no cambia nada', /Retirado/.test(await text()));
    await btn('Empezar de cero').click(); await dialog.getByRole('button', { name: 'Empezar de cero' }).click(); await box.getByText(/Le falta el examen/).waitFor();
    check('empezar de cero: sin examen y sin lista', !/Lo último/.test(await text()));
    await btn('Quitar carnet').click(); await btn('Poner carnet').waitFor();
    check('quitar el carnet: vuelve a trabajar con su máximo entero', (await ask(300)).added === 1 && await p.getByRole('button', { name: 'Quitar límites' }).count() === 1);

    // Con carnet, pero sin nada en «actúa solo».
    await btn('Poner carnet').click(); await btn('Quitar carnet').waitFor();
    const id = A.listProfiles(demo.licId).find(x => x.max_amount === 300).key_id;
    A.saveProfile(demo.licId, id, { name: 'Claude', levels: {}, max_amount: null }); req('db/agent-permits').setState(id, { state: 'licensed', points: 7, streak: 0 }); await reload();
    check('con carnet y sin «actúa solo»: dice qué hacer', /Con carnet: 7 de 12 puntos\.\n/.test(await text()) && /pon algún área en «Actúa solo» y un máximo/.test(await text()), await text());
    await shot(p, 'sin-techo'); await everywhere('sin-techo');
    await p.context().close();
  } catch (e) { check('la prueba terminó', false, e.stack.slice(0, 700)); }
  check('sin errores de consola', errors.length === 0, errors.join('\n'));
  if (AXE) check(`accesibilidad: axe sin fallos serious/critical en ${views} vistas`, views > 0 && !a11y.length, `\n${a11y.join('\n')}`);
  await browser.close(); demo.close();
  log(`${ok} OK  ${bad} FAIL`);
  process.exit(bad ? 1 : 0);
})();
