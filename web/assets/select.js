let nextSelectId = 0;

export function enhanceSelect(select) {
  const wrapper = document.createElement('div');
  wrapper.className = 'select-control';
  select.classList.add('select-control-native');
  select.tabIndex = -1;
  select.setAttribute('aria-hidden', 'true');

  const trigger = document.createElement('button');
  trigger.className = 'select-control-trigger';
  trigger.type = 'button';
  trigger.setAttribute('aria-haspopup', 'listbox');
  trigger.setAttribute('aria-expanded', 'false');
  const label = [...(select.labels || [])]
    .map((item) => item.textContent.trim())
    .filter(Boolean)
    .join(' ');
  const accessibleName = select.getAttribute('aria-label') || label;
  if (accessibleName) trigger.setAttribute('aria-label', accessibleName);

  const listbox = document.createElement('div');
  listbox.className = 'select-control-menu';
  listbox.hidden = true;
  listbox.id = `select-control-menu-${++nextSelectId}`;
  listbox.setAttribute('role', 'listbox');
  trigger.setAttribute('aria-controls', listbox.id);

  select.before(wrapper);
  wrapper.append(select, trigger, listbox);

  let isOpen = false;

  function close({ restoreFocus = false } = {}) {
    if (!isOpen) return;
    isOpen = false;
    listbox.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    if (restoreFocus) trigger.focus();
  }

  function syncOptions() {
    const options = [...select.options].filter((option) => !option.disabled);
    const selected = select.selectedOptions[0];
    trigger.disabled = select.disabled;
    trigger.textContent = selected?.textContent?.trim() || '请选择';
    listbox.replaceChildren();

    for (const option of options) {
      const item = document.createElement('button');
      item.className = 'select-control-option';
      item.type = 'button';
      item.setAttribute('role', 'option');
      item.setAttribute('aria-selected', String(option.value === select.value));
      item.textContent = option.textContent.trim();
      item.disabled = option.disabled;
      item.addEventListener('click', () => {
        select.value = option.value;
        select.dispatchEvent(new Event('change', { bubbles: true }));
        syncOptions();
        close({ restoreFocus: true });
      });
      listbox.append(item);
    }
  }

  function open() {
    if (isOpen || trigger.disabled) return;
    const bounds = wrapper.getBoundingClientRect();
    listbox.style.setProperty(
      '--select-menu-max-height',
      `${Math.max(80, window.innerHeight - bounds.bottom - 12)}px`,
    );
    isOpen = true;
    listbox.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    const selected = listbox.querySelector('[aria-selected="true"]');
    (selected || listbox.querySelector('[role="option"]'))?.focus();
  }

  trigger.addEventListener('click', () => (isOpen ? close() : open()));
  trigger.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      open();
    }
  });
  listbox.addEventListener('keydown', (event) => {
    const options = [...listbox.querySelectorAll('[role="option"]')];
    const currentIndex = options.indexOf(document.activeElement);
    if (event.key === 'Escape') {
      event.preventDefault();
      close({ restoreFocus: true });
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      options[(currentIndex + direction + options.length) % options.length]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      options[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      options.at(-1)?.focus();
    } else if (event.key === 'Tab') {
      close();
    }
  });
  document.addEventListener('pointerdown', (event) => {
    if (!wrapper.contains(event.target)) close();
  });
  select.addEventListener('change', syncOptions);

  const observer = new MutationObserver(syncOptions);
  observer.observe(select, { childList: true, subtree: true, attributes: true });
  syncOptions();

  return {
    refresh: syncOptions,
    destroy() {
      observer.disconnect();
      wrapper.before(select);
      wrapper.remove();
      select.classList.remove('select-control-native');
      select.removeAttribute('aria-hidden');
      select.removeAttribute('tabindex');
    },
  };
}

export function enhanceSelects(root = document) {
  return [...root.querySelectorAll('select:not([data-custom-select])')].map((select) => {
    select.dataset.customSelect = 'true';
    return enhanceSelect(select);
  });
}
