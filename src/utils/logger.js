import { env } from '../config/env.js';

const LEVELS = { error: 0, warn: 1, info: 2, debug: 3 };
const current = LEVELS[env.LOG_LEVEL] ?? LEVELS.info;

function safeSerialize(obj) {
  if (obj == null) return undefined;
  try {
    return JSON.parse(
      JSON.stringify(obj, (key, value) => {
        const k = String(key).toLowerCase();
        if (
          k.includes('token') ||
          k.includes('apikey') ||
          k.includes('api_key') ||
          k.includes('authorization') ||
          k.includes('password') ||
          k.includes('secret')
        ) {
          return '[redacted]';
        }
        if (typeof value === 'string' && value.length > 500) {
          return value.slice(0, 500) + '…';
        }
        return value;
      })
    );
  } catch {
    return String(obj);
  }
}

function log(level, message, meta) {
  if ((LEVELS[level] ?? 99) > current) return;
  const ts = new Date().toISOString();
  const line = meta !== undefined ? `${ts} [${level}] ${message} ${JSON.stringify(safeSerialize(meta))}` : `${ts} [${level}] ${message}`;
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
}

export const logger = {
  error: (msg, meta) => log('error', msg, meta),
  warn: (msg, meta) => log('warn', msg, meta),
  info: (msg, meta) => log('info', msg, meta),
  debug: (msg, meta) => log('debug', msg, meta)
};

export default logger;
