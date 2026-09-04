import { getBrightness } from './utils.js';

const DEFAULTS = {
  // Tuned to match Quantikz-like aesthetics (thicker strokes, more spacing)
  wireSpacing: 56,
  colSpacing: 96,
  leftPad: 24,
  rightPad: 24,
  topPad: 18,
  bottomPad: 18,
  gateSize: 44,
  // Gate label font is intentionally larger (Nielsen & Chuang style)
  gateFontSize: 26,
  smallFontSize: 18,
  strokeWidth: 4,
  dotRadius: 7,
  targetRadius: 16,
  wireLabelSize: 28,
};

function esc(s) {
  return String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function stripMathDelims(s) {
  // Remove surrounding $...$ if present
  const t = String(s ?? '').trim();
  if (t.startsWith('$$') && t.endsWith('$$') && t.length >= 4) return t.slice(2, -2).trim();
  if (t.startsWith('$') && t.endsWith('$') && t.length >= 2) return t.slice(1, -1).trim();
  if (t.startsWith('\\(') && t.endsWith('\\)') && t.length >= 4) return t.slice(2, -2).trim();
  return t;
}

function inlineMath(latex) {
  const inner = stripMathDelims(latex);
  if (!inner) return '';
  // Use MathJax inline math delimiters.
  return `\\(${inner}\\)`;
}

function parseCircuit(text) {
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));

  if (lines.length === 0) throw new Error('Empty circuit block');

  const header = lines[0].split(/\s+/);
  const headerKey = header[0]?.toLowerCase();
  if (!(headerKey === 'q' || headerKey === 'qubits')) {
    throw new Error('First line must be: `q <n>` (number of qubits)');
  }
  const n = Number.parseInt(header[1], 10);
  if (!Number.isFinite(n) || n <= 0 || n > 16) {
    throw new Error('Invalid number of qubits (1..16)');
  }

  // Optional per-wire labels: `q 2 |0⟩ |0⟩`
  const labels = Array.from({ length: n }, () => '');
  if (header.length >= 2 + n) {
    for (let i = 0; i < n; i += 1) labels[i] = header[2 + i] ?? '';
  }

  const steps = [];
  for (const raw of lines.slice(1)) {
    const parts = raw.split(/\s+/);
    const op = parts[0].toUpperCase();
    // Label lines: `label 0 |0⟩`
    if (op === 'LABEL') {
      const q = Number.parseInt(parts[1], 10);
      const txt = parts.slice(2).join(' ');
      if (Number.isFinite(q) && q >= 0 && q < n) labels[q] = txt;
      continue;
    }
    // Init shorthand: `init 0 0` -> |0⟩
    if (op === 'INIT') {
      const q = Number.parseInt(parts[1], 10);
      const val = parts[2] ?? '';
      if (Number.isFinite(q) && q >= 0 && q < n) labels[q] = `|${val}⟩`;
      continue;
    }

    const args = parts.slice(1).map((x) => Number.parseInt(x, 10));
    steps.push({ op, args });
  }

  return { qubits: n, steps, labels };
}

function gateLabel(op) {
  // Normalize common names
  if (op === 'CNOT') return 'X';
  if (op === 'CX') return 'X';
  if (op === 'CZ') return 'Z';
  if (op === 'SWAP') return '×';
  if (op === 'MEASURE' || op === 'M') return 'M';
  return op;
}

