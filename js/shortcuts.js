export function initShortcuts({
  editor,
  commands,
  selection,
  themes,
  colorPanelEl,
  onboarding,
  sessions,
}) {
  function isTyping() {
    const active = document.activeElement;
    return active === editor || active === commands?.textarea;
  }

  document.addEventListener('keydown', (e) => {
    // Shift+Enter cycles sessions (works even while typing).
    if (e.key === 'Enter' && e.shiftKey) {
      if (sessions?.nextSession) {
        e.preventDefault();
        e.stopPropagation();
        sessions.nextSession();
        return;
      }
    }

    // Tab toggles editor.
    if (e.key === 'Tab') {
      e.preventDefault();
      editor.classList.toggle('hidden');
      if (!editor.classList.contains('hidden')) editor.focus();
      else editor.blur();
      return;
    }

    // Ctrl+1..9 switches themes.
    if ((e.ctrlKey || e.metaKey) && e.key >= '1' && e.key <= '9') {
      const index = Number.parseInt(e.key, 10) - 1;
      const theme = themes?.getThemeByIndex?.(index);
      if (theme) {
        e.preventDefault();
        themes.setTheme(theme.id);
      }
      return;
    }

    // Escape closes panels / selection.
    if (e.key === 'Escape') {
      if (colorPanelEl?.classList.contains('active')) {
        themes.closePanel();
      } else if (commands?.isOpen?.()) {
        commands.close();
      } else if (selection?.isOpen?.()) {
        selection.close();
      }
      return;
    }

    // Ignore letter shortcuts while typing in editor / textarea.
    if (isTyping()) return;

    // H toggles help overlay.
    if (e.key.toLowerCase() === 'h') {
      e.preventDefault();
      e.stopPropagation();
      const isVisible = onboarding?.isVisible?.();
      if (isVisible) {
        onboarding.hide();
      } else {
        // Avoid immediately dismissing due to the same keydown event.
        setTimeout(() => onboarding?.show?.(), 0);
      }
      return;
    }

    // S opens selection mode.
    if (e.key.toLowerCase() === 's' && !colorPanelEl?.classList.contains('active') && !commands?.isOpen?.()) {
      e.preventDefault();
      e.stopPropagation();
      selection.open();
      return;
    }

    // C opens commands panel.
    if (e.key.toLowerCase() === 'c' && !colorPanelEl?.classList.contains('active') && !commands?.isOpen?.()) {
      e.preventDefault();
      e.stopPropagation();
      commands.open();
    }
  });
}


