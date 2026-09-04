import { captureNodeToTransparentPng } from './capture.js';

const COPY_ICON = `<svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="7" width="10" height="10" rx="2"/><path d="M13 7V4.5A1.5 1.5 0 0 0 11.5 3h-7A1.5 1.5 0 0 0 3 4.5v7A1.5 1.5 0 0 0 4.5 13H7"/></svg>`;

// Adds a hover "copy as transparent PNG" button next to every display
// equation ($$...$$) rendered inside `output`. Call `refresh()` after each
// MathJax typeset pass (output.innerHTML gets replaced wholesale on render).
export function initEquationCopy({ output, toast }) {
  function makeButton(eq) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'eq-copy-btn';
    btn.title = 'Copy equation (transparent PNG)';
    btn.innerHTML = COPY_ICON;
    btn.addEventListener('click', async (e) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        const blob = await captureNodeToTransparentPng(eq, { padding: 6 });
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        toast?.show?.('Copied!');
      } catch (err) {
        console.error('Equation copy failed:', err);
        toast?.show?.('Copy failed');
      }
    });
    return btn;
  }

  function refresh() {
    const equations = output.querySelectorAll('mjx-container[display="true"]');
    equations.forEach((eq) => {
      const wrap = document.createElement('div');
      wrap.className = 'eq-wrap';
      eq.replaceWith(wrap);
      wrap.appendChild(eq);
      wrap.appendChild(makeButton(eq));
    });
  }

  return { refresh };
}
