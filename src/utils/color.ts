export type HsvColor = {
  h: number
  s: number
  v: number
}

const HEX6 = /^#?([0-9a-fA-F]{6})$/

export function isValidHexColor(value: string): boolean {
  return HEX6.test(value.trim())
}

export function normalizeHexColor(value: string): string {
  const match = HEX6.exec(value.trim())
  if (!match) {
    return value.trim()
  }
  return `#${match[1].toUpperCase()}`
}

export function hexToHsv(hex: string): HsvColor {
  const normalized = normalizeHexColor(hex)
  const value = Number.parseInt(normalized.slice(1), 16)
  const r = ((value >> 16) & 255) / 255
  const g = ((value >> 8) & 255) / 255
  const b = (value & 255) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const delta = max - min
  let h = 0
  if (delta !== 0) {
    if (max === r) {
      h = ((g - b) / delta) % 6
    } else if (max === g) {
      h = (b - r) / delta + 2
    } else {
      h = (r - g) / delta + 4
    }
    h *= 60
    if (h < 0) {
      h += 360
    }
  }
  const s = max === 0 ? 0 : delta / max
  return { h, s, v: max }
}

export function hsvToHex({ h, s, v }: HsvColor): string {
  const c = v * s
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = v - c
  let r = 0
  let g = 0
  let b = 0
  if (h < 60) {
    r = c
    g = x
  } else if (h < 120) {
    r = x
    g = c
  } else if (h < 180) {
    g = c
    b = x
  } else if (h < 240) {
    g = x
    b = c
  } else if (h < 300) {
    r = x
    b = c
  } else {
    r = c
    b = x
  }
  const toHex = (channel: number) =>
    Math.round((channel + m) * 255)
      .toString(16)
      .padStart(2, '0')
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase()
}

export function hueToHex(h: number): string {
  return hsvToHex({ h, s: 1, v: 1 })
}
