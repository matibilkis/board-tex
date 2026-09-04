import { DEFAULT_COMMANDS, DEFAULT_EQUATION, DEFAULT_THEMES } from './config.js';
import { mustGetById } from './dom.js';
import { initCommands } from './commands.js';
import { initRenderer } from './render.js';
import { initEquationCopy } from './equationCopy.js';
import { initSelection } from './selection.js';
import { initShortcuts } from './shortcuts.js';
import { initThemes } from './themes.js';
import { initCtrlClickNavigate } from './navigate.js';
import { initOnboarding } from './onboarding.js';
import { initToast } from './toast.js';
import { initSessions } from './sessions.js';
import { initTemplates } from './templates/index.js';
import { loadAppState, persistAppState } from './storage.js';

const defaults = {
  themes: [...DEFAULT_THEMES],
  currentThemeId: DEFAULT_THEMES[0]?.id ?? 'dark',
  commands: DEFAULT_COMMANDS,
  content: DEFAULT_EQUATION, // legacy fallback for migration
};

const state = loadAppState(defaults);
const persist = () => persistAppState(state);

let renderer = null;

const commands = initCommands({
  state,
  persist,
  onCommandsChanged: () => renderer?.renderNow?.(),
});

const toast = initToast();

const equationCopy = initEquationCopy({
  output: mustGetById('output'),
  toast,
});

renderer = initRenderer({
  initialContent: state.sessions?.find((s) => s.id === state.activeSessionId)?.content ?? '',
  onContentChanged: null,
  getCommandsBlock: () => commands.getCommandsBlock(),
  onRendered: () => equationCopy.refresh(),
});

const selection = initSelection({
  toast,
});

const sessions = initSessions({
  state,
  persist,
  renderer,
});

// Persist content into the currently active session.
renderer.editor.addEventListener('input', () => {
  sessions.updateActiveContent(renderer.editor.value);
});

const themes = initThemes({
  state,
  persist,
  onThemeApplied: () => renderer.renderNow(),
});

const colorPanelEl = mustGetById('color-panel');

const onboarding = initOnboarding({ toast });

const templates = initTemplates({
  sessions,
  toast,
  renderer,
});

initShortcuts({
  editor: renderer.editor,
  commands,
  selection,
  themes,
  colorPanelEl,
  onboarding,
  sessions,
  templates,
});

initCtrlClickNavigate({
  editor: renderer.editor,
  output: mustGetById('output'),
});


