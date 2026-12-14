import test from 'node:test';
import assert from 'node:assert/strict';
import { handler as chat } from '../netlify/functions/chat.mjs';
import { handler as health } from '../netlify/functions/health.mjs';

test('health function reports status without exposing the API key', async () => {
  const oldAccount = process.env.CLOUDFLARE_ACCOUNT_ID;
  const oldToken = process.env.CLOUDFLARE_API_TOKEN;
  process.env.CLOUDFLARE_ACCOUNT_ID = 'test-account';
  process.env.CLOUDFLARE_API_TOKEN = 'never-return-this-secret';
  try {
    const response = await health({ httpMethod: 'GET' });
    const body = JSON.parse(response.body);
    assert.equal(response.statusCode, 200);
    assert.equal(body.aiConfigured, true);
    assert.equal(body.researchConfigured, false);
    assert.equal(body.provider, 'cloudflare-workers-ai');
    assert.equal(response.body.includes('never-return-this-secret'), false);
  } finally {
    if (oldAccount === undefined) delete process.env.CLOUDFLARE_ACCOUNT_ID; else process.env.CLOUDFLARE_ACCOUNT_ID = oldAccount;
    if (oldToken === undefined) delete process.env.CLOUDFLARE_API_TOKEN; else process.env.CLOUDFLARE_API_TOKEN = oldToken;
  }
});

test('chat function rejects methods other than POST', async () => {
  const response = await chat({ httpMethod: 'GET', headers: {} });
  assert.equal(response.statusCode, 405);
});

test('chat function rejects invalid JSON', async () => {
  const response = await chat({ httpMethod: 'POST', headers: { 'x-nf-client-connection-ip': 'test-invalid-json' }, body: '{' });
  assert.equal(response.statusCode, 400);
  assert.equal(JSON.parse(response.body).ok, false);
});

test('chat function rejects missing messages array', async () => {
  const response = await chat({ httpMethod: 'POST', headers: { 'x-nf-client-connection-ip': 'test-no-messages' }, body: '{}' });
  assert.equal(response.statusCode, 400);
});
