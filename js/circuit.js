import { getBrightness } from './utils.js';

// Meter symbol version: 2024-01 - traditional curved arrow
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

function estimateGateWidth(latex, baseSize) {
  // Estimate gate width needed for LaTeX label
  // Single letters keep baseSize, longer text shrinks to fit exactly
  const inner = stripMathDelims(latex);
  if (!inner) return baseSize;
  
  // Count effective character width, accounting for visual width differences
  let charCount = 0;
  let hasSubscript = false;
  
  // Process character by character, accounting for special patterns
  let i = 0;
  while (i < inner.length) {
    // Check for subscript pattern _{...} (with braces)
    if (i < inner.length - 1 && inner[i] === '_' && inner[i + 1] === '{') {
      hasSubscript = true;
      // Count the subscript content (find closing brace)
      let j = i + 2;
      let depth = 1;
      let subscriptContent = '';
      while (j < inner.length && depth > 0) {
        if (inner[j] === '{') depth++;
        else if (inner[j] === '}') depth--;
        else if (depth === 1) subscriptContent += inner[j];
        j++;
      }
      // Count subscript characters - subscripts are smaller so take less space
      for (let k = 0; k < subscriptContent.length; k++) {
        if (/[α-ωΑ-Ωθφπ∑∫]/.test(subscriptContent[k])) {
          charCount += 0.7; // Greek in subscript
        } else {
          charCount += 0.5; // Regular char in subscript (smaller)
        }
      }
      charCount += 0.3; // Base width for subscript notation
      i = j;
      continue;
    }
    
    // Check for subscript pattern _x (without braces, single char)
    if (i < inner.length && inner[i] === '_' && i + 1 < inner.length && inner[i + 1] !== '{') {
      hasSubscript = true;
      // Count the subscripted character - subscripts are smaller so take less space
      const subChar = inner[i + 1];
      if (/[α-ωΑ-Ωθφπ∑∫]/.test(subChar)) {
        charCount += 0.7; // Greek in subscript
      } else {
        charCount += 0.5; // Regular char in subscript (smaller)
      }
      charCount += 0.3; // Base width for subscript notation
      i += 2;
      continue;
    }
    
    // Check for superscript pattern ^{...}
    if (i < inner.length - 1 && inner[i] === '^' && inner[i + 1] === '{') {
      let j = i + 2;
      let depth = 1;
      while (j < inner.length && depth > 0) {
        if (inner[j] === '{') depth++;
        if (inner[j] === '}') depth--;
        j++;
      }
      charCount += 1.5; // Superscript pattern adds width
      i = j;
      continue;
    }
    
    // Check for \frac
    if (inner.slice(i, i + 5) === '\\frac') {
      charCount += 8; // Fraction takes significant space
      i += 5;
      continue;
    }
    
    // Greek letters are wider
    if (/[α-ωΑ-Ωθφπ∑∫]/.test(inner[i])) {
      charCount += 1.2;
    }
    // Parentheses add slight width
    else if (/[()]/.test(inner[i])) {
      charCount += 1.0;
    }
    // Regular character
    else {
      charCount += 1.0;
    }
    i++;
  }
  
  // For single letters, keep the base size
  if (charCount <= 1 && !hasSubscript && !inner.match(/[_{^]/)) {
    return baseSize;
  }
  
  // Estimate width: ~10-12px per character at gateFontSize (26px)
  // More accurate for longer labels
  const estimatedWidth = charCount * 10.5;
  // Always use minimal padding for tight fit on all gates
  const padding = 0; // No padding - tight fit for all gates
  // Longer text shrinks to fit exactly
  return estimatedWidth + padding * 2;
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

      if (cell.match(/\\meter(D)?\{\}/)) {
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
  
  // Pre-calculate gate widths to adjust spacing
  const gateWidths = circuit.steps.map((step) => {
    if (step.op === 'GATE' && step.labelLatex) {
      return estimateGateWidth(step.labelLatex, o.gateSize);
    }
    if (step.op === 'MEASURE') {
      return o.gateSize; // Measurement gates are standard size
    }
    // For 2-qubit gates (CNOT, CZ, SWAP), use standard spacing
    return o.gateSize;
  });
  
  // Calculate column positions with spacing that accommodates gate widths
  // Add extra spacing between columns to show wire segments
  const minWireGap = 16; // Minimum wire visible between gates
  const wireBeforeFirstGate = 20; // Wire visible before first gate
  const colXs = [];
  let currentX = o.leftPad + wireBeforeFirstGate;
  for (let col = 0; col < cols; col += 1) {
    const gateW = gateWidths[col];
    colXs.push(currentX + gateW / 2);
    // Next column starts after this gate + wire gap
    currentX += gateW + minWireGap;
  }
  
  const width = currentX + o.rightPad;
  const height = o.topPad + (circuit.qubits - 1) * o.wireSpacing + o.bottomPad;

  // Add margin so thick strokes never get clipped by the SVG viewport.
  const m = Math.max(8, o.strokeWidth * 2);
  const vbX = -m;
  const vbY = -m;
  const vbW = width + 2 * m;
  const vbH = height + 2 * m;

  const wireYs = Array.from({ length: circuit.qubits }, (_, i) => o.topPad + i * o.wireSpacing);

  const parts = [];
  const labelParts = [];
  const ox = -vbX;
  const oy = -vbY;

  parts.push(`<div class="circuit-wrap" style="width:${vbW}px;height:${vbH}px">`);
  parts.push(
    `<svg class="circuit-svg" viewBox="${vbX} ${vbY} ${vbW} ${vbH}" width="${vbW}" height="${vbH}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Quantum circuit" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">`,
  );

  // Find the last measurement gate for each qubit to stop wires there
  const lastMeasureCol = Array.from({ length: circuit.qubits }, () => -1);
  circuit.steps.forEach((step, col) => {
    if (step.op === 'MEASURE' && step.args && step.args.length > 0) {
      const q = step.args[0];
      if (q >= 0 && q < circuit.qubits) {
        lastMeasureCol[q] = col;
      }
    }
  });

  // Draw wire segments between gates (not through them)
  for (let q = 0; q < circuit.qubits; q += 1) {
    const y = wireYs[q];
    const measureCol = lastMeasureCol[q];
    
    // Draw wire from start to first gate (ensuring wire is visible before gate)
    if (cols > 0) {
      const firstGateX = colXs[0];
      const firstGateW = gateWidths[0];
      const wireBeforeFirst = firstGateX - firstGateW / 2;
      // Ensure there's visible wire before the first gate
      if (wireBeforeFirst > o.leftPad) {
        parts.push(
          `<line x1="${o.leftPad}" y1="${y}" x2="${wireBeforeFirst}" y2="${y}" stroke="currentColor" stroke-width="${o.strokeWidth}" />`,
        );
      }
    }
    
    // Draw wire segments between gates
    for (let col = 0; col < cols - 1; col += 1) {
      const currentGateX = colXs[col];
      const currentGateW = gateWidths[col];
      const nextGateX = colXs[col + 1];
      const nextGateW = gateWidths[col + 1];
      
      // Skip if this is a measurement gate (wire stops there)
      if (measureCol >= 0 && col >= measureCol) continue;
      
      const wireStartX = currentGateX + currentGateW / 2;
      const wireEndX = nextGateX - nextGateW / 2;
      parts.push(
        `<line x1="${wireStartX}" y1="${y}" x2="${wireEndX}" y2="${y}" stroke="currentColor" stroke-width="${o.strokeWidth}" />`,
      );
    }
    
    // Draw wire after last gate (unless it's a measurement)
    if (cols > 0 && (measureCol < 0 || measureCol >= cols - 1)) {
      const lastGateX = colXs[cols - 1];
      const lastGateW = gateWidths[cols - 1];
      // Only draw if not a measurement gate
      if (measureCol < 0 || measureCol >= cols) {
        parts.push(
          `<line x1="${lastGateX + lastGateW / 2}" y1="${y}" x2="${width - o.rightPad}" y2="${y}" stroke="currentColor" stroke-width="${o.strokeWidth}" />`,
        );
      }
    }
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
      
      if (op === 'MEASURE') {
        // Render measurement gate with measurement.png image
        const q = args[0];
        if (!(q >= 0 && q < circuit.qubits)) return;
        const y = wireYs[q];
        const size = o.gateSize;
        const gateWidth = gateWidths[col];
        // Draw gate box
        parts.push(
          `<rect class="gate" x="${x - gateWidth / 2}" y="${y - size / 2}" width="${gateWidth}" height="${size}" rx="8" fill="var(--board-bg)" stroke="currentColor" stroke-width="${o.strokeWidth}" />`,
        );
        // Determine if background is dark to choose appropriate image
        const bgColor = getComputedStyle(document.documentElement).getPropertyValue('--board-bg').trim();
        let isDark = true; // Default to dark
        if (bgColor) {
          // Convert rgb/rgba to hex if needed, or use hex directly
          let hexColor = bgColor;
          const rgbMatch = bgColor.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
          if (rgbMatch) {
            const r = Number.parseInt(rgbMatch[1], 10).toString(16).padStart(2, '0');
            const g = Number.parseInt(rgbMatch[2], 10).toString(16).padStart(2, '0');
            const b = Number.parseInt(rgbMatch[3], 10).toString(16).padStart(2, '0');
            hexColor = `#${r}${g}${b}`;
          }
          // Ensure it starts with # for getBrightness
          if (!hexColor.startsWith('#')) {
            hexColor = '#' + hexColor;
          }
          isDark = getBrightness(hexColor) < 128;
        }
        const measurementImage = isDark ? './measurement_dark.png' : './measurement.png';
        // Draw measurement image (meter symbol with arrow)
        // Size the image to fit nicely in the gate box
        const imgSize = size * 0.7; // Use 70% of gate size for the image
        const imgX = x - imgSize / 2;
        const imgY = y - imgSize / 2;
        // Use both href and xlink:href for maximum compatibility
        parts.push(
          `<image href="${measurementImage}" xlink:href="${measurementImage}" x="${imgX}" y="${imgY}" width="${imgSize}" height="${imgSize}" preserveAspectRatio="xMidYMid meet" />`,
        );
        return;
      } else {
        // Regular gate with LaTeX label
        const latex = step.labelLatex ?? '';
        // Use pre-calculated gate width
        const gateWidth = gateWidths[col];
        const gateLeft = x - gateWidth / 2;
        parts.push(
          `<rect class="gate" x="${gateLeft}" y="${y - size / 2}" width="${gateWidth}" height="${size}" rx="8" fill="var(--board-bg)" stroke="currentColor" stroke-width="${o.strokeWidth}" />`,
        );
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


