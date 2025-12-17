export function initOnboarding({ toast } = {}) {
  const overlay = document.getElementById('onboarding');
  if (!overlay) return;

  const btn = document.getElementById('onboarding-close');
  let shownPressHToast = false;

  function hide() {
    overlay.classList.add('hidden');
    if (!shownPressHToast) {
      toast?.show?.('Tip: press H for help', 1400);
      shownPressHToast = true;
    }
  }

  function show() {
    overlay.classList.remove('hidden');
  }

  function isVisible() {
    return !overlay.classList.contains('hidden');
  }

  function onFirstMouseDown(e) {
    if (!isVisible()) return;
    hide();
    // Prevent the click from also triggering actions underneath.
    e.preventDefault();
    e.stopPropagation();
  }

  function onFirstKeyDown() {
    if (!isVisible()) return;
    // Let the key press still do its normal action (e.g. Tab toggles editor).
    hide();
  }

  // Close button (explicit).
  btn?.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    hide();
  });

  // Hydra-style: dismiss on first interaction.
  document.addEventListener('mousedown', onFirstMouseDown, true);
  document.addEventListener('keydown', onFirstKeyDown, true);

  return { show, hide, isVisible };
}


