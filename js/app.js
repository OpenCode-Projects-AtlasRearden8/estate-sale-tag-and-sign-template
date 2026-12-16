(() => {
  'use strict';

  const STORAGE_VERSION = 1;
  const SAVE_DELAY_MS = 300;
  const motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  function storageGet(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (error) {
      return null;
    }
  }

  function storageSet(key, value) {
    try {
      window.localStorage.setItem(key, value);
      return true;
    } catch (error) {
      return false;
    }
  }

  function getText(element) {
    const raw = typeof element.innerText === 'string' ? element.innerText : element.textContent || '';
    return raw.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function upperFirst(value) {
    return value.charAt(0).toUpperCase() + value.slice(1);
  }

  function shorten(value, maxLength) {
    if (value.length <= maxLength) {
      return value;
    }
    return value.slice(0, maxLength - 3).trimEnd() + '...';
  }

  function closestFromEvent(event, selector) {
    return event.target instanceof Element ? event.target.closest(selector) : null;
  }

  function scrollToItem(element) {
    if (!element || typeof element.scrollIntoView !== 'function') {
      return;
    }
    const behavior = motionQuery && motionQuery.matches ? 'auto' : 'smooth';
    element.scrollIntoView({ block: 'nearest', behavior });
  }

  function insertPlainText(text) {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) {
      return false;
    }
    const range = selection.getRangeAt(0);
    range.deleteContents();
    const textNode = document.createTextNode(text);
    range.insertNode(textNode);
    range.setStartAfter(textNode);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
    return true;
  }

  function initPrintButtons() {
    document.querySelectorAll('button[data-action="print"]').forEach((button) => {
      button.addEventListener('click', () => {
        window.print();
      });
    });
  }

  function initCollection(container) {
    const storageKey = container.dataset.storageKey;
    const noun = container.dataset.noun || 'item';
    const template = document.getElementById(container.dataset.template || '');
    const sheetRoot = container.closest('[data-sheet-root]') || document;
    const status = sheetRoot.querySelector('[data-status]') || document.querySelector('[data-status]');
    const emptyState = sheetRoot.querySelector('[data-empty-state]') || document.querySelector('[data-empty-state]');

    if (!storageKey || !template || !template.content) {
      return;
    }

    let saveTimer = null;
    let storageAvailable = true;

    function setStatus(message, isError) {
      if (!status) {
        return;
      }
      status.textContent = message;
      status.classList.toggle('is-error', Boolean(isError));
    }

    function updateEmptyState(count) {
      if (emptyState) {
        emptyState.hidden = count > 0;
      }
    }

    function readItem(itemElement) {
      const fields = {};
      itemElement.querySelectorAll('[data-field]').forEach((field) => {
        const key = field.dataset.field;
        if (!key) {
          return;
        }
        if (field.matches('input[type="checkbox"]')) {
          fields[key] = field.checked;
        } else {
          fields[key] = getText(field);
        }
      });
      return fields;
    }

    function collectItems() {
      return Array.from(container.children)
        .filter((child) => child.classList.contains('print-item'))
        .map(readItem);
    }

    function getPrimaryName(itemElement) {
      const primaryField = template.dataset.primaryField || 'item';
      const field = itemElement.querySelector('[data-field="' + primaryField + '"]');
      return field ? getText(field) : '';
    }

    function updateItemLabels(itemElement) {
      if (!itemElement) {
        return;
      }
      const name = getPrimaryName(itemElement);
      const suffix = name ? ': ' + shorten(name, 60) : '';
      itemElement.querySelectorAll('[data-action="remove"]').forEach((button) => {
        button.setAttribute('aria-label', 'Remove ' + noun + suffix);
      });
      itemElement.querySelectorAll('[data-action="duplicate"]').forEach((button) => {
        button.setAttribute('aria-label', 'Duplicate ' + noun + suffix);
      });
    }

    function buildItem(fields) {
      const fragment = template.content.cloneNode(true);
      const itemElement = fragment.querySelector('.print-item');
      if (!itemElement) {
        return null;
      }
      itemElement.querySelectorAll('[data-field]').forEach((field) => {
        const key = field.dataset.field;
        const value = fields && Object.prototype.hasOwnProperty.call(fields, key) ? fields[key] : undefined;
        if (field.matches('input[type="checkbox"]')) {
          field.checked = value === true;
        } else if (typeof value === 'string' && value.length > 0) {
          field.textContent = value;
        } else {
          field.replaceChildren();
        }
      });
      updateItemLabels(itemElement);
      return itemElement;
    }

    function renderItems(items) {
      const fragment = document.createDocumentFragment();
      items.forEach((fields) => {
        if (!fields || typeof fields !== 'object') {
          return;
        }
        const itemElement = buildItem(fields);
        if (itemElement) {
          fragment.appendChild(itemElement);
        }
      });
      container.replaceChildren(fragment);
    }

    function persist(notice) {
      if (saveTimer) {
        window.clearTimeout(saveTimer);
        saveTimer = null;
      }
      const items = collectItems();
      const saved = storageSet(storageKey, JSON.stringify({ version: STORAGE_VERSION, items }));
      storageAvailable = saved;
      updateEmptyState(items.length);
      if (!saved) {
        setStatus('Browser storage is unavailable. Print now to keep your changes.', true);
        return;
      }
      setStatus(notice || 'Saved in this browser.', false);
    }

    function scheduleSave() {
      if (saveTimer) {
        window.clearTimeout(saveTimer);
      }
      saveTimer = window.setTimeout(() => {
        saveTimer = null;
        persist();
      }, SAVE_DELAY_MS);
    }

    function focusItem(itemElement) {
      const field = itemElement.querySelector('.print-card [contenteditable="true"], .print-card input[type="checkbox"]');
      if (!field || typeof field.focus !== 'function') {
        return;
      }
      field.focus({ preventScroll: true });
      scrollToItem(itemElement);
    }

    function addItem() {
      const itemElement = buildItem({});
      if (!itemElement) {
        return;
      }
      container.appendChild(itemElement);
      updateItemLabels(itemElement);
      persist(upperFirst(noun) + ' added. Saved in this browser.');
      focusItem(itemElement);
    }

    function duplicateItem(itemElement) {
      const copy = buildItem(readItem(itemElement));
      if (!copy) {
        return;
      }
      itemElement.insertAdjacentElement('afterend', copy);
      updateItemLabels(copy);
      persist('Copy of ' + noun + ' added. Saved in this browser.');
      focusItem(copy);
    }

    function removeItem(itemElement) {
      const fields = readItem(itemElement);
      const primaryField = template.dataset.primaryField || 'item';
      const name = typeof fields[primaryField] === 'string' ? fields[primaryField] : '';
      const prompt = name
        ? 'Remove ' + noun + ' "' + shorten(name, 50) + '"? This cannot be undone.'
        : 'Remove this ' + noun + '? This cannot be undone.';
      if (!window.confirm(prompt)) {
        return;
      }
      itemElement.remove();
      const remaining = collectItems().length;
      const notice = remaining > 0
        ? upperFirst(noun) + ' removed. Saved in this browser.'
        : 'Sheet is empty. Choose "Add ' + noun + '" to start again.';
      persist(notice);
    }

    function clearSheet() {
      const count = collectItems().length;
      if (count === 0) {
        setStatus('Nothing to clear. The sheet is already empty.', false);
        return;
      }
      const prompt = 'Clear all ' + noun + 's from this sheet? This cannot be undone.';
      if (!window.confirm(prompt)) {
        return;
      }
      container.replaceChildren();
      persist('Sheet cleared. Choose "Add ' + noun + '" to start fresh.');
    }

    const sampleItems = collectItems();

    function resetSamples() {
      const prompt = 'Restore the sample ' + noun + 's? Your current edits on this sheet will be replaced.';
      if (!window.confirm(prompt)) {
        return;
      }
      renderItems(sampleItems);
      persist('Sample ' + noun + 's restored. Saved in this browser.');
    }

    function loadSavedItems() {
      const raw = storageGet(storageKey);
      if (raw === null) {
        return { loaded: false, unreadable: false };
      }
      try {
        const parsed = JSON.parse(raw);
        const items = Array.isArray(parsed) ? parsed : parsed && Array.isArray(parsed.items) ? parsed.items : null;
        if (!items) {
          return { loaded: false, unreadable: true };
        }
        renderItems(items);
        return { loaded: true, unreadable: false };
      } catch (error) {
        return { loaded: false, unreadable: true };
      }
    }

    const result = loadSavedItems();
    container.querySelectorAll('.print-item').forEach(updateItemLabels);
    updateEmptyState(collectItems().length);

    if (result.loaded) {
      setStatus('Loaded your saved ' + noun + 's from this browser.', false);
    } else if (result.unreadable) {
      setStatus('Saved data could not be read, so the sample ' + noun + 's are showing.', true);
    } else {
      setStatus('Sample ' + noun + 's loaded. Edit any field; changes save in this browser.', false);
    }

    sheetRoot.addEventListener('click', (event) => {
      const button = closestFromEvent(event, 'button[data-action]');
      if (!button || !sheetRoot.contains(button)) {
        return;
      }
      const action = button.dataset.action;
      if (action === 'print') {
        if (saveTimer) {
          persist();
        }
        return;
      }
      if (action === 'add') {
        addItem();
        return;
      }
      if (action === 'clear') {
        clearSheet();
        return;
      }
      if (action === 'reset') {
        resetSamples();
        return;
      }
      const itemElement = button.closest('.print-item');
      if (!itemElement || !container.contains(itemElement)) {
        return;
      }
      if (action === 'duplicate') {
        duplicateItem(itemElement);
      } else if (action === 'remove') {
        removeItem(itemElement);
      }
    });

    container.addEventListener('input', (event) => {
      const field = closestFromEvent(event, '[contenteditable="true"]');
      if (!field || !container.contains(field)) {
        return;
      }
      updateItemLabels(field.closest('.print-item'));
      scheduleSave();
    });

    container.addEventListener('change', (event) => {
      if (event.target instanceof HTMLInputElement && event.target.matches('input[type="checkbox"]')) {
        scheduleSave();
      }
    });

    container.addEventListener('focusout', (event) => {
      const field = closestFromEvent(event, '[contenteditable="true"]');
      if (!field || !container.contains(field)) {
        return;
      }
      const clean = getText(field);
      if (field.textContent !== clean) {
        field.textContent = clean;
      }
      updateItemLabels(field.closest('.print-item'));
      scheduleSave();
    });

    container.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter') {
        return;
      }
      const field = closestFromEvent(event, '[contenteditable="true"]');
      if (!field || !container.contains(field)) {
        return;
      }
      event.preventDefault();
      field.blur();
    });

    container.addEventListener('paste', (event) => {
      const field = closestFromEvent(event, '[contenteditable="true"]');
      if (!field || !container.contains(field)) {
        return;
      }
      const clipboard = event.clipboardData || window.clipboardData;
      if (!clipboard) {
        return;
      }
      event.preventDefault();
      const plain = clipboard.getData('text/plain').replace(/\s+/g, ' ');
      const inserted = insertPlainText(plain);
      if (!inserted && typeof document.execCommand === 'function') {
        document.execCommand('insertText', false, plain);
      }
      field.dispatchEvent(new Event('input', { bubbles: true }));
    });

    container.addEventListener('drop', (event) => {
      const field = closestFromEvent(event, '[contenteditable="true"]');
      if (field && container.contains(field)) {
        event.preventDefault();
      }
    });

    window.addEventListener('beforeprint', () => {
      if (saveTimer) {
        persist();
      }
    });

    window.addEventListener('pagehide', () => {
      if (saveTimer) {
        persist();
      }
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden' && saveTimer) {
        persist();
      }
    });

    return {
      storageAvailable: () => storageAvailable
    };
  }

  function init() {
    initPrintButtons();
    document.querySelectorAll('[data-collection][data-storage-key]').forEach(initCollection);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
