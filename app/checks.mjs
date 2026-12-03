import { empty, index, progress, update } from './goals.mjs';
import { load, readBackup, readBackupFile, save } from './storage.mjs';
import { formattedFragment } from './format.mjs';

const results = [];
function assert(condition, message) {
  if (!condition) throw new Error(message);
}
function rejects(operation) {
  try {
    operation();
  } catch {
    return;
  }
  throw new Error('Expected operation to reject.');
}
function check(label, run) {
  try {
    run();
    results.push(`PASS  ${label}`);
  } catch (error) {
    results.push(`FAIL  ${label} — ${error.message}`);
  }
}
function fixture() {
  let data = empty();
  for (const [id, parentId] of [
    ['root', null], ['a', 'root'], ['branch', 'root'], ['deep', 'branch'],
    ['b', 'deep'], ['c', 'deep'], ['d', 'deep'], ['other', null],
  ]) {
    data = update(data, { type: 'add', id, parentId, title: id, notes: '' });
  }
  return data;
}
const count = (data, id) => progress(index(data.goals)).get(id).percent;
const toggle = (data, id) => update(data, { type: 'toggle', id });

check('Uneven, four-level tree weights all terminal goals equally', () => {
  let data = toggle(fixture(), 'a');
  assert(count(data, 'root') === 25, 'Expected 25%.');
  for (const id of ['b', 'c', 'd']) data = toggle(data, id);
  assert(count(data, 'root') === 100, 'Expected 100%.');
  data = toggle(data, 'b');
  assert(count(data, 'root') === 75, 'Expected 75%.');
});
check('Reorder, move and delete preserve hierarchy and update progress', () => {
  let data = toggle(fixture(), 'a');
  data = update(data, { type: 'reorder', id: 'c', direction: -1 });
  assert(index(data.goals).children.get('deep')[0].id === 'c', 'Wrong order.');
  rejects(() => update(data, { type: 'move', id: 'branch', parentId: 'b' }));
  data = update(data, { type: 'move', id: 'branch', parentId: 'other' });
  assert(index(data.goals).path('b')[0].id === 'other', 'Descendant lost.');
  assert(count(data, 'root') === 100, 'Old parent progress is stale.');
  data = update(data, { type: 'delete', id: 'branch' });
  assert(!index(data.goals).byId.has('b') && data.goals.length === 3, 'Wrong subtree removed.');
  assert(count(data, 'other') === 0, 'Former parent should be incomplete.');
});
check('Completion history survives edits and repeat completion', () => {
  let data = toggle(fixture(), 'a');
  data = update(data, { type: 'add', id: 'child', parentId: 'a', title: 'Child', notes: 'Notes' });
  assert(count(data, 'a') === 0, 'Former terminal completion carried forward.');
  data = update(data, { type: 'edit', id: 'a', title: 'Renamed', notes: '' });
  data = toggle(data, 'child');
  const events = data.completionHistory.filter(event => event.goalId === 'a');
  assert(events.length === 2 && events[0].titleSnapshot === 'a'
    && events[1].pathSnapshot.join('/') === 'root/Renamed', 'History snapshots changed.');
});
check('JSON round trip and invalid backup validation', () => {
  const data = toggle(fixture(), 'a');
  const raw = JSON.stringify(data);
  assert(JSON.stringify(readBackup(raw)) === raw, 'Round trip differs.');
  rejects(() => readBackup('{'));
  rejects(() => readBackup(JSON.stringify({ ...data, schemaVersion: 2 })));
  rejects(() => readBackup(JSON.stringify({ ...data, goals: [...data.goals, data.goals[0]] })));
  for (const parentId of ['missing', 'b']) {
    const invalid = JSON.parse(raw);
    invalid.goals[0].parentId = parentId;
    rejects(() => readBackup(JSON.stringify(invalid)));
  }
});
const backupWithExtras = toggle(fixture(), 'a');
backupWithExtras.extra = 'test-only field';
backupWithExtras.goals[0].extra = 'test-only goal field';
backupWithExtras.completionHistory[0].extra = 'test-only history field';
const cleanBackup = await readBackupFile(new Blob([JSON.stringify(backupWithExtras)]));
check('Import drops unknown fields while keeping goals and completion records', () => {
  assert(!Object.hasOwn(cleanBackup, 'extra') && !Object.hasOwn(cleanBackup.goals[0], 'extra')
    && !Object.hasOwn(cleanBackup.completionHistory[0], 'extra'), 'An extra field survived.');
  assert(count(cleanBackup, 'root') === 25 && cleanBackup.completionHistory.length === 1, 'Goal data was lost.');
});
let oversizedWasRead = false;
const oversized = {
  size: 16 * 1024 * 1024 + 1,
  text() { oversizedWasRead = true; return JSON.stringify(empty()); },
};
const oversizedMessage = await readBackupFile(oversized).then(() => '', error => error.message);
check('Oversized backups are rejected before reading the file', () => {
  assert(!oversizedWasRead && oversizedMessage.includes('16 MiB'), 'The oversized file was read or accepted.');
});
check('Save failure preserves the last successful dataset', () => {
  let raw = null;
  const storage = { getItem: () => raw, setItem: (_key, value) => { raw = value; } };
  const data = fixture();
  save(data, storage);
  storage.setItem = () => { throw new Error('Quota exceeded'); };
  rejects(() => save(toggle(data, 'a'), storage));
  assert(JSON.stringify(load(storage)) === JSON.stringify(data), 'Saved dataset changed.');
});

