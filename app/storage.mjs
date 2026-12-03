import { empty, validate } from './goals.mjs';

const key = 'to-my-future-self';
const maxBackupSize = 16 * 1024 * 1024;
const goalFields = [
  'id', 'parentId', 'position', 'title', 'notes', 'completedAt', 'titleMarkup', 'notesMarkup', 'completedOn',
];
const historyFields = [
  'id', 'goalId', 'completedAt', 'titleSnapshot', 'pathSnapshot', 'titleMarkup', 'completedOn',
];

export function load(storage = localStorage) {
  const raw = storage.getItem(key);
  return raw === null ? empty() : readBackup(raw);
}

export function save(data, storage = localStorage) {
  storage.setItem(key, JSON.stringify(data));
}

export function readBackup(raw) {
  const data = validate(JSON.parse(raw));
  return {
    schemaVersion: data.schemaVersion,
    goals: data.goals.map(goal => backupFields(goal, goalFields)),
    completionHistory: data.completionHistory.map(event => backupFields(event, historyFields)),
  };
}

function backupFields(record, fields) {
  const clean = {};
  for (const field of fields) {
    if (Object.hasOwn(record, field)) clean[field] = record[field];
  }
  return clean;
}

export async function readBackupFile(file) {
  if (file.size > maxBackupSize) throw new Error('Backup files must be 16 MiB or smaller.');
  return readBackup(await file.text());
}

export function download(data) {
  const file = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'to-my-future-self.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
