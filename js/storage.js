import { STORAGE_KEYS } from './config.js';

export function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function saveJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

export function loadString(key, fallback) {
  const raw = localStorage.getItem(key);
  return raw == null ? fallback : raw;
}

export function saveString(key, value) {
  localStorage.setItem(key, value);
}

export function loadAppState(defaults) {
  const legacyContent = loadString(STORAGE_KEYS.content, defaults.content);
  const sessions = loadJson(STORAGE_KEYS.sessions, null);
  const activeSessionId = loadString(STORAGE_KEYS.activeSessionId, '');

  let normalizedSessions = Array.isArray(sessions) && sessions.length > 0 ? sessions : null;
  if (!normalizedSessions) {
    // Migrate from legacy single-session storage.
    normalizedSessions = [
      { id: `s-${Date.now()}`, title: 'Session 1', content: legacyContent },
    ];
  }

  const activeIdOk = normalizedSessions.some((s) => s.id === activeSessionId);
  const normalizedActiveId = activeIdOk ? activeSessionId : normalizedSessions[0].id;

  return {
    themes: loadJson(STORAGE_KEYS.themes, defaults.themes),
    currentThemeId: loadString(STORAGE_KEYS.currentThemeId, defaults.currentThemeId),
    commands: loadString(STORAGE_KEYS.commands, defaults.commands),
    // Sessions (new)
    sessions: normalizedSessions,
    activeSessionId: normalizedActiveId,
  };
}

export function persistAppState(state) {
  saveJson(STORAGE_KEYS.themes, state.themes);
  saveString(STORAGE_KEYS.currentThemeId, state.currentThemeId);
  saveString(STORAGE_KEYS.commands, state.commands);
  saveJson(STORAGE_KEYS.sessions, state.sessions);
  saveString(STORAGE_KEYS.activeSessionId, state.activeSessionId);
}


