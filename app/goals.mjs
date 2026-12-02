export const empty = () => ({ schemaVersion: 1, goals: [], completionHistory: [] });

export function index(goals) {
  const byId = new Map(goals.map(goal => [goal.id, goal]));
  const children = new Map();
  for (const goal of goals) {
    if (!children.has(goal.parentId)) children.set(goal.parentId, []);
    children.get(goal.parentId).push(goal);
  }
  for (const group of children.values()) group.sort((a, b) => a.position - b.position);
  const path = id => {
    const result = [];
    for (let goal = byId.get(id); goal; goal = byId.get(goal.parentId)) result.push(goal);
    return result.reverse();
  };
  return { byId, children, path };
}

export function progress(tree) {
  const counts = new Map();
  const ordered = [...(tree.children.get(null) ?? [])];
  for (const goal of ordered) {
    for (const child of tree.children.get(goal.id) ?? []) ordered.push(child);
  }
  for (const goal of ordered.reverse()) {
    const children = tree.children.get(goal.id);
    let done = Number(goal.completedAt !== null);
    let total = 1;
    if (children) {
      done = 0;
      total = 0;
      for (const child of children) {
        const count = counts.get(child.id);
        done += count.done;
        total += count.total;
      }
    }
    counts.set(goal.id, { done, total, complete: done === total, percent: Math.floor(100 * done / total) });
  }
  return counts;
}

export function validParent(tree, id, parentId) {
  return parentId === null || (tree.byId.has(parentId) && !tree.path(parentId).some(goal => goal.id === id));
}

export function nextPosition(tree, parentId) {
  return (tree.children.get(parentId)?.at(-1)?.position ?? -1) + 1;
}

export function update(data, action) {
  const before = index(data.goals);
  const oldCounts = progress(before);
  const next = structuredClone(data);
  const tree = index(next.goals);
  const goal = tree.byId.get(action.id);
  const now = new Date().toISOString();
  switch (action.type) {
    case 'add':
      if (!validParent(tree, action.id, action.parentId)) throw new Error('Choose an existing parent.');
      next.goals.push({
        id: action.id, parentId: action.parentId, position: nextPosition(tree, action.parentId),
        title: action.title, notes: action.notes, completedAt: null,
      });
      setMarkup(next.goals.at(-1), action);
      break;
    case 'edit':
      goal.title = action.title;
      goal.notes = action.notes;
      setMarkup(goal, action);
      break;
    case 'move':
      if (goal.parentId === action.parentId) return data;
      if (!validParent(tree, goal.id, action.parentId)) throw new Error('Choose a parent outside this branch.');
      goal.parentId = action.parentId;
      goal.position = nextPosition(tree, action.parentId);
      break;
    case 'reorder': {
      const siblings = tree.children.get(goal.parentId);
      const neighbor = siblings[siblings.indexOf(goal) + action.direction];
      if (!neighbor) return data;
      [goal.position, neighbor.position] = [neighbor.position, goal.position];
      break;
    }
    case 'toggle':
      if (tree.children.has(goal.id)) throw new Error('Complete the subgoals to complete this goal.');
      goal.completedAt = goal.completedAt ? null : now;
      break;
    case 'delete': {
      const removed = new Set([goal.id]);
      for (const id of removed) {
        for (const child of tree.children.get(id) ?? []) removed.add(child.id);
      }
      next.goals = next.goals.filter(item => !removed.has(item.id));
      break;
    }
    default:
      throw new Error('Unknown goal action.');
  }
  const after = index(next.goals);
  for (const goal of next.goals) {
    if (after.children.has(goal.id)) goal.completedAt = null;
  }
  const counts = progress(after);
  for (const goal of next.goals) {
    if (counts.get(goal.id).complete && !oldCounts.get(goal.id)?.complete) {
      next.completionHistory.push({
        id: crypto.randomUUID(), goalId: goal.id, completedAt: now,
        titleSnapshot: goal.title, pathSnapshot: after.path(goal.id).map(item => item.title),
        ...(goal.titleMarkup && { titleMarkup: goal.titleMarkup }),
      });
    }
  }
  return validate(next);
}

function setMarkup(goal, action) {
  for (const field of ['titleMarkup', 'notesMarkup']) {
    if (action[field] === undefined) delete goal[field];
    else goal[field] = action[field];
  }
}

export function validate(data) {
  const string = value => typeof value === 'string';
  const label = value => string(value) && !!value.trim();
  const markup = value => value === undefined || string(value);
  const date = value => string(value) && Number.isFinite(Date.parse(value))
    && new Date(value).toISOString() === value;
  const require = (condition, message) => { if (!condition) throw new Error(message); };
  require(data?.schemaVersion === 1, 'Unsupported JSON backup version.');
  require(Array.isArray(data.goals) && Array.isArray(data.completionHistory), 'The backup is missing goals or history.');
  const ids = new Set();
  for (const goal of data.goals) {
    require(goal && label(goal.id) && label(goal.title) && string(goal.notes)
      && markup(goal.titleMarkup) && markup(goal.notesMarkup)
      && (goal.parentId === null || label(goal.parentId))
      && Number.isSafeInteger(goal.position) && goal.position >= 0
      && (goal.completedAt === null || date(goal.completedAt)), 'Invalid goal record.');
    require(!ids.has(goal.id), 'Duplicate goal ID.');
    ids.add(goal.id);
  }
  const tree = index(data.goals);
  for (const [parent, siblings] of tree.children) {
    require(parent === null || ids.has(parent), 'A goal has a missing parent.');
    require(new Set(siblings.map(goal => goal.position)).size === siblings.length, 'Duplicate sibling position.');
    if (parent !== null) require(tree.byId.get(parent).completedAt === null, 'A parent has a terminal completion date.');
  }
  require(progress(tree).size === ids.size, 'The goal tree contains a cycle.');
  const events = new Set();
  for (const event of data.completionHistory) {
    require(event && label(event.id) && label(event.goalId) && date(event.completedAt)
      && label(event.titleSnapshot) && markup(event.titleMarkup) && Array.isArray(event.pathSnapshot)
      && event.pathSnapshot.every(label) && event.pathSnapshot.at(-1) === event.titleSnapshot, 'Invalid completion event.');
    require(!events.has(event.id), 'Duplicate completion event ID.');
    events.add(event.id);
  }
  return data;
}
