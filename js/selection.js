import { mustGetById } from './dom.js';

export function initSelection({ toast }) {
  const overlay = mustGetById('select-overlay');
  const selectBox = mustGetById('select-box');
  const selectHint = mustGetById('select-hint');

  let isSelecting = false;
  let startX = 0;
  let startY = 0;

  function open() {
    overlay.classList.add('active');
    selectHint.style.display = 'block';
  }

  function close() {
    overlay.classList.remove('active');
    selectBox.style.width = '0';
    selectBox.style.height = '0';
  }

  function flashCopied() {
    toast?.show?.('Copied!');
  }

  overlay.addEventListener('mousedown', (e) => {
    isSelecting = true;
    startX = e.clientX;
    startY = e.clientY;
    selectBox.style.left = `${startX}px`;
    selectBox.style.top = `${startY}px`;
    selectBox.style.width = '0';
    selectBox.style.height = '0';
    selectHint.style.display = 'none';
  });

  overlay.addEventListener('mousemove', (e) => {
    if (!isSelecting) return;
    const x = Math.min(e.clientX, startX);
    const y = Math.min(e.clientY, startY);
    const w = Math.abs(e.clientX - startX);
    const h = Math.abs(e.clientY - startY);
    selectBox.style.left = `${x}px`;
    selectBox.style.top = `${y}px`;
    selectBox.style.width = `${w}px`;
    selectBox.style.height = `${h}px`;
  });

  overlay.addEventListener('mouseup', async (e) => {
    if (!isSelecting) return;
    isSelecting = false;

    const x = Math.min(e.clientX, startX);
    const y = Math.min(e.clientY, startY);
    const w = Math.abs(e.clientX - startX);
    const h = Math.abs(e.clientY - startY);

    if (w < 10 || h < 10) {
      close();
      return;
    }

    // Hide overlay before capture.
    overlay.classList.remove('active');

    try {
      // Ensure MathJax has finished typesetting (important for circuit label overlays).
      const mj = window.MathJax;
      if (mj?.startup?.promise) await mj.startup.promise;
      await mj?.typesetPromise?.([document.body]);

      // Let layout/styles settle for a frame before snapshot.
      await new Promise((r) => requestAnimationFrame(r));

      const scale = window.devicePixelRatio || 2;
      // dom-to-image-more is loaded globally via script tag.
      const dataUrl = await window.domtoimage.toPng(document.body, {
        bgcolor: getComputedStyle(document.body).backgroundColor,
        scale,
      });

      // Crop to selection.
      const img = new Image();
      img.src = dataUrl;
      await new Promise((r) => {
        img.onload = r;
      });

      const canvas = document.createElement('canvas');
      canvas.width = w * scale;
      canvas.height = h * scale;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(
        img,
        x * scale,
        y * scale,
        w * scale,
        h * scale,
        0,
        0,
        w * scale,
        h * scale,
      );

      canvas.toBlob(async (blob) => {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        flashCopied();
      });
    } catch (err) {
      console.error('Selection copy failed:', err);
    }

    close();
  });

  return {
    open,
    close,
    isOpen: () => overlay.classList.contains('active'),
  };
}


