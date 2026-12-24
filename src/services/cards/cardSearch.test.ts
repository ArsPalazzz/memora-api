import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  escapeCardSearchLike,
  isValidCardSearchQuery,
  normalizeCardSearchQuery,
} from './cardSearch';

describe('card search query helpers', () => {
  it('normalizes case and whitespace', () => {
    assert.equal(normalizeCardSearchQuery('  Hello   World  '), 'hello world');
  });

  it('escapes LIKE wildcards', () => {
    assert.equal(escapeCardSearchLike('100%_done\\'), '100\\%\\_done\\\\');
  });

  it('requires a partial query of reasonable length', () => {
    assert.equal(isValidCardSearchQuery('a'), false);
    assert.equal(isValidCardSearchQuery('ab'), true);
    assert.equal(isValidCardSearchQuery('x'.repeat(81)), false);
  });
});
