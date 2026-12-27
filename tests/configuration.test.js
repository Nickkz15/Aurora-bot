import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

describe('env parsing helpers (inline)', () => {
  it('parseBool-like behavior', () => {
    const parseBool = (value, defaultValue = false) => {
      if (value === undefined || value === null || value === '') return defaultValue;
      const v = String(value).trim().toLowerCase();
      if (['1', 'true', 'yes', 'on'].includes(v)) return true;
      if (['0', 'false', 'no', 'off'].includes(v)) return false;
      return defaultValue;
    };
    assert.equal(parseBool('true'), true);
    assert.equal(parseBool('0'), false);
    assert.equal(parseBool('', true), true);
  });

  it('parseIdList', () => {
    const parseIdList = (value) => {
      if (!value) return [];
      return String(value)
        .split(/[,\s]+/)
        .map((s) => s.trim())
        .filter((s) => /^\d{15,20}$/.test(s));
    };
    assert.deepEqual(parseIdList('123456789012345678, 987654321098765432'), [
      '123456789012345678',
      '987654321098765432'
    ]);
    assert.deepEqual(parseIdList('abc'), []);
  });
});
