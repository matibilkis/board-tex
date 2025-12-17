# Contributing

## Local dev

Run a local server (ES modules usually won’t load correctly via `file://`):

```bash
make serve
```

Then open `http://127.0.0.1:8000/`.

## Architecture

Keep responsibilities separated:

- `js/app.js`: wiring/initialization only (no feature logic)
- `js/themes.js`: themes UI + persistence integration
- `js/commands.js`: commands panel + persistence integration
- `js/render.js`: MathJax rendering + editor persistence
- `js/selection.js`: selection overlay + clipboard copy
- `js/shortcuts.js`: keyboard routing (Tab/S/C/Escape/Ctrl+1-9)

If you add a feature, prefer creating a new module and calling it from `app.js`.


