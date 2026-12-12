// Relative luminance (0 black … 1 white) of a #rrggbb colour; 0.5 for anything else.
export function luminance(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '')
  if (!m) return 0.5
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(m[1].slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

// Team colour as CSS vars: --c is the colour itself (fills, glows); --ct is a version
// that stays readable as text or an outline on the dark theme (a black team gets light grey).
export function teamVars(color) {
  if (!color) return {}
  return { '--c': color, '--ct': luminance(color) < 0.06 ? '#aab4c0' : color }
}
