module.exports = {
  content: ["./popup.tsx", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "var(--bg-canvas)",
        surface: "var(--bg-surface)",
        subtle: "var(--bg-subtle)",
        hover: "var(--bg-hover)",
        selected: "var(--bg-selected)",
        "border-subtle": "var(--border-subtle)",
        "border-strong": "var(--border-strong)",
        primary: "var(--text-primary)",
        secondary: "var(--text-secondary)",
        muted: "var(--text-muted)",
        accent: "var(--accent)",
        "accent-hover": "var(--accent-hover)",
        "accent-soft": "var(--accent-soft)",
        "accent-text": "var(--accent-text)",
        "accent-fg": "var(--accent-fg)",
        danger: "var(--danger)",
        "danger-text": "var(--danger-text)",
        "danger-soft": "var(--danger-soft)",
        "warning-bg": "var(--warning-bg)",
        "warning-border": "var(--warning-border)",
        "warning-text": "var(--warning-text)",
        "success-text": "var(--success-text)"
      }
    }
  },
  plugins: []
}
