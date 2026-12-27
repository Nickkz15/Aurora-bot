import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getLogsStatus } from '../src/systems/moderationLogs.js';

describe('logs status', () => {
  it('returns structured category status', () => {
    const st = getLogsStatus();
    assert.ok('members' in st);
    assert.ok('messages' in st);
    assert.ok('moderation' in st);
    assert.ok('server' in st);
    assert.ok('voice' in st);
    assert.equal(typeof st.messages.includeContent, 'boolean');
  });
});
