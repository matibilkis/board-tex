import { DEFAULT_COMMANDS } from './config.js';
import { mustGetById } from './dom.js';

export function initCommands({ state, persist, onCommandsChanged }) {
  const commandsPanel = mustGetById('commands-panel');
  const commandsTextarea = mustGetById('commands-textarea');
  const btnClose = mustGetById('commands-close');
  const btnSave = mustGetById('commands-save');

  if (!state.commands || !state.commands.trim()) {
    state.commands = DEFAULT_COMMANDS;
  }
  commandsTextarea.value = state.commands;

  function open() {
    commandsPanel.classList.add('active');
    commandsTextarea.focus();
  }

  function close() {
    commandsPanel.classList.remove('active');
  }

  function save() {
    state.commands = commandsTextarea.value;
    persist();
    close();
    onCommandsChanged?.(state.commands);
  }

  function getCommandsBlock() {
    if (!state.commands.trim()) return '';
    return `$$\n${state.commands}\n$$\n`;
  }

  btnClose.addEventListener('click', close);
  btnSave.addEventListener('click', save);

  return {
    open,
    close,
    save,
    getCommandsBlock,
    isOpen: () => commandsPanel.classList.contains('active'),
    textarea: commandsTextarea,
  };
}


