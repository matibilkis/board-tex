import { DEFAULT_THEMES } from './config.js';
import { mustGetById, qsa } from './dom.js';
import { getBrightness, escapeHtml } from './utils.js';

export function initThemes({ state, persist, onThemeApplied }) {
  const themesContainer = mustGetById('themes');
  const colorPanel = mustGetById('color-panel');
  const pickerText = mustGetById('picker-text');
  const pickerBg = mustGetById('picker-bg');
  const deleteBtn = mustGetById('delete-btn');
  const panelTitle = colorPanel.querySelector('h3');
  const btnCancel = mustGetById('theme-cancel');
  const btnSave = mustGetById('theme-save');

  const trashZone = mustGetById('trash-zone');
  const dragGhost = mustGetById('drag-ghost');

  let editingThemeId = null;
  let isNewTheme = false;
  let draggedThemeId = null;

  // Ensure we always have at least one theme.
  if (!Array.isArray(state.themes) || state.themes.length === 0) {
    state.themes = [...DEFAULT_THEMES];
  }
  if (!state.currentThemeId || !state.themes.some((t) => t.id === state.currentThemeId)) {
    state.currentThemeId = state.themes[0].id;
  }

  function applyTheme(theme) {
    document.body.style.background = theme.bg;
    document.body.style.color = theme.text;

    // Expose theme colors to CSS/SVG (used e.g. to mask wires behind gates).
    document.documentElement.style.setProperty('--board-bg', theme.bg);
    document.documentElement.style.setProperty('--board-fg', theme.text);

    const style =
      document.getElementById('mathjax-style') || document.createElement('style');
    style.id = 'mathjax-style';
    style.textContent = `.MathJax { color: ${theme.text} !important; }`;
    if (!style.parentNode) document.head.appendChild(style);

    const brightness = getBrightness(theme.bg);
    const selectBox = mustGetById('select-box');
    if (brightness < 128) {
      selectBox.style.borderColor = '#fff';
      selectBox.style.background = 'rgba(255,255,255,0.1)';
    } else {
      selectBox.style.borderColor = '#000';
      selectBox.style.background = 'rgba(0,0,0,0.1)';
    }
  }

  function setTheme(id) {
    const theme = state.themes.find((t) => t.id === id);
    if (!theme) return;
    state.currentThemeId = id;
    applyTheme(theme);
    persist();

    qsa('.theme-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.id === id);
    });

    onThemeApplied?.(theme);
  }

  function openPanel(themeId) {
    editingThemeId = themeId;
    isNewTheme = !themeId;

    if (themeId) {
      const theme = state.themes.find((t) => t.id === themeId);
      pickerText.value = theme?.text ?? '#ffffff';
      pickerBg.value = theme?.bg ?? '#000000';
      deleteBtn.style.display = state.themes.length > 1 ? 'block' : 'none';
      panelTitle.textContent = 'Edit Theme';
    } else {
      pickerText.value = '#ffffff';
      pickerBg.value = '#000000';
      deleteBtn.style.display = 'none';
      panelTitle.textContent = 'New Theme';
    }

    colorPanel.classList.add('active');
  }

  function closePanel() {
    colorPanel.classList.remove('active');
    editingThemeId = null;
    isNewTheme = false;
  }

  function saveTheme() {
    const text = pickerText.value;
    const bg = pickerBg.value;

    if (isNewTheme) {
      const id = `custom-${Date.now()}`;
      state.themes.push({ id, text, bg });
      state.currentThemeId = id;
    } else {
      const theme = state.themes.find((t) => t.id === editingThemeId);
      if (theme) {
        theme.text = text;
        theme.bg = bg;
      }
    }

    persist();
    renderThemeButtons();
    setTheme(state.currentThemeId);
    closePanel();
  }

  function deleteTheme() {
    if (state.themes.length <= 1) return;
    const idx = state.themes.findIndex((t) => t.id === editingThemeId);
    if (idx < 0) return;

    const deletedId = state.themes[idx].id;
    state.themes.splice(idx, 1);
    if (state.currentThemeId === deletedId) {
      state.currentThemeId = state.themes[0].id;
    }

    persist();
    renderThemeButtons();
    setTheme(state.currentThemeId);
    closePanel();
  }

  function renderThemeButtons() {
    themesContainer.innerHTML = '';

    state.themes.forEach((theme, index) => {
      const btn = document.createElement('button');
      btn.className = 'theme-btn';
      btn.dataset.id = theme.id;
      btn.title = `${theme.id} (Ctrl+${index + 1}) - Drag to 🗑️ to delete`;
      btn.style.background = `linear-gradient(to right, ${theme.text} 0%, ${theme.text} 49.9%, ${theme.bg} 50.1%, ${theme.bg} 100%)`;

      const labelT = document.createElement('span');
      labelT.className = 'label-t';
      labelT.textContent = 'T';
      labelT.style.color = theme.bg;

      const labelB = document.createElement('span');
      labelB.className = 'label-b';
      labelB.textContent = 'B';
      labelB.style.color = theme.text;

      btn.appendChild(labelT);
      btn.appendChild(labelB);

      const brightness = getBrightness(theme.bg);
      btn.style.borderColor = brightness < 128 ? '#666' : '#ccc';

      let wasDragged = false;
      btn.addEventListener('click', () => {
        if (wasDragged) {
          wasDragged = false;
          return;
        }
        setTheme(theme.id);
      });
      btn.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        openPanel(theme.id);
      });

      // Manual drag-to-delete (mouse events).
      let isDragging = false;
      let startX = 0;
      let startY = 0;

      btn.addEventListener('mousedown', (e) => {
        if (state.themes.length <= 1) return;
        startX = e.clientX;
        startY = e.clientY;
        isDragging = false;
      });

      btn.addEventListener('mousemove', (e) => {
        if (e.buttons !== 1 || state.themes.length <= 1) return;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;

        if (!isDragging && (Math.abs(dx) > 5 || Math.abs(dy) > 5)) {
          isDragging = true;
          wasDragged = true;
          draggedThemeId = theme.id;
          btn.classList.add('dragging');
          trashZone.classList.add('visible');

          dragGhost.style.background = `linear-gradient(to right, ${theme.text} 0%, ${theme.text} 49.9%, ${theme.bg} 50.1%, ${theme.bg} 100%)`;
          dragGhost.innerHTML = `<span class="label-t" style="color:${escapeHtml(
            theme.bg,
          )}">T</span><span class="label-b" style="color:${escapeHtml(
            theme.text,
          )}">B</span>`;
          dragGhost.style.left = `${e.clientX}px`;
          dragGhost.style.top = `${e.clientY}px`;
          dragGhost.classList.add('visible');
        }
      });

      if (theme.id === state.currentThemeId) btn.classList.add('active');
      themesContainer.appendChild(btn);
    });

    const addBtn = document.createElement('button');
    addBtn.id = 'add-theme';
    addBtn.type = 'button';
    addBtn.textContent = '+';
    addBtn.title = 'Add new theme';
    addBtn.addEventListener('click', () => openPanel(null));
    themesContainer.appendChild(addBtn);
  }

  // Global mouse tracking for drag.
  document.addEventListener('mousemove', (e) => {
    if (!draggedThemeId) return;
    dragGhost.style.left = `${e.clientX}px`;
    dragGhost.style.top = `${e.clientY}px`;

    const trashRect = trashZone.getBoundingClientRect();
    const isOverTrash =
      e.clientX >= trashRect.left &&
      e.clientX <= trashRect.right &&
      e.clientY >= trashRect.top &&
      e.clientY <= trashRect.bottom;

    trashZone.classList.toggle('drag-over', isOverTrash);
    dragGhost.classList.toggle('over-trash', isOverTrash);
  });

  document.addEventListener('mouseup', (e) => {
    if (!draggedThemeId) return;

    const trashRect = trashZone.getBoundingClientRect();
    const isOverTrash =
      e.clientX >= trashRect.left &&
      e.clientX <= trashRect.right &&
      e.clientY >= trashRect.top &&
      e.clientY <= trashRect.bottom;

    if (isOverTrash && state.themes.length > 1) {
      const idx = state.themes.findIndex((t) => t.id === draggedThemeId);
      if (idx > -1) {
        const removedId = state.themes[idx].id;
        state.themes.splice(idx, 1);
        if (state.currentThemeId === removedId) {
          state.currentThemeId = state.themes[0].id;
        }
        persist();
        renderThemeButtons();
        setTheme(state.currentThemeId);
      }
    }

    qsa('.theme-btn').forEach((b) => b.classList.remove('dragging'));
    trashZone.classList.remove('visible', 'drag-over');
    dragGhost.classList.remove('visible', 'over-trash');
    draggedThemeId = null;
  });

  // Panel buttons.
  btnCancel.addEventListener('click', closePanel);
  btnSave.addEventListener('click', saveTheme);
  deleteBtn.addEventListener('click', deleteTheme);

  renderThemeButtons();
  setTheme(state.currentThemeId);

  return {
    setTheme,
    getThemeByIndex: (index) => state.themes[index],
    openPanel,
    closePanel,
    applyTheme,
  };
}


