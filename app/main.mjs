import { empty, index, progress, update, validParent } from './goals.mjs';
import { download, load, readBackupFile, save } from './storage.mjs';
import { bindFormatting, readFormatting, showFormatting } from './format.mjs';

const $ = id => document.getElementById(id);
let data = empty();
let loadFailed = false;
let selected = null;
let editorParent = null;
let editing = null;
const collapsed = new Set();
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const calendarFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });

function localDay(date) {
  return [date.getFullYear().toString().padStart(4, '0'), date.getMonth() + 1, date.getDate()]
    .map(part => String(part).padStart(2, '0')).join('-');
}

function element(tag, value, className) {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  if (className) node.className = className;
  return node;
}

function button(label, run, className) {
  const node = element('button', label, className);
  node.type = 'button';
  node.addEventListener('click', run);
  return node;
}

function status(message, error = false) {
  $('status').textContent = message;
  $('status').classList.toggle('error', error);
}

function persist(next) {
  try {
    save(next);
  } catch {
    throw new Error('Could not save to browser storage.');
  }
  data = next;
}

function commit(action, selection = selected, focusId) {
  if (loadFailed) throw new Error('Import a valid backup before editing.');
  const next = update(data, action);
  if (next === data) return;
  persist(next);
  selected = selection;
  for (const goal of index(data.goals).path(selected)) collapsed.delete(goal.id);
  render();
  if (focusId) ($(focusId)?.disabled ? $('selected-goal') : $(focusId))?.focus();
  status('');
}

function run(action, selection, focusId) {
  try {
    commit(action, selection, focusId);
  } catch (error) {
    status(error.message, true);
  }
}

function renderCompletion(goal, panel, actions) {
  const complete = goal.completedAt !== null;
  const today = localDay(new Date());
  const date = element('input');
  date.type = 'date';
  date.id = 'completion-date';
  date.required = true;
  date.max = '9999-12-31';
  date.value = goal.completedOn ?? (complete ? localDay(new Date(goal.completedAt)) : today);
  const originalDate = date.value;
  const label = element('label', 'Completion date', 'completion-date');
  label.append(date);
  panel.append(label);

  const toggle = button(complete ? 'Mark incomplete' : 'Mark complete', () => {
    if (!complete && !date.reportValidity()) return;
    run({
      type: 'toggle', id: goal.id,
      completedOn: complete || date.value === today ? undefined : date.value,
    }, goal.id, 'toggle-completion');
  }, 'primary');
  toggle.id = 'toggle-completion';
  actions.append(toggle);

  if (complete) {
    const saveDate = button('Save date', () => {
      if (!date.reportValidity()) return;
      run({ type: 'set-completion-date', id: goal.id, completedOn: date.value }, goal.id, date.id);
    });
    saveDate.disabled = true;
    date.addEventListener('input', () => { saveDate.disabled = date.value === originalDate || !date.validity.valid; });
    actions.append(saveDate);
  }
}

function openEditor(parentId, goal = null) {
  editorParent = parentId;
  editing = goal?.id ?? null;
  $('editor-heading').textContent = goal ? 'Edit goal' : parentId === null ? 'New goal' : 'New subgoal';
  resetFormatting();
  showFormatting($('title'), goal?.title ?? '', goal?.titleMarkup);
  showFormatting($('notes'), goal?.notes ?? '', goal?.notesMarkup, true);
  $('editor-status').textContent = '';
  $('editor').showModal();
  $('title').focus();
}

