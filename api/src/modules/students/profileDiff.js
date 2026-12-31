const { isDeepStrictEqual } = require('node:util');
const plain = value => value != null && typeof value === 'object' && !Array.isArray(value);
const keyed = value => Array.isArray(value) && value.every(item => plain(item) && typeof item.id === 'string');
const safeKey = key => !['__proto__', 'prototype', 'constructor'].includes(key);
const boxed = value => value === undefined ? { exists: false } : { exists: true, value };

function diff(before, after, path = []) {
  if (isDeepStrictEqual(before, after)) return [];
  if (plain(before) && plain(after)) {
    return [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(safeKey)
      .flatMap(key => diff(before[key], after[key], [...path, key]));
  }
  if (keyed(before) && keyed(after)) {
    const left = new Map(before.map(item => [item.id, item]));
    const right = new Map(after.map(item => [item.id, item]));
    if (!isDeepStrictEqual([...left.keys()].filter(id => right.has(id)), [...right.keys()].filter(id => left.has(id)))) {
      return [{ path, before: boxed(before), after: boxed(after) }];
    }
    return [...new Set([...left.keys(), ...right.keys()])]
      .flatMap(id => diff(left.get(id), right.get(id), [...path, { id }]));
  }
  return [{ path, before: boxed(before), after: boxed(after) }];
}

const valueAt = (node, key) => typeof key === 'string' ? node?.[key] : node?.find?.(item => item.id === key.id);
const get = (root, path) => path.reduce(valueAt, root);

function apply(root, changes) {
  for (const { path, after } of changes) {
    const parent = get(root, path.slice(0, -1));
    const last = path.at(-1);
    if (typeof last === 'string') {
      if (after.exists) parent[last] = structuredClone(after.value);
      else delete parent[last];
    } else {
      const index = parent.findIndex(item => item.id === last.id);
      if (!after.exists) { if (index >= 0) parent.splice(index, 1); }
      else if (index < 0) parent.push(structuredClone(after.value));
      else parent[index] = structuredClone(after.value);
    }
  }
}

function conflicts(root, changes) {
  return changes.some(({ path, before }) =>
    get(root, path.slice(0, -1)) == null || !isDeepStrictEqual(boxed(get(root, path)), before)
  );
}

module.exports = { diff, apply, conflicts };
