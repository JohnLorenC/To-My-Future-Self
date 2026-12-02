const tags = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'SPAN', 'FONT', 'BR', 'DIV', 'P']);
const styles = new Map([
  ['color', /^(#[\da-f]{3,8}|rgba?\([\d.,%\s]+\))$/i],
  ['background-color', /^(#[\da-f]{3,8}|rgba?\([\d.,%\s]+\)|transparent)$/i],
  ['font-weight', /^(normal|bold|[1-9]00)$/],
  ['font-style', /^(normal|italic)$/],
  ['text-decoration-line', /^(none|underline|line-through)( (underline|line-through))?$/],
]);

// Parse in an inert template and rebuild only the tags and styles the editor uses.
export function formattedFragment(markup, multiline = false) {
  const source = document.createElement('template');
  source.innerHTML = markup;
  const output = document.createDocumentFragment();
  const pending = [{ source: source.content, target: output }];
  while (pending.length) {
    const { source, target } = pending.pop();
    const children = [];
    for (const node of source.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) {
        target.append(document.createTextNode(node.data));
        continue;
      }
      if (node.namespaceURI !== 'http://www.w3.org/1999/xhtml' || !tags.has(node.tagName)) continue;
      if (!multiline && node.tagName === 'BR') {
        target.append(' ');
        continue;
      }
      const tag = (['DIV', 'P'].includes(node.tagName) && !multiline) || node.tagName === 'FONT'
        ? 'span' : node.tagName.toLowerCase();
      const safe = document.createElement(tag);
      for (const [property, allowed] of styles) {
        const value = node.style.getPropertyValue(property);
        if (allowed.test(value)) safe.style.setProperty(property, value);
      }
      const legacyColor = node.tagName === 'FONT' && node.getAttribute('color');
      if (legacyColor && styles.get('color').test(legacyColor)) safe.style.color = legacyColor;
      target.append(safe);
      children.push({ source: node, target: safe });
    }
    pending.push(...children.reverse());
  }
  return output;
}

export function showFormatting(target, text, markup, multiline = false) {
  target.textContent = text;
  if (!markup) return target;
  const fragment = formattedFragment(markup, multiline);
  if (fragment.textContent.trim() || !text.trim()) target.replaceChildren(fragment);
  return target;
}

export function readFormatting(editor, multiline = false) {
  const holder = document.createElement('div');
  holder.append(formattedFragment(editor.innerHTML, multiline));
  const raw = editor.innerText;
  const text = multiline ? raw : raw.trim().replace(/\s*\n\s*/g, ' ');
  return {
    text,
    markup: text.trim() && holder.querySelector('b,strong,i,em,u,s,strike,[style]') ? holder.innerHTML : undefined,
  };
}

export function bindFormatting(toolbar, editors) {
  let editor = null;
  let range = null;
  function rememberSelection() {
    const selection = window.getSelection();
    if (!selection.rangeCount) return;
    const current = selection.getRangeAt(0);
    const field = editors.find(field => field.contains(current.commonAncestorContainer));
    if (field && document.activeElement === field) {
      editor = field;
      range = current.cloneRange();
    }
  }
  document.addEventListener('selectionchange', rememberSelection);
  for (const field of editors) {
    field.addEventListener('focus', rememberSelection);
    field.addEventListener('paste', event => {
      event.preventDefault();
      const text = event.clipboardData.getData('text/plain');
      document.execCommand('insertText', false, field.id === 'title' ? text.replace(/[\r\n]+/g, ' ') : text);
    });
    field.addEventListener('drop', event => event.preventDefault());
  }
  toolbar.addEventListener('mousedown', event => {
    rememberSelection();
    if (event.target.closest('button')) event.preventDefault();
  });
  function apply(command, value) {
    if (!editor || !range || !editor.contains(range.commonAncestorContainer)) return;
    const selected = range.cloneRange();
    editor.focus();
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(selected);
    document.execCommand('styleWithCSS', false, true);
    document.execCommand(command, false, value);
    rememberSelection();
  }
  toolbar.addEventListener('click', event => {
    const button = event.target.closest('button[data-command]');
    if (button) apply(button.dataset.command);
  });
  toolbar.addEventListener('change', event => {
    const select = event.target;
    if (select.value) apply(select.dataset.command, select.value);
    select.selectedIndex = 0;
  });
  return () => { editor = null; range = null; };
}
