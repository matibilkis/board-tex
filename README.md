# Board-Tex

A minimalistic, browser-based LaTeX equation renderer designed for creating presentation-ready math equations. Perfect for quickly generating high-quality equation screenshots for slides.

![Board-Tex](https://img.shields.io/badge/LaTeX-MathJax-blue) ![License](https://img.shields.io/badge/license-MIT-green)

## ✨ Features

- **Live LaTeX Rendering** - Instant preview with MathJax
- **Custom Color Themes** - Create unlimited color palettes for text and background
- **Custom Commands** - Define your own `\newcommand` macros
- **Area Selection** - Select and copy specific equation regions as PNG
- **Persistent Storage** - All your themes, content, and commands are saved automatically
- **Keyboard-Driven** - Fast workflow with keyboard shortcuts
- **Zero Dependencies** - Single HTML file, works offline

## 🚀 Quick Start

1. **Download** `index.html`
2. **Open** in any modern browser
3. **Start typing** LaTeX equations!

Or use it online: [GitHub Pages](https://matibilkis.github.io/board-tex/)

## ⌨️ Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `Tab` | Toggle LaTeX editor |
| `S` | Enter area selection mode |
| `C` | Open commands panel |
| `Ctrl+1-9` | Switch between themes |
| `Esc` | Close any open panel |

## 📖 Usage Guide

### Writing Equations

1. Press `Tab` to open the editor
2. Type your LaTeX code (e.g., `$$\ket{\psi} = \alpha\ket{0} + \beta\ket{1}$$`)
3. Press `Tab` again to hide the editor and see your equation
4. Equations render automatically as you type

### Custom Themes

**Create a new theme:**
- Click the `+` button (top-right)
- Pick text and background colors
- Click "Save"

**Edit existing theme:**
- Right-click any theme button
- Adjust colors
- Click "Save"

**Delete theme:**
- Drag a theme button to the 🗑️ trash icon (bottom-right)
- Or right-click → Delete

**Keyboard shortcuts:**
- `Ctrl+1` through `Ctrl+9` switch themes instantly

### Custom Commands

Press `C` to open the commands panel where you can:

- Define custom `\newcommand` macros
- Pre-loaded with physics notation (`\bra`, `\ket`, `\braket`, `\expect`)
- Pre-loaded with math sets (`\R`, `\C`, `\N`, `\Z`)

Example:
```latex
\newcommand{\myop}{\hat{O}}
\newcommand{\state}[1]{\ket{#1}}
```

Commands are automatically available in all your equations!

### Copying Equations

**Area Selection:**
1. Press `S` to enter selection mode
2. Click and drag to select the area you want
3. Release to copy as PNG
4. Paste directly into Google Slides, PowerPoint, etc.

The selection tool captures exactly what you see on screen with high resolution.

## 🎨 Default Themes

- **Dark** - White text on black background
- **Light** - Black text on white background  
- **Yellow** - Yellow text on black background
- **Cyan** - Cyan text on black background

All themes can be customized or deleted (except you must keep at least one).

## 💾 Data Storage

All data is stored locally in your browser using `localStorage`:

- ✅ **Themes** - Your custom color palettes
- ✅ **Content** - Your LaTeX equations
- ✅ **Commands** - Your custom macros
- ✅ **Current theme** - Which theme is active

**Privacy:** Nothing is sent to any server. Everything stays in your browser.

**To clear data:** Open browser DevTools (F12) → Console → type: `localStorage.clear()`

## 🛠️ Technical Details

- **Math Rendering:** MathJax 3 (CHTML output)
- **Image Capture:** dom-to-image-more
- **Storage:** Browser localStorage API
- **No build process** - Just open the HTML file!

## 📝 Example LaTeX

### Quantum Mechanics
```latex
$$\ket{\psi} = \alpha\ket{0} + \beta\ket{1}$$
$$\braket{\psi}{\phi} = \sum_i c_i^* d_i$$
$$\expect{H} = \bra{\psi} H \ket{\psi}$$
```

### Linear Algebra
```latex
$$A = \begin{pmatrix} a & b \\ c & d \end{pmatrix}$$
$$\det(A) = ad - bc$$
```

### Calculus
```latex
$$\int_{-\infty}^{\infty} e^{-x^2} dx = \sqrt{\pi}$$
$$\frac{d}{dx}\left( x^n \right) = nx^{n-1}$$
```

## 🤝 Contributing

Contributions welcome! This is a single-file application, so:

1. Fork the repository
2. Make your changes to `index.html`
3. Test thoroughly
4. Submit a pull request

## 📄 License

MIT License - feel free to use, modify, and distribute!

## 🙏 Acknowledgments

- [MathJax](https://www.mathjax.org/) - Beautiful math rendering
- [dom-to-image-more](https://github.com/1904labs/dom-to-image-more) - High-quality image capture
- **Claude (Anthropic)** - Code implementation and technical development assistance

## 💡 Tips

- **Zoom in** your browser (Ctrl/Cmd +) for higher resolution screenshots
- **Use custom commands** to speed up repetitive notation
- **Create theme presets** for different presentation styles
- **The editor auto-saves** - close and reopen, your work is still there!

---

Made with ❤️ for the LaTeX community
