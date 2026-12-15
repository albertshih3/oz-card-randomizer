type LinearRgb = [number, number, number];

function fromHex(input: string): LinearRgb {
  const color = input.startsWith("#") ? input.slice(1) : input;
  if (!/^[0-9a-fA-F]{6}$/.test(color)) {
    throw new Error(`Expected a 6-digit hex color, got "${input}"`);
  }
  const channel = (offset: number) => {
    const value = parseInt(color.slice(offset, offset + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return [channel(0), channel(2), channel(4)];
}

/** Tailwind 4 ships its palette as OKLCH; convert to linear sRGB. */
function fromOklch(input: string): LinearRgb {
  const match = input.match(
    /^oklch\(\s*([\d.]+)(%)?\s+([\d.]+)\s+([\d.]+)(?:deg)?\s*\)$/,
  );
  if (!match) {
    throw new Error(`Unsupported color "${input}"`);
  }
  const lightness = parseFloat(match[1]) / (match[2] ? 100 : 1);
  const chroma = parseFloat(match[3]);
  const hue = (parseFloat(match[4]) * Math.PI) / 180;
  const a = chroma * Math.cos(hue);
  const b = chroma * Math.sin(hue);

  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const clamp = (value: number) => Math.min(1, Math.max(0, value));
  return [
    clamp(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    clamp(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    clamp(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

function relativeLuminance(color: string): number {
  const [r, g, b] = color.startsWith("oklch")
    ? fromOklch(color)
    : fromHex(color);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2.x contrast ratio, from 1 (identical) to 21 (black on white). */
export function contrastRatio(background: string, foreground: string): number {
  const a = relativeLuminance(background);
  const b = relativeLuminance(foreground);
  const lighter = Math.max(a, b);
  const darker = Math.min(a, b);
  return (lighter + 0.05) / (darker + 0.05);
}
