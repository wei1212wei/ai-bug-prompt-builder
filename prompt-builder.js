/**
 * Local-First AI Coding Bug Report Prompt Builder & Secret Redactor
 * Pure ES module — redacts API keys, Bearer tokens, JWTs & emails locally
 * and formats a clean root-cause prompt for Claude Code, Cursor & Codex.
 */

export const STACK_PRESETS = [
  'Next.js / React (TypeScript)',
  'Chrome Extension (Manifest V3)',
  'Node.js / Express / API',
  'Python / FastAPI / Django',
  'Vanilla HTML / CSS / JS',
  'Other / Full-Stack'
];

export function redactSecrets(input = '') {
  let text = String(input || '');
  let redactedCount = 0;

  const rules = [
    // Bearer / JWT tokens
    { regex: /Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, replacement: 'Bearer [REDACTED_TOKEN]' },
    { regex: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, replacement: '[REDACTED_JWT]' },
    // Common API key prefixes (OpenAI, Stripe, GitHub, AWS, Google)
    { regex: /\b(sk-[A-Za-z0-9_-]{16,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{30,})\b/g, replacement: '[REDACTED_API_KEY]' },
    // Key=value secret assignments
    { regex: /\b(api[_-]?key|secret|password|token|authorization)\s*[:=]\s*['"]?([A-Za-z0-9_\-./+]{8,})['"]?/gi, replacement: '$1=[REDACTED]' },
    // Emails
    { regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, replacement: '[REDACTED_EMAIL]' }
  ];

  for (const rule of rules) {
    text = text.replace(rule.regex, (...args) => {
      redactedCount += 1;
      if (rule.replacement.includes('$1')) {
        return `${args[1]}=[REDACTED]`;
      }
      return rule.replacement;
    });
  }

  return { text, redactedCount };
}

export function buildBugPrompt({
  stack = STACK_PRESETS[0],
  summary = '',
  expected = '',
  actual = '',
  consoleError = '',
  failedNetwork = '',
  reproSteps = '',
  redact = true,
  requireRegressionTest = true
} = {}) {
  const processText = (s) => {
    const clean = String(s || '').trim();
    if (!clean) return { text: '', count: 0 };
    if (!redact) return { text: clean, count: 0 };
    const r = redactSecrets(clean);
    return { text: r.text, count: r.redactedCount };
  };

  let totalRedacted = 0;
  const take = (val) => {
    const r = processText(val);
    totalRedacted += r.count;
    return r.text;
  };

  const sSummary = take(summary) || '(Add a 1-sentence bug summary)';
  const sExpected = take(expected) || '(What should happen instead)';
  const sActual = take(actual) || '(What actually happens)';
  const sConsole = take(consoleError);
  const sNetwork = take(failedNetwork);
  const sRepro = take(reproSteps);

  const lines = [
    'You are debugging a production issue. Do NOT guess or rewrite unrelated files.',
    'Follow this strict workflow: (1) Identify the single root cause, (2) Explain why it occurs, (3) Propose the smallest safe diff' +
      (requireRegressionTest ? ', and (4) Write a minimal regression test proving the fix.' : '.'),
    '',
    '<bug_report>',
    `  <stack>${stack}</stack>`,
    `  <summary>${sSummary}</summary>`,
    `  <expected>${sExpected}</expected>`,
    `  <actual>${sActual}</actual>`
  ];

  if (sRepro) {
    lines.push('  <repro_steps>');
    lines.push(sRepro);
    lines.push('  </repro_steps>');
  }
  if (sConsole) {
    lines.push('  <console_error>');
    lines.push(sConsole);
    lines.push('  </console_error>');
  }
  if (sNetwork) {
    lines.push('  <failed_network_request>');
    lines.push(sNetwork);
    lines.push('  </failed_network_request>');
  }

  lines.push('</bug_report>');
  lines.push('');
  lines.push('Before editing code, state your root-cause hypothesis and list the exact files you plan to touch.');

  return {
    prompt: lines.join('\n'),
    redactedCount: totalRedacted,
    charCount: lines.join('\n').length
  };
}
