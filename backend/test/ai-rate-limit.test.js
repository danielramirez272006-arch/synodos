const test = require('node:test');
const assert = require('node:assert/strict');

process.env.DB_CLIENT = 'sqlite';
process.env.SQLITE_DB_PATH = ':memory:';
process.env.NODE_ENV = 'test';

const { aiLimiter, registry } = require('../src/shared/middlewares/rate-limiter');

function sendAiRequest(userId, role = 'client', ip = '10.2.0.5') {
  let passed = false;
  let statusCode = 200;
  const headers = {};
  const req = { headers: { 'x-test-rate-limit': '1' }, socket: { remoteAddress: ip }, user: { id: userId, role } };
  const res = {
    setHeader(name, value) { headers[name] = value; },
    status(code) { statusCode = code; return this; },
    json() { return this; },
  };
  aiLimiter(req, res, () => { passed = true; });
  return { passed, statusCode, headers };
}

test('el límite de IA combina cuota por usuario con techo por IP e incluye administradores', () => {
  registry.reset();

  for (let request = 0; request < 30; request += 1) {
    assert.equal(sendAiRequest('user-a').passed, true);
  }
  const overUserLimit = sendAiRequest('user-a');
  assert.equal(overUserLimit.statusCode, 429);
  assert.equal(overUserLimit.headers['X-RateLimit-Limit'], 30);

  // Dos cuentas en la misma red tienen cuotas individuales independientes.
  assert.equal(sendAiRequest('user-b').passed, true);

  // Las cuentas de administración pasan por las mismas cuotas.
  for (let request = 0; request < 30; request += 1) {
    assert.equal(sendAiRequest('admin-a', 'admin').passed, true);
  }
  assert.equal(sendAiRequest('admin-a', 'admin').statusCode, 429);

  for (let request = 0; request < 30; request += 1) {
    assert.equal(sendAiRequest('user-c').passed, true);
  }
  for (let request = 0; request < 27; request += 1) {
    assert.equal(sendAiRequest('user-d').passed, true);
  }
  const overIpLimit = sendAiRequest('user-d');
  assert.equal(overIpLimit.statusCode, 429);
  assert.equal(overIpLimit.headers['X-RateLimit-Limit'], 120);

  registry.reset();
});