check('Formatting survives backups and completion while older records still load', () => {
  let data = readBackup(JSON.stringify(fixture()));
  const titleMarkup = '<b>Focus</b>';
  const notesMarkup = '<i>First step</i>';
  data = update(data, { type: 'edit', id: 'a', title: 'Focus', notes: 'First step', titleMarkup, notesMarkup });
  data = readBackup(JSON.stringify(toggle(data, 'a')));
  const goal = index(data.goals).byId.get('a');
  assert(goal.titleMarkup === titleMarkup && goal.notesMarkup === notesMarkup, 'Goal formatting was lost.');
  assert(data.completionHistory[0].titleMarkup === titleMarkup, 'History formatting was lost.');
  data = update(data, { type: 'edit', id: 'a', title: 'Focus', notes: 'First step' });
  assert(!('titleMarkup' in index(data.goals).byId.get('a')), 'Formatting was not cleared.');
});
check('Completion dates can be set and corrected without changing progress or adding history', () => {
  let data = update(fixture(), { type: 'toggle', id: 'a', completedOn: '2024-02-29' });
  const getGoal = () => index(data.goals).byId.get('a');
  const getEvent = () => data.completionHistory.find(event => event.goalId === 'a');
  const recordedAt = getEvent().completedAt;
  assert(getGoal().completedOn === '2024-02-29' && getEvent().completedOn === '2024-02-29', 'Initial date was lost.');
  rejects(() => update(data, { type: 'set-completion-date', id: 'a', completedOn: '2025-02-29' }));
  rejects(() => update(data, { type: 'set-completion-date', id: 'root', completedOn: '2024-03-01' }));
  data = update(data, { type: 'set-completion-date', id: 'a', completedOn: '2024-03-01' });
  data = readBackup(JSON.stringify(data));
  assert(getGoal().completedOn === '2024-03-01' && getEvent().completedOn === '2024-03-01', 'Correction was lost.');
  assert(getEvent().completedAt === recordedAt && data.completionHistory.length === 1 && count(data, 'root') === 25,
    'Correcting the date changed progress or created a new event.');
  data = toggle(data, 'a');
  assert(!getGoal().completedOn && getEvent().completedOn === '2024-03-01', 'Reopening changed the prior event.');
  data = toggle(data, 'a');
  assert(!getGoal().completedOn && data.completionHistory.length === 2, 'New completion inherited its old date.');
});
if (typeof document !== 'undefined') {
  check('Only supported text formatting and colors render from backup HTML', () => {
    const fragment = formattedFragment('<img src="invalid" onerror="alert(1)"><script>bad</script>'
      + '<span onclick="alert(1)" style="color:#194e9c;background-image:url(invalid)">safe</span><b>bold</b>');
    const span = fragment.querySelector('span');
    assert(fragment.textContent === 'safebold' && fragment.querySelector('b'), 'Safe formatting was lost.');
    assert(span.style.color && !span.style.backgroundImage && !span.hasAttribute('onclick'), 'Unsafe attributes survived.');
    assert(!fragment.querySelector('img,script'), 'Unsafe elements survived.');
  });
}

const report = results.join('\n');
if (typeof document === 'undefined') console.log(report);
else document.getElementById('results').textContent = report;
if (results.some(row => row.startsWith('FAIL'))) throw new Error('Checks failed.');
