const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

process.env.DB_CLIENT = 'sqlite';
process.env.SQLITE_DB_PATH = ':memory:';
process.env.NODE_ENV = 'test';

const app = require('../src/app');
const { runMigrations, execute, query } = require('../src/shared/config/database');
const { generateToken } = require('../src/shared/middlewares/auth-role-guard');

async function requestApp(method, path, token, body) {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  try {
    const response = await fetch(`http://127.0.0.1:${port}${path}`, {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return { status: response.status, body: await response.json() };
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('Reportes de locales: persiste barreras y aplica solo correcciones estructuradas', async () => {
  await runMigrations();
  await execute("INSERT OR IGNORE INTO users (id, name, email, password_hash, role) VALUES ('usr_place_report_client', 'Reportero', 'reporter@tests.local', 'test-hash', 'client')");
  await execute("INSERT OR IGNORE INTO users (id, name, email, password_hash, role) VALUES ('usr_place_report_admin', 'Admin Reportes', 'admin-reports@tests.local', 'test-hash', 'admin')");
  await execute("INSERT OR IGNORE INTO places (id, name, category, lat, lng, schedule_info, attributes_metadata) VALUES ('place_report_test', 'Local de prueba', 'cafe', 9.93, -84.08, 'Horario anterior', '{\"other\":true}')");

  const clientToken = generateToken({ id: 'usr_place_report_client', email: 'reporter@tests.local', role: 'client' });
  const adminToken = generateToken({ id: 'usr_place_report_admin', email: 'admin-reports@tests.local', role: 'admin' });

  const unauthenticated = await requestApp('POST', '/api/a11y/barrier-report', null, {
    lat: 9.93, lng: -84.08, description: 'Rampa bloqueada',
  });
  assert.equal(unauthenticated.status, 401);

  const barrier = await requestApp('POST', '/api/a11y/barrier-report', clientToken, {
    place_id: 'place_report_test', lat: 9.93, lng: -84.08,
    barrier_type: 'blocked_ramp', description: 'La rampa de entrada está bloqueada.',
  });
  assert.equal(barrier.status, 201);
  assert.equal(barrier.body.data.status, 'pending');
  assert.equal(barrier.body.data.reporter_user_id, 'usr_place_report_client');
  const storedBarrier = await query('SELECT * FROM accessibility_barrier_reports WHERE id = ?', [barrier.body.data.report_id]);
  assert.equal(storedBarrier.length, 1);

  const adminQueue = await requestApp('GET', '/api/admin/accessibility/barrier-reports?status=pending', adminToken);
  assert.equal(adminQueue.status, 200);
  assert.ok(adminQueue.body.data.some((report) => report.id === barrier.body.data.report_id));
  const reviewed = await requestApp('PATCH', `/api/admin/accessibility/barrier-reports/${barrier.body.data.report_id}`, adminToken, { status: 'reviewed' });
  assert.equal(reviewed.status, 200);
  assert.equal(reviewed.body.data.reviewed_by, 'usr_place_report_admin');

  const correctionSubmission = await requestApp('POST', '/api/businesses/place-corrections', clientToken, {
    place_id: 'place_report_test',
    proposed_data: { schedule_info: 'Lun a sáb, 9:00 a. m. a 6:00 p. m.' },
  });
  assert.equal(correctionSubmission.status, 201);
  await execute('UPDATE place_corrections SET created_at = datetime(\'now\', \'-1 day\') WHERE id = ?', [correctionSubmission.body.data.id]);
  for (let index = 0; index < 55; index += 1) {
    await execute(
      `INSERT INTO place_corrections (id, place_id, proposed_data, status, submitted_by, created_at)
       VALUES (?, ?, ?, 'approved', ?, datetime('now'))`,
      [`cor_resolved_${index}`, 'place_report_test', JSON.stringify({ schedule_info: 'Horario resuelto' }), 'usr_place_report_admin']
    );
  }
  const pendingQueue = await requestApp('GET', '/api/admin/corrections?status=pending&limit=100', adminToken);
  assert.equal(pendingQueue.status, 200);
  assert.ok(pendingQueue.body.data.some((item) => item.id === correctionSubmission.body.data.id));
  assert.ok(pendingQueue.body.data.every((item) => item.status === 'pending'));
  const appliedFromFrontend = await requestApp('POST', `/api/admin/corrections/${correctionSubmission.body.data.id}/decision`, adminToken, { decision: 'approved' });
  assert.equal(appliedFromFrontend.status, 200);

  await execute(
    `INSERT INTO place_corrections (id, place_id, proposed_data, status, submitted_by)
     VALUES (?, ?, ?, 'pending', ?)`,
    ['cor_structured_test', 'place_report_test', JSON.stringify({ schedule_info: 'Lun a sáb, 9:00 a. m. a 6:00 p. m.' }), 'usr_place_report_client']
  );
  const approved = await requestApp('POST', '/api/admin/corrections/cor_structured_test/decision', adminToken, { decision: 'approved' });
  assert.equal(approved.status, 200);
  const updatedPlace = await query('SELECT schedule_info FROM places WHERE id = ?', ['place_report_test']);
  assert.equal(updatedPlace[0].schedule_info, 'Lun a sáb, 9:00 a. m. a 6:00 p. m.');

  await execute(
    `INSERT INTO place_corrections (id, place_id, proposed_data, status, submitted_by)
     VALUES (?, ?, ?, 'pending', ?)`,
    ['cor_pet_policy_test', 'place_report_test', JSON.stringify({ attributes_metadata: { pet_policy: { access_status: 'allowed' } } }), 'usr_place_report_client']
  );
  const approvedPolicy = await requestApp('POST', '/api/admin/corrections/cor_pet_policy_test/decision', adminToken, { decision: 'approved' });
  assert.equal(approvedPolicy.status, 200);
  const updatedPolicy = await query('SELECT attributes_metadata FROM places WHERE id = ?', ['place_report_test']);
  const metadata = typeof updatedPolicy[0].attributes_metadata === 'string'
    ? JSON.parse(updatedPolicy[0].attributes_metadata)
    : updatedPolicy[0].attributes_metadata;
  assert.equal(metadata.other, true);
  assert.equal(metadata.pet_policy.access_status, 'allowed');

  await execute(
    `INSERT INTO place_corrections (id, place_id, proposed_data, status, submitted_by)
     VALUES (?, ?, ?, 'pending', ?)`,
    ['cor_note_only_test', 'place_report_test', JSON.stringify({ note: 'Cambió el horario' }), 'usr_place_report_client']
  );
  const rejectedNoop = await requestApp('POST', '/api/admin/corrections/cor_note_only_test/decision', adminToken, { decision: 'approved' });
  assert.equal(rejectedNoop.status, 400);
  const remainsPending = await query('SELECT status FROM place_corrections WHERE id = ?', ['cor_note_only_test']);
  assert.equal(remainsPending[0].status, 'pending');
});
