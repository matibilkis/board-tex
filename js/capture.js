// dom-to-image-more is loaded globally via script tag.

// Captures `node` to a transparent PNG blob, cropped tightly around its
// actual rendered content (ignores any full-width block padding/margins
// the node itself may have, e.g. MathJax's centered display-math wrapper).
export async function captureNodeToTransparentPng(node, { padding = 0 } = {}) {
  const scale = window.devicePixelRatio || 2;

  // No `bgcolor` option => dom-to-image leaves the canvas alpha channel
  // untouched, i.e. transparent wherever nothing is drawn.
  const dataUrl = await window.domtoimage.toPng(node, { scale });

  const img = new Image();
  img.src = dataUrl;
  await new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = reject;
  });

  // `node` itself may be a full-width block (MathJax centers display math
  // inside a 100%-wide container), so getBoundingClientRect() on it would
  // include a lot of empty space either side of the equation. A Range over
  // its contents gives the tight visual bbox instead, regardless of the
  // internal markup.
  const nodeRect = node.getBoundingClientRect();
  const range = document.createRange();
  range.selectNodeContents(node);
  const contentRect = range.getBoundingClientRect();

  const x = Math.max(0, contentRect.left - nodeRect.left - padding);
  const y = Math.max(0, contentRect.top - nodeRect.top - padding);
  const w = Math.min(contentRect.width + padding * 2, nodeRect.width - x);
  const h = Math.min(contentRect.height + padding * 2, nodeRect.height - y);

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext('2d');
  ctx.drawImage(
    img,
    x * scale,
    y * scale,
    w * scale,
    h * scale,
    0,
    0,
    canvas.width,
    canvas.height,
  );

  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}
