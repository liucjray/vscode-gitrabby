import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { reachedEnd } from '../diffSteps';

describe('diffSteps', () => {
  it('detects when change navigation wrapped or could not move', () => {
    assert.equal(reachedEnd(1, 3, 10), false);
    assert.equal(reachedEnd(1, 10, 3), true);
    assert.equal(reachedEnd(1, 0, 0), true);
    assert.equal(reachedEnd(-1, 10, 3), false);
    assert.equal(reachedEnd(-1, 3, 10), true);
  });
});
