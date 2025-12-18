import { mustGetById } from './dom.js';

const QUANTUM_TEMPLATES = [
  {
    id: 'bell',
    title: 'Bell pair (EPR) preparation',
    description: 'Create |Φ+⟩ and list the 4 Bell states.',
    content: String.raw`$$\textbf{Bell states}$$
$$
\begin{aligned}
\ket{\Phi^\pm} &= \frac{1}{\sqrt{2}}\left(\ket{00}\pm\ket{11}\right)\\
\ket{\Psi^\pm} &= \frac{1}{\sqrt{2}}\left(\ket{01}\pm\ket{10}\right)
\end{aligned}
$$

:::quantikz
\begin{quantikz}
\lstick{$\ket{0}$} & \gate{H} & \ctrl{1} & \qw \\
\lstick{$\ket{0}$} & \qw      & \targ{}  & \qw
\end{quantikz}
:::
`,
  },
  {
    id: 'ghz',
    title: 'GHZ state (3 qubits)',
    description: 'Prepare (|000⟩ + |111⟩)/√2.',
    content: String.raw`$$\textbf{GHZ state}$$
$$\ket{\mathrm{GHZ}_3} = \frac{1}{\sqrt{2}}\left(\ket{000}+\ket{111}\right)$$

:::quantikz
\begin{quantikz}
\lstick{$\ket{0}$} & \gate{H} & \ctrl{1} & \qw       & \qw \\
\lstick{$\ket{0}$} & \qw      & \targ{}  & \ctrl{1}  & \qw \\
\lstick{$\ket{0}$} & \qw      & \qw      & \targ{}   & \qw
\end{quantikz}
:::
`,
  },
  {
    id: 'teleport',
    title: 'Quantum teleportation (core circuit)',
    description: 'Entangle, Bell-measure, and note the correction rule.',
    content: String.raw`$$\textbf{Teleportation (core)}$$
Let \(\ket{\psi} = \alpha\ket{0}+\beta\ket{1}\). After measuring the first two qubits (outcomes \(m_1,m_2\in\{0,1\}\)),
the third qubit becomes \(X^{m_2}Z^{m_1}\ket{\psi}\).

:::quantikz
\begin{quantikz}
\lstick{$\ket{\psi}$} & \qw      & \qw      & \ctrl{1} & \gate{H} & \meter{} & \qw \\
\lstick{$\ket{0}$}    & \gate{H} & \ctrl{1} & \targ{}  & \qw      & \meter{} & \qw \\
\lstick{$\ket{0}$}    & \qw      & \targ{}  & \qw      & \qw      & \qw      & \qw
\end{quantikz}
:::
`,
  },
  {
    id: 'measurement',
    title: 'Projective measurement + Born rule',
    description: 'State update with projectors and probabilities.',
    content: String.raw`$$\textbf{Born rule / projective measurement}$$
Given projectors \(\{P_k\}\) with \(\sum_k P_k = I\):
$$p(k) = \bra{\psi}P_k\ket{\psi}$$
Post-measurement state (conditioned on outcome \(k\)):
$$\ket{\psi_k} = \frac{P_k\ket{\psi}}{\sqrt{p(k)}}$$
Density-matrix form:
$$p(k)=\mathrm{Tr}(P_k\rho),\qquad \rho_k = \frac{P_k\rho P_k}{\mathrm{Tr}(P_k\rho)}.$$
`,
  },
  {
    id: 'density',
    title: 'Density matrices + partial trace',
    description: 'Reduced state and von Neumann entropy.',
    content: String.raw`$$\textbf{Density matrices and partial trace}$$
Pure state: \(\rho = \ket{\psi}\bra{\psi}\).

For a bipartite system \(AB\), the reduced state on \(A\) is
$$\rho_A = \mathrm{Tr}_B(\rho_{AB}).$$

Von Neumann entropy:
$$S(\rho) = -\mathrm{Tr}(\rho\log\rho).$$
`,
  },
  {
    id: 'kraus',
    title: 'Quantum channels (Kraus / CPTP)',
    description: 'Operator-sum representation + trace-preserving condition.',
    content: String.raw`$$\textbf{Quantum channel (CPTP)}$$
Kraus form:
$$\mathcal{E}(\rho)=\sum_k E_k\,\rho\,E_k^\dagger$$
Trace-preserving condition:
$$\sum_k E_k^\dagger E_k = I.$$

Example: dephasing on a qubit (\(p\in[0,1]\)):
$$E_0=\sqrt{1-p}\,I,\quad E_1=\sqrt{p}\,Z.$$
`,
  },
];

export function initTemplates({ sessions, toast, renderer }) {
  const panel = document.getElementById('templates-panel');
  const list = document.getElementById('templates-list');
  const btnClose = document.getElementById('templates-close');

  // Allow running on pages that don't include the templates panel.
  if (!panel || !list || !btnClose) {
    return {
      open: () => {},
      close: () => {},
      isOpen: () => false,
      toggle: () => {},
    };
  }

  function isOpen() {
    return panel.classList.contains('active');
  }

  function open() {
    panel.classList.add('active');
  }

  function close() {
    panel.classList.remove('active');
  }

  function createFromTemplate(tpl) {
    const created = sessions.addSession({
      title: tpl.title,
      content: tpl.content,
    });
    close();
    toast?.show?.(`New session: ${created.title}`, 1400);
    // Bring up editor so the user can tweak immediately.
    if (renderer?.editor) {
      renderer.editor.classList.remove('hidden');
      renderer.editor.focus();
    }
  }

  function renderList() {
    list.innerHTML = '';
    QUANTUM_TEMPLATES.forEach((tpl) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'template-item';
      btn.innerHTML = `<div class="template-title">${tpl.title}</div>
<div class="template-desc">${tpl.description}</div>`;
      btn.addEventListener('click', () => createFromTemplate(tpl));
      list.appendChild(btn);
    });
  }

  btnClose.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    close();
  });

  // Templates button is re-rendered as part of the sessions bar, so bind via delegation.
  document.addEventListener('click', (e) => {
    const btn = e.target?.closest?.('#templates-btn');
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    open();
  });

  renderList();

  return {
    open,
    close,
    isOpen,
    toggle: () => (isOpen() ? close() : open()),
  };
}