function renderTree(tree, counts) {
  const container = $('tree');
  branches.clear();
  container.replaceChildren();
  const roots = tree.children.get(null);
  if (!roots) {
    container.append(element('p', 'Add a goal to start your tree.', 'quiet'));
    return;
  }
  const list = element('ul', undefined, 'tree');
  container.append(list);
  const groups = [{ list, goals: roots }];
  for (const group of groups) {
    for (const goal of group.goals) {
      const item = element('li');
      const row = element('div', undefined, 'goal-row');
      const children = tree.children.get(goal.id);
      if (children) {
        const expanded = !collapsed.has(goal.id);
        const toggle = button(expanded ? '−' : '+', () => {
          if (expanded) collapsed.add(goal.id);
          else collapsed.delete(goal.id);
          renderTree(tree, counts);
          branches.get(goal.id).focus();
        }, 'expand');
        toggle.setAttribute('aria-expanded', String(expanded));
        toggle.setAttribute('aria-label', `${expanded ? 'Collapse' : 'Expand'} ${goal.title}`);
        branches.set(goal.id, toggle);
        row.append(toggle);
        if (expanded) {
          const nested = element('ul');
          groups.push({ list: nested, goals: children });
          item.append(nested);
        }
      } else {
        row.append(element('span', undefined, 'expand-space'));
      }
      const choose = button(undefined, () => {
        selected = goal.id;
        render();
        $('selected-goal').focus();
      }, 'goal-name');
      if (goal.id === selected) {
        choose.id = 'selected-goal';
        choose.setAttribute('aria-current', 'true');
      }
      choose.append(showFormatting(element('span'), goal.title, goal.titleMarkup),
        element('span', `${counts.get(goal.id).percent}%`, 'percent'));
      row.append(choose);
      item.prepend(row);
      group.list.append(item);
    }
  }
}

const branches = new Map();

function renderDetail(tree, counts) {
  const panel = $('detail');
  panel.replaceChildren();
  const goal = tree.byId.get(selected);
  if (!goal) {
    panel.append(element('h2', 'Goal details'), element('p', 'Select a goal to see its details.', 'quiet'));
    return;
  }
  const path = tree.path(goal.id);
  if (path.length > 1) panel.append(element('p', path.slice(0, -1).map(item => item.title).join(' › '), 'path'));
  panel.append(showFormatting(element('h2'), goal.title, goal.titleMarkup));
  if (goal.notes) panel.append(showFormatting(element('div', undefined, 'notes'), goal.notes, goal.notesMarkup, true));
  const count = counts.get(goal.id);
  const meter = element('progress');
  meter.max = count.total;
  meter.value = count.done;
  meter.setAttribute('aria-label', 'Goal progress');
  const hasChildren = tree.children.has(goal.id);
  const description = hasChildren
    ? `${count.percent}% complete · ${count.done} of ${count.total} terminal goals`
    : (count.complete ? 'Complete' : 'Incomplete');
  panel.append(element('p', description, 'quiet'), meter);

  const actions = element('div', undefined, 'actions');
  actions.append(button('Edit goal', () => openEditor(goal.parentId, goal)),
    button('Add subgoal', () => openEditor(goal.id)));
  if (!hasChildren) renderCompletion(goal, panel, actions);
  const siblings = tree.children.get(goal.parentId);
  const position = siblings.indexOf(goal);
  for (const [label, direction, disabled] of [
    ['Move up', -1, position === 0],
    ['Move down', 1, position === siblings.length - 1],
  ]) {
    const id = direction === -1 ? 'move-up' : 'move-down';
    const reorder = button(label, () => run({ type: 'reorder', id: goal.id, direction }, selected, id));
    reorder.disabled = disabled;
    reorder.id = id;
    actions.append(reorder);
  }
  const moveLabel = element('label', 'Parent goal');
  const destinations = element('select');
  destinations.add(new Option('Top level', '0'));
  const parents = [null];
  for (const candidate of tree.byId.values()) {
    if (!validParent(tree, goal.id, candidate.id)) continue;
    const label = tree.path(candidate.id).map(item => item.title).join(' › ');
    destinations.add(new Option(label, String(parents.length)));
    parents.push(candidate.id);
  }
  destinations.selectedIndex = parents.indexOf(goal.parentId);
  const move = button('Move goal', () => run({
    type: 'move', id: goal.id, parentId: parents[destinations.selectedIndex],
  }, selected, 'selected-goal'));
  move.disabled = true;
  destinations.addEventListener('change', () => {
    move.disabled = parents[destinations.selectedIndex] === goal.parentId;
  });
  moveLabel.append(destinations);
  const remove = button('Delete goal', () => {
    const branch = [goal];
    for (const item of branch) {
      for (const child of tree.children.get(item.id) ?? []) branch.push(child);
    }
    const label = branch.length === 1 ? '1 goal' : `${branch.length} goals`;
    if (confirm(`Delete “${goal.title}”? This will remove ${label} from the tree.`)) {
      run({ type: 'delete', id: goal.id }, goal.parentId, goal.parentId === null ? 'add' : 'selected-goal');
    }
  }, 'danger');
  const organization = element('div', undefined, 'actions');
  organization.append(move, remove);
  panel.append(actions, moveLabel, organization);
}

