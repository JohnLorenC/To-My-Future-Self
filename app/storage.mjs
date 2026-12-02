import { empty, validate } from './goals.mjs';

const key = 'to-my-future-self';

export function load(storage = localStorage) {
  const raw = storage.getItem(key);
  return raw === null ? empty() : readBackup(raw);
}

export function save(data, storage = localStorage) {
  storage.setItem(key, JSON.stringify(data));
}

export function readBackup(raw) {
  return validate(JSON.parse(raw));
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
