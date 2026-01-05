import { QUANTUM_TEMPLATES } from './quantum.js';

export function initTemplates({ sessions, toast, renderer }) {
  const panel = document.getElementById('templates-panel');
  const list = document.getElementById('templates-list');
  const btnClose = document.getElementById('templates-close');
  const titleInput = document.getElementById('templates-session-title');

  // Allow running on pages that don't include the templates panel.
  if (!panel || !list || !btnClose) {
    return {
      open: () => {},
      close: () => {},
      isOpen: () => false,
      toggle: () => {},
    };
  }

  function isOpen() {
    return panel.classList.contains('active');
  }

  function open() {
    panel.classList.add('active');
    titleInput?.focus?.();
  }

  function close() {
    panel.classList.remove('active');
  }

  function desiredTitle(defaultTitle) {
    const raw = titleInput?.value ?? '';
    const t = String(raw).trim();
    return t ? t : defaultTitle;
  }

  function createFromTemplate(tpl) {
    const created = sessions.addSession({
      title: desiredTitle(tpl.title),
      content: tpl.content,
    });
    if (titleInput) titleInput.value = '';
    close();
    toast?.show?.(`New session: ${created.title}`, 1400);
    // Bring up editor so the user can tweak immediately.
    if (renderer?.editor) {
      renderer.editor.classList.remove('hidden');
      renderer.editor.focus();
    }
  }

  function renderList() {
    list.innerHTML = '';
    QUANTUM_TEMPLATES.forEach((tpl) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'template-item';
      btn.innerHTML = `<div class="template-title">${tpl.title}</div>
<div class="template-desc">${tpl.description}</div>`;
      btn.addEventListener('click', () => createFromTemplate(tpl));
      list.appendChild(btn);
    });
  }

  btnClose.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    close();
  });

  // Templates button is re-rendered as part of the sessions bar, so bind via delegation.
  document.addEventListener('click', (e) => {
    const btn = e.target?.closest?.('#templates-btn');
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    open();
  });

  renderList();

  return {
    open,
    close,
    isOpen,
    toggle: () => (isOpen() ? close() : open()),
  };
}


