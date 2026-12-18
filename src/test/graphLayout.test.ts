import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { computeGraphLayout } from '../git/graphLayout';

describe('computeGraphLayout', () => {
  it('lays out a linear history in a single lane', () => {
    const commits = [
      { oid: 'c3', parents: ['c2'] },
      { oid: 'c2', parents: ['c1'] },
      { oid: 'c1', parents: [] },
    ];

    const layout = computeGraphLayout(commits);
    assert.equal(layout.length, 3);
    assert.deepEqual(
      layout.map((n) => ({ lane: n.lane, width: n.width })),
      [
        { lane: 0, width: 1 },
        { lane: 0, width: 1 },
        { lane: 0, width: 1 },
      ],
    );
    assert.deepEqual(layout[0].outgoing, [{ fromLane: 0, toLane: 0, color: 0 }]);
    assert.deepEqual(layout[2].outgoing, []);
  });

  it('lays out a branch and merge commit across two lanes', () => {
    // m -> [c2, b1], c2 -> [c1], b1 -> [c1], c1 -> []
    const commits = [
      { oid: 'm', parents: ['c2', 'b1'] },
      { oid: 'c2', parents: ['c1'] },
      { oid: 'b1', parents: ['c1'] },
      { oid: 'c1', parents: [] },
    ];

    const layout = computeGraphLayout(commits);
    assert.equal(layout.length, 4);

    // Merge commit sits in lane 0 and fans out to lanes 0 and 1
    assert.equal(layout[0].lane, 0);
    assert.equal(layout[0].width, 2);
    assert.deepEqual(
      layout[0].outgoing.map((e) => e.toLane).sort(),
      [0, 1],
    );

    // c2 continues in lane 0, b1 sits in lane 1 and merges back to lane 0 (c1)
    assert.equal(layout[1].lane, 0);
    assert.equal(layout[2].lane, 1);
    assert.equal(layout[2].outgoing[0].toLane, 0);
    assert.equal(layout[3].lane, 0);
    assert.equal(layout[3].width, 1);
  });

  it('handles octopus merges and disconnected roots cleanly', () => {
    const commits = [
      { oid: 'octo', parents: ['p1', 'p2', 'p3'] },
      { oid: 'p1', parents: [] },
      { oid: 'p2', parents: [] },
      { oid: 'p3', parents: [] },
    ];

    const layout = computeGraphLayout(commits);
    assert.equal(layout[0].width, 3);
    assert.deepEqual(
      layout[0].outgoing.map((e) => e.toLane),
      [0, 1, 2],
    );
    assert.equal(layout[1].lane, 0);
    assert.equal(layout[2].lane, 0);
    assert.equal(layout[3].lane, 0);
  });

  it('maintains row-to-row continuity invariant and compacts filtered commits with missing parents', () => {
    const full = [
      { oid: 'm2', parents: ['c3', 'b2'] },
      { oid: 'c3', parents: ['c2'] },
      { oid: 'b2', parents: ['b1', 'c2'] },
      { oid: 'b1', parents: ['c1'] },
      { oid: 'c2', parents: ['c1'] },
      { oid: 'c1', parents: [] },
    ];
    const fullLayout = computeGraphLayout(full);
    for (let i = 0; i < fullLayout.length - 1; i += 1) {
      const outTargets = new Set(fullLayout[i].outgoing.map((e) => `${e.toLane}:${e.color}`));
      const nextIncoming = new Set(fullLayout[i + 1].incoming.map((l) => `${l.lane}:${l.color}`));
      assert.deepEqual(outTargets, nextIncoming);
    }

    // Filtered list where parent commits are omitted must not leak ghost lanes
    const filtered = [
      { oid: 'm2', parents: ['c3', 'b2'] },
      { oid: 'b1', parents: ['c1'] },
      { oid: 'c2', parents: ['c1'] },
    ];
    const filteredLayout = computeGraphLayout(filtered);
    assert.equal(Math.max(...filteredLayout.map((n) => n.width)), 1);
    assert.deepEqual(filteredLayout[0].outgoing, []);
    assert.deepEqual(filteredLayout[1].outgoing, []);
    assert.deepEqual(filteredLayout[2].outgoing, []);
  });
});
