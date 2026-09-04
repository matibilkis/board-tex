import { DEFAULT_EQUATION } from './config.js';
import { mustGetById } from './dom.js';
import { renderMixedContent } from './circuit.js';

export function initRenderer({ initialContent, onContentChanged, getCommandsBlock, onRendered }) {
  const editor = mustGetById('editor');
  const output = mustGetById('output');

  const starting = (initialContent && initialContent.trim()) ? initialContent : DEFAULT_EQUATION;
  editor.value = starting;

  let renderTimeout = null;

  function renderNow() {
    const commands = getCommandsBlock?.() ?? '';
    const latex = editor.value;
    output.innerHTML = renderMixedContent(latex, { includeCommandsBlockHtml: commands });
    // MathJax is loaded globally via script tag.
    const mj = window.MathJax;
    // Clear previous typesetting state for this element (important when we replace innerHTML).
    mj?.typesetClear?.([output]);
    const typeset = mj?.typesetPromise?.([output]) ?? Promise.resolve();
    typeset.catch((err) => console.log(err)).then(() => onRendered?.());
  }

  function scheduleRender() {
    if (renderTimeout) clearTimeout(renderTimeout);
    renderTimeout = setTimeout(renderNow, 300);
  }

  editor.addEventListener('input', () => {
    onContentChanged?.(editor.value);
    scheduleRender();
  });

  // Initial render once MathJax is ready.
  const mj = window.MathJax;
  if (mj?.startup?.promise) {
    mj.startup.promise.then(renderNow);
  } else {
    // Fallback (should be rare): render immediately.
    renderNow();
  }

  return {
    renderNow,
    editor,
    setEditorText: (text) => {
      editor.value = text ?? '';
      renderNow();
    },
  };
}