function parseQuantikzBlock(src) {
  // Accept either:
  // - raw content inside :::quantikz ... :::
  // - or full \begin{quantikz}...\end{quantikz}
  function readBalancedBracesArg(str, braceStartIdx) {
    // braceStartIdx must point to a '{'
    if (braceStartIdx < 0 || str[braceStartIdx] !== '{') return null;
    let depth = 0;
    for (let i = braceStartIdx; i < str.length; i += 1) {
      const ch = str[i];
      if (ch === '{') depth += 1;
      else if (ch === '}') depth -= 1;
      if (depth === 0) {
        return { arg: str.slice(braceStartIdx + 1, i), endIdx: i + 1 };
      }
    }
    return null;
  }

  function findCommandArg(cell, cmd) {
    // Finds \cmd{...} and returns { arg } (supports nested braces).
    const needle = `${cmd}{`;
    const idx = String(cell ?? '').indexOf(needle);
    if (idx < 0) return null;
    const braceStart = idx + cmd.length;
    const parsed = readBalancedBracesArg(cell, braceStart);
    if (!parsed) return null;
    return { arg: parsed.arg, startIdx: idx, endIdx: parsed.endIdx };
  }

  let text = String(src ?? '');
  text = text.replaceAll('\r\n', '\n');

  const begin = text.match(/\\begin\{quantikz\}/);
  const end = text.match(/\\end\{quantikz\}/);
  if (begin && end) {
    text = text
      .split(/\\begin\{quantikz\}/)[1]
      .split(/\\end\{quantikz\}/)[0];
  }

  const rawRows = text
    .split(/\\\\/g)
    .map((r) => r.trim())
    .filter((r) => r.length > 0);

  if (rawRows.length === 0) throw new Error('Empty quantikz block');

  const rows = rawRows.map((r) => r.split('&').map((c) => c.trim()));
  const qubits = rows.length;
  const maxCols = Math.max(...rows.map((r) => r.length));
  const padded = rows.map((r) => {
    const copy = [...r];
    while (copy.length < maxCols) copy.push('\\qw');
    return copy;
  });

  const labels = Array.from({ length: qubits }, () => '');

  // Extract \lstick{...} labels if present in any cell.
  for (let q = 0; q < qubits; q += 1) {
    for (let c = 0; c < maxCols; c += 1) {
      const cell = padded[q][c];
      const m = findCommandArg(cell, '\\lstick');
      if (m) {
        labels[q] = m.arg;
        // replace cell with \qw to keep column alignment
        padded[q][c] = '\\qw';
        break;
      }
    }
  }

  // Parse column-wise and create steps.
  const steps = [];
  for (let col = 0; col < maxCols; col += 1) {
    const colCells = padded.map((r) => r[col] ?? '\\qw');

    const ctrls = [];
    const targs = [];
    const swaps = [];
    const swapXs = [];
    const gates = [];
    const meters = [];

    for (let q = 0; q < qubits; q += 1) {
      const cell = colCells[q];

      const mCtrl = cell.match(/\\ctrl\{(-?\d+)\}/);
      if (mCtrl) {
        const delta = Number.parseInt(mCtrl[1], 10);
        ctrls.push({ q, delta });
        continue;
      }

      if (cell.match(/\\targ\{\}/)) {
        targs.push(q);
        continue;
      }

      const mSwap = cell.match(/\\swap\{(-?\d+)\}/);
      if (mSwap) {
        const delta = Number.parseInt(mSwap[1], 10);
        swaps.push({ q, delta });
        continue;
      }

      if (cell.match(/\\targX\{\}/)) {
        swapXs.push(q);
        continue;
      }

      const mGate = findCommandArg(cell, '\\gate');
      if (mGate) {
        gates.push({ q, labelLatex: mGate.arg });
        continue;
      }

      if (cell.match(/\\meter\{\}/)) {
        meters.push(q);
        continue;
      }
    }

    // Build ops (subset)
    // SWAP: \swap{d} and \targX{} on other row (Quantikz pattern)
    if (swaps.length === 1 && swapXs.length === 1) {
      const a = swaps[0].q;
      const b = swapXs[0];
      steps.push({ op: 'SWAP', args: [a, b] });
      continue;
    }

    // Controlled operations:
    // - ctrl + targ -> CNOT
    // - ctrl + gate{Z} -> CZ
    if (ctrls.length === 1) {
      const { q: ctrlQ, delta } = ctrls[0];
      const targetQ = ctrlQ + delta;
      if (targs.includes(targetQ)) {
        steps.push({ op: 'CNOT', args: [ctrlQ, targetQ] });
        continue;
      }
      const normalizeSimple = (s) =>
        stripMathDelims(String(s ?? ''))
          .replaceAll(/\\mathrm\{([\s\S]*?)\}/g, '$1')
          .replaceAll('{', '')
          .replaceAll('}', '')
          .replaceAll(/\s+/g, '')
          .trim()
          .toUpperCase();
      const zGate = gates.find((g) => g.q === targetQ && normalizeSimple(g.labelLatex) === 'Z');
      if (zGate) {
        steps.push({ op: 'CZ', args: [ctrlQ, targetQ] });
        continue;
      }
    }

    // 1-qubit gates
    for (const g of gates) {
      const lbl = String(g.labelLatex ?? '').trim();
      if (!lbl) continue;
      steps.push({ op: 'GATE', args: [g.q], labelLatex: lbl });
    }

    // Measurements
    for (const q of meters) steps.push({ op: 'MEASURE', args: [q] });
  }

  return { qubits, steps, labels };
}

