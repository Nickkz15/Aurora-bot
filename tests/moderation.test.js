import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  mapJudgmentToAction,
  formatDurationHuman,
  buildPunishmentMessage,
  EXILE_DURATION_MS,
  DISCORD_MAX_TIMEOUT_MS
} from '../src/systems/moderation/punishmentMap.js';
import { localHeuristicCheck } from '../src/systems/moderation/localHeuristics.js';
import { wasProcessed } from '../src/systems/moderation/processedGuard.js';

describe('punishmentMap', () => {
  it('maps ban/kick', () => {
    assert.equal(mapJudgmentToAction({ decision: 'infraction', punishment_type: 'ban', reason_short: 'x' }).action, 'ban');
    assert.equal(mapJudgmentToAction({ decision: 'infraction', punishment_type: 'kick', reason_short: 'x' }).action, 'kick');
  });

  it('maps exile variants to 24h timeout', () => {
    const a = mapJudgmentToAction({
      decision: 'infraction',
      punishment_type: 'exile',
      exile_kind: 'permanente',
      reason_short: 'exilio'
    });
    assert.equal(a.action, 'timeout');
    assert.equal(a.durationMs, EXILE_DURATION_MS);
    assert.equal(a.announceExile, true);
  });

  it('maps timeout minutes and rejects over 28 days', () => {
    const ok = mapJudgmentToAction({
      decision: 'infraction',
      punishment_type: 'timeout',
      duration_minutes: 120,
      reason_short: 'spam'
    });
    assert.equal(ok.action, 'timeout');
    assert.equal(ok.durationMs, 120 * 60 * 1000);

    const big = mapJudgmentToAction({
      decision: 'infraction',
      punishment_type: 'timeout',
      duration_minutes: (DISCORD_MAX_TIMEOUT_MS / 60000) + 10,
      reason_short: 'longo'
    });
    assert.equal(big.action, 'review');
  });

  it('ignores non-infraction', () => {
    assert.equal(mapJudgmentToAction({ decision: 'none' }), null);
  });

  it('formats duration and builds messages', () => {
    assert.match(formatDurationHuman(2 * 60 * 60 * 1000), /hora/);
    const msg = buildPunishmentMessage({
      action: 'timeout',
      durationMs: 3600000,
      reason: 'teste'
    });
    assert.match(msg, /1 hora|hora/);
    const exileMsg = buildPunishmentMessage({
      action: 'timeout',
      announceExile: true,
      reason: 'exilio',
      exileRoleMention: '<@&1574629452644614265>'
    });
    assert.match(exileMsg, /1 dia/);
    assert.match(exileMsg, /1574629452644614265/);
  });
});

describe('localHeuristics', () => {
  it('returns none for empty', () => {
    const j = localHeuristicCheck('  ');
    assert.equal(j.decision, 'none');
  });

  it('sends extreme repeat spam to AI assessment', () => {
    const chunk = 'mensagemspam12';
    const text = chunk.repeat(5) + 'xxxx';
    const j = localHeuristicCheck(text);
    assert.equal(j.decision, 'candidate');
    assert.equal(j.punishment_type, null);
  });
});

describe('duplicate processing guard', () => {
  it('wasProcessed starts false', () => {
    assert.equal(wasProcessed('nonexistent-msg-id-xyz'), false);
  });
});
