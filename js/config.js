export const STORAGE_KEYS = {
  themes: 'latex-slides-themes',
  currentThemeId: 'latex-slides-current',
  commands: 'latex-slides-commands',
  // Legacy single-session content key (kept for migration)
  content: 'latex-slides-content',
  sessions: 'latex-slides-sessions',
  activeSessionId: 'latex-slides-active-session',
};

export const DEFAULT_THEMES = [
  { id: 'dark', text: '#ffffff', bg: '#000000' },
  { id: 'light', text: '#000000', bg: '#ffffff' },
  { id: 'yellow', text: '#eded00', bg: '#000000' },
  { id: 'cyan', text: '#2596be', bg: '#000000' },
];

export const DEFAULT_COMMANDS = `% Physics notation
\\newcommand{\\bra}[1]{\\langle #1 |}
\\newcommand{\\ket}[1]{| #1 \\rangle}
\\newcommand{\\braket}[2]{\\langle #1 | #2 \\rangle}
\\newcommand{\\expect}[1]{\\langle #1 \\rangle}

% Common sets
\\newcommand{\\R}{\\mathbb{R}}
\\newcommand{\\C}{\\mathbb{C}}
\\newcommand{\\N}{\\mathbb{N}}
\\newcommand{\\Z}{\\mathbb{Z}}`;

export const DEFAULT_EQUATION = String.raw`$$\ket{\psi} = \alpha\ket{0} + \beta\ket{1}$$`;

export const HINT_TEXT_DEFAULT =
  'Tab: edit | S: select | C: commands | Ctrl+1-9: themes';