function renderCircuitHtml(circuit, opts = {}) {
  const hasLabels = Array.isArray(circuit.labels) && circuit.labels.some((x) => String(x || '').trim());
  const o = {
    ...DEFAULTS,
    leftPad: hasLabels ? 110 : DEFAULTS.leftPad,
    ...opts,
  };
  const cols = circuit.steps.length;
  const width = o.leftPad + cols * o.colSpacing + o.rightPad;
  const height = o.topPad + (circuit.qubits - 1) * o.wireSpacing + o.bottomPad;

  // Add margin so thick strokes never get clipped by the SVG viewport.
  const m = Math.max(8, o.strokeWidth * 2);
  const vbX = -m;
  const vbY = -m;
  const vbW = width + 2 * m;
  const vbH = height + 2 * m;

  const wireYs = Array.from({ length: circuit.qubits }, (_, i) => o.topPad + i * o.wireSpacing);
  const colXs = Array.from({ length: cols }, (_, i) => o.leftPad + i * o.colSpacing + o.colSpacing / 2);

  const parts = [];
  const labelParts = [];
  const ox = -vbX;
  const oy = -vbY;

  parts.push(`<div class="circuit-wrap" style="width:${vbW}px;height:${vbH}px">`);
  parts.push(
    `<svg class="circuit-svg" viewBox="${vbX} ${vbY} ${vbW} ${vbH}" width="${vbW}" height="${vbH}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Quantum circuit" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">`,
  );

  // Wires
  for (const y of wireYs) {
    parts.push(
      `<line x1="${o.leftPad}" y1="${y}" x2="${width - o.rightPad}" y2="${y}" stroke="currentColor" stroke-width="${o.strokeWidth}" />`,
    );
  }

  // Optional left labels (Quantikz-like) as MathJax overlays
  if (hasLabels) {
    for (let i = 0; i < circuit.qubits; i += 1) {
      const lblLatex = String(circuit.labels?.[i] ?? '').trim();
      if (!lblLatex) continue;
      const html = inlineMath(lblLatex);
      if (!html) continue;
      const x = o.leftPad - 16;
      const y = wireYs[i];
      labelParts.push(
        `<div class="circuit-label circuit-wire-label" style="left:${ox + x}px;top:${oy + y}px;transform:translate(-100%,-50%)">${html}</div>`,
      );
    }
  }

  // Gates per step
  circuit.steps.forEach((step, col) => {
    const x = colXs[col];
    const op = step.op;
    const args = step.args;

    // 1-qubit gate (LaTeX label overlay)
    if (op === 'GATE' || op === 'MEASURE') {
      const q = args[0];
      if (!(q >= 0 && q < circuit.qubits)) return;
      const y = wireYs[q];
      const size = o.gateSize;
      parts.push(
        `<rect class="gate" x="${x - size / 2}" y="${y - size / 2}" width="${size}" height="${size}" rx="8" fill="var(--board-bg)" stroke="currentColor" stroke-width="${o.strokeWidth}" />`,
      );
      
      if (op === 'MEASURE') {
        // Use measurement image instead of text
        // Detect dark mode by checking background brightness
        const bgColor = getComputedStyle(document.documentElement).getPropertyValue('--board-bg').trim();
        let isDark = false;
        if (bgColor) {
          // Convert rgb/rgba to hex if needed
          let hex = bgColor;
          if (bgColor.startsWith('rgb')) {
            const rgbMatch = bgColor.match(/\d+/g);
            if (rgbMatch && rgbMatch.length >= 3) {
              const r = Number.parseInt(rgbMatch[0], 10).toString(16).padStart(2, '0');
              const g = Number.parseInt(rgbMatch[1], 10).toString(16).padStart(2, '0');
              const b = Number.parseInt(rgbMatch[2], 10).toString(16).padStart(2, '0');
              hex = `#${r}${g}${b}`;
            }
          }
          if (hex.startsWith('#')) {
            const brightness = getBrightness(hex);
            isDark = brightness < 128;
          }
        }
        const imageName = isDark ? 'measurement_dark.png' : 'measurement.png';
        const imageSize = size * 0.8; // Slightly smaller than gate box
        parts.push(
          `<image xlink:href="${imageName}" x="${x - imageSize / 2}" y="${y - imageSize / 2}" width="${imageSize}" height="${imageSize}" />`,
        );
      } else {
        // Regular gate with LaTeX label
        const latex = step.labelLatex ?? '';
        const html = inlineMath(latex);
        if (html) {
          labelParts.push(
            `<div class="circuit-label circuit-gate-label" style="left:${ox + x}px;top:${oy + y}px;transform:translate(-50%,-50%)">${html}</div>`,
          );
        }
      }
      return;
    }

    // 2-qubit controlled gates: CNOT/CX ctrl target, CZ ctrl target
    if (['CNOT', 'CX', 'CZ'].includes(op)) {
      const ctrl = args[0];
      const tgt = args[1];
      if (!(ctrl >= 0 && ctrl < circuit.qubits && tgt >= 0 && tgt < circuit.qubits)) return;
      const y1 = wireYs[ctrl];
      const y2 = wireYs[tgt];
      parts.push(
        `<line x1="${x}" y1="${Math.min(y1, y2)}" x2="${x}" y2="${Math.max(y1, y2)}" stroke="currentColor" stroke-width="${o.strokeWidth}" />`,
      );
      // control dot
      parts.push(`<circle cx="${x}" cy="${y1}" r="${o.dotRadius}" fill="currentColor" />`);
      if (op === 'CZ') {
        const size = o.gateSize;
        parts.push(
          `<rect class="gate" x="${x - size / 2}" y="${y2 - size / 2}" width="${size}" height="${size}" rx="8" fill="var(--board-bg)" stroke="currentColor" stroke-width="${o.strokeWidth}" />`,
        );
        labelParts.push(
          `<div class="circuit-label circuit-gate-label" style="left:${ox + x}px;top:${oy + y2}px;transform:translate(-50%,-50%)">\\(Z\\)</div>`,
        );
      } else {
        // target ⊕
        const r = o.targetRadius;
        parts.push(
          `<circle cx="${x}" cy="${y2}" r="${r}" fill="var(--board-bg)" stroke="currentColor" stroke-width="${o.strokeWidth}" />`,
        );
        parts.push(`<line x1="${x - r}" y1="${y2}" x2="${x + r}" y2="${y2}" stroke="currentColor" stroke-width="${o.strokeWidth}" />`);
        parts.push(`<line x1="${x}" y1="${y2 - r}" x2="${x}" y2="${y2 + r}" stroke="currentColor" stroke-width="${o.strokeWidth}" />`);
      }
      return;
    }

    // SWAP q1 q2
    if (op === 'SWAP') {
      const q1 = args[0];
      const q2 = args[1];
      if (!(q1 >= 0 && q1 < circuit.qubits && q2 >= 0 && q2 < circuit.qubits)) return;
      const y1 = wireYs[q1];
      const y2 = wireYs[q2];
      parts.push(
        `<line x1="${x}" y1="${Math.min(y1, y2)}" x2="${x}" y2="${Math.max(y1, y2)}" stroke="currentColor" stroke-width="${o.strokeWidth}" />`,
      );
      const drawX = (y) =>
        [
          `<line x1="${x - 12}" y1="${y - 12}" x2="${x + 12}" y2="${y + 12}" stroke="currentColor" stroke-width="${o.strokeWidth}" />`,
          `<line x1="${x - 12}" y1="${y + 12}" x2="${x + 12}" y2="${y - 12}" stroke="currentColor" stroke-width="${o.strokeWidth}" />`,
        ].join('');
      parts.push(drawX(y1));
      parts.push(drawX(y2));
      return;
    }

    // Generic 1-qubit fallback: OP q
    if (args.length >= 1) {
      const q = args[0];
      if (!(q >= 0 && q < circuit.qubits)) return;
      const y = wireYs[q];
      const size = o.gateSize;
      parts.push(
        `<rect class="gate" x="${x - size / 2}" y="${y - size / 2}" width="${size}" height="${size}" rx="8" fill="var(--board-bg)" stroke="currentColor" stroke-width="${o.strokeWidth}" />`,
      );
      labelParts.push(
        `<div class="circuit-label circuit-gate-label" style="left:${ox + x}px;top:${oy + y}px;transform:translate(-50%,-50%)">${inlineMath(
          gateLabel(op),
        )}</div>`,
      );
    }
  });

  parts.push(`</svg>`);
  parts.push(`<div class="circuit-label-layer">${labelParts.join('')}</div>`);
  parts.push(`</div>`);
  return parts.join('');
}

