type LogLevel = 'info' | 'warn' | 'error';

interface LogFields {
  event: string;
  message?: string;
  [key: string]: unknown;
}

const SENSITIVE_KEYS = /private|secret|witness|blinding|vault|password|token|key|proof|body|payload/i;

function sanitize(fields: LogFields): LogFields {
  const out: Record<string, unknown> = { ts: new Date().toISOString(), ...fields };
  for (const key of Object.keys(out)) {
    if (SENSITIVE_KEYS.test(key) && key !== 'event' && key !== 'message') {
      // Never allow witness material, request bodies, secrets, or full proofs in logs.
      out[key] = '[redacted]';
    }
  }
  return out as LogFields;
}

export function log(level: LogLevel, fields: LogFields): void {
  const payload = sanitize(fields);
  const line = JSON.stringify({ level, ...payload });
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
}

export const logger = {
  info: (fields: LogFields) => log('info', fields),
  warn: (fields: LogFields) => log('warn', fields),
  error: (fields: LogFields) => log('error', fields),
};
