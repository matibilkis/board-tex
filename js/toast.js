export function initToast() {
  const el = document.getElementById('toast');
  if (!el) return { show: () => {} };

  let t = null;

  function show(message, ms = 900) {
    el.textContent = message;
    el.classList.remove('hidden');
    if (t) window.clearTimeout(t);
    t = window.setTimeout(() => {
      el.classList.add('hidden');
    }, ms);
  }

  return { show };
}