function renderErrorBox(message) {
  return `<div class="circuit-error">Circuit error: ${esc(message)}</div>`;
}

export function renderMixedContent(rawText, { includeCommandsBlockHtml } = {}) {
  // Replace blocks with SVG circuits.
  // - :::quantikz ... :::  (preferred: Quantikz syntax)
  // - :::circuit ... :::   (legacy: simple opcode syntax)
  const re = /:::(quantikz|circuit)\s*([\s\S]*?)\s*:::/gi;

  let out = '';
  let last = 0;
  let m;
  while ((m = re.exec(rawText)) !== null) {
    out += rawText.slice(last, m.index);
    const kind = (m[1] ?? '').toLowerCase();
    const block = m[2] ?? '';
    try {
      const circuit = kind === 'quantikz' ? parseQuantikzBlock(block) : parseCircuit(block);
      // Normalize legacy circuits to use LaTeX-labeled gates as well.
      if (kind !== 'quantikz') {
        circuit.steps = (circuit.steps ?? []).map((s) => {
          const op = String(s.op ?? '').toUpperCase();
          if (op === 'MEASURE' || op === 'M') return { op: 'MEASURE', args: s.args };
          // Represent any 1-qubit op as a labeled gate.
          if (Array.isArray(s.args) && s.args.length >= 1 && !['CNOT', 'CX', 'CZ', 'SWAP'].includes(op)) {
            return { op: 'GATE', args: s.args, labelLatex: gateLabel(op) };
          }
          return s;
        });
      }
      out += `<div class="circuit-block">${renderCircuitHtml(circuit)}</div>`;
    } catch (e) {
      out += renderErrorBox(e?.message ?? 'Invalid circuit');
    }
    last = re.lastIndex;
  }
  out += rawText.slice(last);

  const cmds = includeCommandsBlockHtml ? `<div style="display:none">${includeCommandsBlockHtml}</div>` : '';
  return `${cmds}${out}`;
}


