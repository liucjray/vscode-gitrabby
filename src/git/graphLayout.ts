import { Commit, GraphEdge, GraphLane, GraphNode } from './types';

interface ActiveLane {
  oid: string;
  color: number;
}

/**
 * Compute multi-lane branch/merge graph coordinates for a topologically ordered commit list.
 * Keeps pending parents in lanes and joins each row to the next by commit OID.
 */
export function computeGraphLayout(commits: readonly Pick<Commit, 'oid' | 'parents'>[]): GraphNode[] {
  const visibleOids = new Set(commits.map((commit) => commit.oid));
  let active: ActiveLane[] = [];
  const rows: GraphNode[] = [];
  let nextColor = 0;

  for (const commit of commits) {
    const beforeOids = new Set(active.map((entry) => entry.oid));
    if (!beforeOids.has(commit.oid)) {
      active.push({ oid: commit.oid, color: nextColor });
      nextColor += 1;
    }

    const laneMap = new Map<string, number>();
    let lane = -1;
    let color = 0;
    active.forEach((entry, index) => {
      laneMap.set(entry.oid, entry.color);
      if (entry.oid === commit.oid && lane === -1) {
        lane = index;
        color = entry.color;
      }
    });

    const below: ActiveLane[] = [
      ...active.slice(0, lane),
      ...active.slice(lane + 1),
    ];

    const visibleParents = commit.parents.filter((parent) => visibleOids.has(parent));
    let inserted = 0;
    for (let i = 0; i < visibleParents.length; i += 1) {
      const parent = visibleParents[i];
      if (laneMap.has(parent)) {
        continue;
      }
      const parentColor = i === 0 ? color : nextColor;
      if (i > 0) {
        nextColor += 1;
      }
      below.splice(lane + inserted, 0, { oid: parent, color: parentColor });
      laneMap.set(parent, parentColor);
      inserted += 1;
    }

    const positions = new Map<string, { lane: number; color: number }>();
    below.forEach((entry, index) => {
      positions.set(entry.oid, { lane: index, color: entry.color });
    });

    const incoming: GraphLane[] = [];
    active.forEach((entry, index) => {
      if (beforeOids.has(entry.oid)) {
        incoming.push({ lane: index, color: entry.color });
      }
    });

    const outgoing: GraphEdge[] = [];
    active.forEach((entry, index) => {
      if (entry.oid === commit.oid) {
        for (const parent of visibleParents) {
          const target = positions.get(parent);
          if (target) {
            outgoing.push({
              fromLane: index,
              toLane: target.lane,
              color: target.color,
            });
          }
        }
      } else {
        const target = positions.get(entry.oid);
        if (target) {
          outgoing.push({
            fromLane: index,
            toLane: target.lane,
            color: target.color,
          });
        }
      }
    });

    rows.push({
      lane,
      color,
      incoming,
      outgoing,
      width: Math.max(active.length, below.length),
    });

    active = below;
  }

  return rows;
}
