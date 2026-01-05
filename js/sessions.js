import { mustGetById } from './dom.js';

function nextTitle(existing) {
  const used = new Set(existing.map((s) => s.title));
  let n = existing.length + 1;
  while (used.has(`Session ${n}`)) n += 1;
  return `Session ${n}`;
}

function newSession({ title, content }) {
  return {
    id: `s-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
    title,
    content,
  };
}

export function initSessions({ state, persist, renderer }) {
  const container = mustGetById('sessions');

  function getActive() {
    return state.sessions.find((s) => s.id === state.activeSessionId) || state.sessions[0];
  }

  function setActive(id) {
    const s = state.sessions.find((x) => x.id === id);
    if (!s) return;
    state.activeSessionId = id;
    persist();
    renderer.setEditorText(s.content);
    renderTabs();
  }

  function addSession({ title, content } = {}) {
    const s = newSession({
      title: (title && String(title).trim()) ? String(title).trim() : nextTitle(state.sessions),
      content: content ?? '',
    });
    state.sessions.push(s);
    state.activeSessionId = s.id;
    persist();
    renderer.setEditorText(s.content);
    renderTabs();
    return s;
  }

  function closeSession(id) {
    if (state.sessions.length <= 1) return;
    const idx = state.sessions.findIndex((s) => s.id === id);
    if (idx < 0) return;

    const wasActive = state.activeSessionId === id;
    state.sessions.splice(idx, 1);
    if (wasActive) {
      state.activeSessionId = state.sessions[Math.max(0, idx - 1)].id;
      renderer.setEditorText(getActive().content);
    }
    persist();
    renderTabs();
  }

  function renameSession(id) {
    const s = state.sessions.find((x) => x.id === id);
    if (!s) return;
    const next = window.prompt('Session name:', s.title);
    if (next == null) return; // cancelled
    const t = String(next).trim();
    if (!t) return;
    s.title = t;
    persist();
    renderTabs();
  }

  function nextSession() {
    const idx = state.sessions.findIndex((s) => s.id === state.activeSessionId);
    const nextIdx = idx < 0 ? 0 : (idx + 1) % state.sessions.length;
    setActive(state.sessions[nextIdx].id);
  }

  function updateActiveContent(newContent) {
    const s = getActive();
    s.content = newContent;
    persist();
    // Don’t re-render tabs; content change shouldn’t affect UI.
  }

  function renderTabs() {
    container.innerHTML = '';

    const handle = document.createElement('button');
    handle.type = 'button';
    handle.className = 'sessions-handle';
    handle.title = 'Sessions';
    handle.textContent = '≡';
    handle.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      container.classList.toggle('expanded');
    });
    container.appendChild(handle);

    const templatesBtn = document.createElement('button');
    templatesBtn.type = 'button';
    templatesBtn.id = 'templates-btn';
    templatesBtn.className = 'session-templates';
    templatesBtn.title = 'Templates';
    templatesBtn.textContent = 'Templates';
    container.appendChild(templatesBtn);

    state.sessions.forEach((s) => {
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'session-tab';
      tab.classList.toggle('active', s.id === state.activeSessionId);
      tab.textContent = s.title;
      tab.addEventListener('click', () => setActive(s.id));
      tab.addEventListener('dblclick', (e) => {
        e.preventDefault();
        e.stopPropagation();
        renameSession(s.id);
      });

      const close = document.createElement('span');
      close.className = 'close';
      close.textContent = '×';
      close.title = 'Close session';
      close.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        closeSession(s.id);
      });

      tab.appendChild(close);
      container.appendChild(tab);
    });

    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'session-add';
    add.textContent = '+';
    add.title = 'New session';
    add.addEventListener('click', addSession);
    container.appendChild(add);
  }

  // Initial render and load current session into editor.
  renderTabs();
  renderer.setEditorText(getActive().content);

  return {
    nextSession,
    setActive,
    addSession,
    closeSession,
    updateActiveContent,
    getActive,
  };
}


