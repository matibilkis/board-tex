import { clamp } from './utils.js';

function getLineRatio(text, caretIndex) {
  const before = text.slice(0, caretIndex);
  const line = before.split('\n').length - 1;
  const totalLines = text.split('\n').length;
  if (totalLines <= 1) return 0;
  return line / (totalLines - 1);
}

export function initCtrlClickNavigate({ editor, output }) {
  editor.addEventListener('mousedown', (e) => {
    if (!(e.ctrlKey || e.metaKey)) return;

    // Wait for the browser to update selectionStart based on click position.
    requestAnimationFrame(() => {
      const caret = editor.selectionStart ?? 0;
      const ratio = getLineRatio(editor.value ?? '', caret);

      const maxScrollable = Math.max(0, output.scrollHeight - window.innerHeight);
      const target = clamp(output.offsetTop + ratio * maxScrollable, 0, document.body.scrollHeight);
      window.scrollTo({ top: target, behavior: 'smooth' });
    });
  });
}