function renderHistory() {
  const container = $('events');
  container.replaceChildren();
  if (!data.completionHistory.length) {
    container.append(element('p', 'Completed goals will appear here.', 'quiet'));
    return;
  }
  const list = element('ol', undefined, 'events');
  const events = data.completionHistory.map(event => ({
    event, day: event.completedOn ?? localDay(new Date(event.completedAt)),
  })).reverse().sort((a, b) => b.day.localeCompare(a.day) || b.event.completedAt.localeCompare(a.event.completedAt));
  for (const { event } of events) {
    const item = element('li');
    const formatted = event.completedOn
      ? calendarFormat.format(new Date(`${event.completedOn}T00:00:00Z`))
      : dateFormat.format(new Date(event.completedAt));
    const time = element('time', formatted);
    time.dateTime = event.completedOn ?? event.completedAt;
    item.append(showFormatting(element('strong'), event.titleSnapshot, event.titleMarkup), time);
    if (event.pathSnapshot.length > 1) {
      item.append(element('span', event.pathSnapshot.slice(0, -1).join(' › '), 'path'));
    }
    list.append(item);
  }
  container.append(list);
}

function render() {
  const tree = index(data.goals);
  const counts = progress(tree);
  renderTree(tree, counts);
  renderDetail(tree, counts);
  renderHistory();
  $('add').disabled = loadFailed;
  $('export').disabled = loadFailed;
}

function showHistory(show) {
  $('workspace').hidden = show;
  $('history').hidden = !show;
  $('goals-view').setAttribute('aria-pressed', String(!show));
  $('history-view').setAttribute('aria-pressed', String(show));
}

$('goals-view').onclick = () => showHistory(false);
$('history-view').onclick = () => showHistory(true);
$('add').onclick = () => openEditor(null);
$('cancel').onclick = () => $('editor').close();
const resetFormatting = bindFormatting($('formatting'), [$('title'), $('notes')]);
$('title').addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.isComposing) {
    event.preventDefault();
    $('goal-form').requestSubmit();
  }
});
$('goal-form').onsubmit = event => {
  event.preventDefault();
  const title = readFormatting($('title'));
  const notes = readFormatting($('notes'), true);
  if (!title.text) {
    $('editor-status').textContent = 'Enter a goal title.';
    $('title').focus();
    return;
  }
  const id = editing ?? crypto.randomUUID();
  try {
    commit({
      type: editing === null ? 'add' : 'edit', id, parentId: editorParent,
      title: title.text, notes: notes.text, titleMarkup: title.markup, notesMarkup: notes.markup,
    }, id);
    $('editor').close();
    $('selected-goal').focus();
  } catch (error) {
    $('editor-status').textContent = error.message;
  }
};

$('export').onclick = () => download(data);
$('import').onclick = () => $('backup-file').click();
$('backup-file').onchange = async () => {
  const file = $('backup-file').files[0];
  $('backup-file').value = '';
  if (!file) return;
  try {
    const next = await readBackupFile(file);
    if (!confirm(`Replace your current data with ${next.goals.length} goals and ${next.completionHistory.length} history entries from this file?`)) return;
    persist(next);
    loadFailed = false;
    selected = null;
    collapsed.clear();
    render();
    status('Backup imported.');
  } catch (error) {
    status(`Import failed. ${error.message}`, true);
  }
};

try {
  data = load();
} catch {
  loadFailed = true;
  status('Could not load your saved data. Check browser storage access or import a valid backup.', true);
}
render();
