import test from 'node:test';
import assert from 'node:assert/strict';
import { redactSecrets, buildBugPrompt } from './prompt-builder.js';

test('redactSecrets strips Bearer tokens, OpenAI/GitHub keys, and emails locally', () => {
  const sample = 'Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.abcdef123456.sig9876543210 sk-live1234567890abcdef user@example.com';
  const res = redactSecrets(sample);
  assert.ok(!res.text.includes('sk-live1234567890abcdef'));
  assert.ok(!res.text.includes('user@example.com'));
  assert.ok(res.text.includes('[REDACTED_TOKEN]'));
  assert.ok(res.text.includes('[REDACTED_API_KEY]'));
  assert.ok(res.text.includes('[REDACTED_EMAIL]'));
  assert.ok(res.redactedCount >= 3);
});

test('buildBugPrompt emits clean structured XML bug report and tracks redaction count', () => {
  const out = buildBugPrompt({
    stack: 'Next.js / React (TypeScript)',
    summary: 'Checkout button hangs on 500 response',
    expected: 'Show retry toast and re-enable button',
    actual: 'Spinner stays stuck forever',
    consoleError: 'TypeError: Cannot read properties of undefined (reading id)',
    failedNetwork: 'POST /api/checkout 500 Authorization: Bearer secret_token_12345678',
    redact: true,
    requireRegressionTest: true
  });
  assert.ok(out.prompt.includes('<bug_report>'));
  assert.ok(out.prompt.includes('<failed_network_request>'));
  assert.ok(out.prompt.includes('minimal regression test'));
  assert.ok(!out.prompt.includes('secret_token_12345678'));
  assert.ok(out.redactedCount >= 1);
});
