---
name: mobile-dark-ui
description: Use when designing, updating, auditing, or optimizing HTML/CSS interfaces for mobile devices or dark mode.
---

# Mobile and Dark UI Verification

Use this skill for every front-end visual change or UI audit.

## Verification checklist

### Dark mode

- Always test both system modes: `prefers-color-scheme: light` and `prefers-color-scheme: dark`.
- Keep `meta name="color-scheme" content="light dark"` and `:root { color-scheme: light dark; }`.
- Use matching theme-color metadata for browser chrome.
- Verify text, borders, buttons, links, shadows, cards, and native controls in both modes.
- Prefer shared color tokens and media-query fallbacks. Do not hardcode a single background or text color in JavaScript.
- Handle system theme changes at runtime and keep a fallback for browsers with `addListener` only.

### Mobile

- Test at 320 px, 375 px, 768 px, and desktop widths.
- Use `100dvh` with a `100vh` fallback for page sizing.
- Use `clamp()` and rem-based typography, spacing, and minimum control sizes.
- Avoid fixed text heights; use `min-block-size` so zoomed or translated text can grow.
- Keep controls comfortably tappable, generally at least 44 px high.
- Prevent horizontal overflow and test long words with `overflow-wrap: anywhere`.
- Check safe-area constraints when the app is installed or embedded.

## Implementation pattern

```css
:root {
  color-scheme: light dark;
  --page-light: #eef6ff;
  --page-dark: #111827;
  --page: var(--page-light);
  --text: #172033;
}

@media (prefers-color-scheme: dark) {
  :root {
    --page: var(--page-dark);
    --text: #f8fafc;
  }
}

body {
  min-height: 100vh;
  min-height: 100dvh;
  padding: clamp(1rem, 4vw, 2.5rem);
}
```

## Acceptance criteria

- Both themes remain readable and visually consistent.
- The layout reflows at 320 px without horizontal scrolling.
- Controls remain usable by touch and keyboard.
- Zoomed text is not clipped or overlapped.
- Theme changes are reflected immediately without requiring a reload.
