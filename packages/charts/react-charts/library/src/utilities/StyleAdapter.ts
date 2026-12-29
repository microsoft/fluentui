import type { Font, Margin } from '@fluentui/chart-utilities';
import { color as d3Color, hsl as d3Hsl, rgb as d3Rgb } from 'd3-color';
import type { HSLColor, RGBColor } from 'd3-color';

const colorNumber = '[+-]?(?:\\d*\\.)?\\d+(?:[eE][+-]?\\d+)?';
const rgbChannels = `\\s*(${colorNumber})\\s*,\\s*(${colorNumber})\\s*,\\s*(${colorNumber})\\s*`;
const rgbPattern = new RegExp(`^rgb\\(${rgbChannels}\\)$`, 'i');
const rgbaPattern = new RegExp(`^rgba\\(${rgbChannels},\\s*(${colorNumber})\\s*\\)$`, 'i');
const alphaChannel = `\\s*(?:/\\s*(${colorNumber}%?)\\s*)?`;
const spacedRgbPattern = new RegExp(
  `^rgba?\\(\\s*(${colorNumber}%?)\\s+(${colorNumber}%?)\\s+(${colorNumber}%?)${alphaChannel}\\)$`,
  'i',
);
const spacedHslPattern = new RegExp(
  `^hsla?\\(\\s*(${colorNumber})(deg|grad|rad|turn)?\\s+(${colorNumber}%)\\s+(${colorNumber}%)${alphaChannel}\\)$`,
  'i',
);
const degreesPerHueUnit: Record<string, number> = { deg: 1, grad: 0.9, rad: 180 / Math.PI, turn: 360 };

const parseChannel = (channel: string, percentBase: number): number =>
  channel.endsWith('%') ? (parseFloat(channel) / 100) * percentBase : Number(channel);
const clampUnit = (value: number): number => Math.max(0, Math.min(1, value));

/**
 * Parses CSS colors, including the fractional RGB and space-separated RGB/HSL syntax that D3 rejects.
 */
export const parseColor = (value: string): RGBColor | HSLColor | undefined => {
  const parsed = d3Color(value);
  if (parsed) {
    return parsed;
  }

  // Like D3, tolerate the undefined that a scale without a matching range returns
  const color = String(value).trim();
  const rgbMatch = rgbPattern.exec(color) ?? rgbaPattern.exec(color) ?? spacedRgbPattern.exec(color);
  const hslMatch = rgbMatch ? null : spacedHslPattern.exec(color);
  const alpha = parseChannel(rgbMatch?.[4] ?? hslMatch?.[5] ?? '1', 1);
  let channels: number[];
  if (rgbMatch) {
    channels = rgbMatch.slice(1, 4).map(channel => parseChannel(channel, 255));
  } else if (hslMatch) {
    channels = [
      Number(hslMatch[1]) * degreesPerHueUnit[hslMatch[2]?.toLowerCase() ?? 'deg'],
      parseChannel(hslMatch[3], 1),
      parseChannel(hslMatch[4], 1),
    ];
  } else {
    return undefined;
  }
  if (![...channels, alpha].every(Number.isFinite)) {
    return undefined;
  }

  const [first, second, third] = channels;
  return rgbMatch
    ? d3Rgb(first, second, third, clampUnit(alpha))
    : d3Hsl(first, clampUnit(second), clampUnit(third), clampUnit(alpha));
};

export const getValidColor = (value: unknown): string | undefined =>
  typeof value === 'string' && parseColor(value) ? value : undefined;

/**
 * Rewrites colors that D3 cannot parse into a form it can interpolate.
 */
export const getInterpolableColor = (color: string): string =>
  d3Color(color) ? color : parseColor(color)?.formatRgb() ?? color;

export const getValidStyleNumber = (value: unknown, min = 0, max = Infinity): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max ? value : undefined;

const fontIdentifier = '[-_a-zA-Z\\u0080-\\uffff][-_a-zA-Z0-9\\u0080-\\uffff]*';
const fontName =
  `(?:${fontIdentifier}(?:[ \\t]+${fontIdentifier})*|` + `"[^"\\\\\\x00-\\x1f;{}<>]+"|'[^'\\\\\\x00-\\x1f;{}<>]+')`;
const fontFamilyPattern = new RegExp(`^${fontName}(?:[ \\t]*,[ \\t]*${fontName})*$`);

export const getValidFontFamily = (value: unknown): string | undefined =>
  typeof value === 'string' && fontFamilyPattern.test(value.trim()) ? value : undefined;

export const getValidFontWeight = (value: unknown): number | 'normal' | 'bold' | 'bolder' | 'lighter' | undefined => {
  if (value === 'normal' || value === 'bold' || value === 'bolder' || value === 'lighter') {
    return value;
  }
  return getValidStyleNumber(value, 1, 1000);
};

const lengthPattern = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:px|em|rem|ex|ch|vw|vh|vmin|vmax|cm|mm|in|pt|pc|%)?$/i;

export const getValidStyleLength = (value: unknown): string | undefined => {
  if (typeof value === 'number') {
    return getValidStyleNumber(value) !== undefined ? `${value}px` : undefined;
  }
  if (typeof value !== 'string' || !lengthPattern.test(value.trim()) || !Number.isFinite(parseFloat(value))) {
    return undefined;
  }
  if (parseFloat(value) < 0) {
    return undefined;
  }
  return /[a-z%]$/i.test(value.trim()) ? value : `${Number(value)}px`;
};

const getValidShadow = (value: unknown): string | undefined => {
  if (value === 'none') {
    return value;
  }
  if (typeof value !== 'string') {
    return undefined;
  }
  const parts = value.match(/(?:rgba?|hsla?)\([^()]*\)|\S+/gi) ?? [];
  let lengths = 0;
  let colors = 0;
  for (const part of parts) {
    if (getValidColor(part) || part.toLowerCase() === 'currentcolor') {
      colors++;
    } else if (lengthPattern.test(part) && !part.endsWith('%') && Number.isFinite(parseFloat(part))) {
      lengths++;
      if ((lengths === 3 && parseFloat(part) < 0) || (!/[a-z]$/i.test(part) && Number(part) !== 0)) {
        return undefined;
      }
    } else {
      return undefined;
    }
  }
  return (lengths === 2 || lengths === 3) && colors <= 1 ? value : undefined;
};

export const getValidFont = (font: Partial<Font> | undefined): Partial<Font> | undefined =>
  font
    ? {
        color: getValidColor(font.color),
        ...(font.family !== undefined ? { family: getValidFontFamily(font.family) } : {}),
        ...(font.size !== undefined ? { size: getValidStyleNumber(font.size, 1) } : {}),
        ...(font.weight !== undefined ? { weight: getValidFontWeight(font.weight) } : {}),
        ...(font.shadow !== undefined ? { shadow: getValidShadow(font.shadow) } : {}),
      }
    : undefined;

export const getValidPadding = (padding: Partial<Margin> | undefined, min = 0): Partial<Margin> | undefined => {
  if (!padding) {
    return undefined;
  }
  const result: Partial<Margin> = {};
  (['t', 'r', 'b', 'l', 'pad'] as const).forEach(key => {
    const value = getValidStyleNumber(padding[key], min);
    if (value !== undefined) {
      result[key] = value;
    }
  });
  return result;
};

export const getValidTextAlign = (value: unknown): 'left' | 'center' | 'right' | undefined =>
  value === 'left' || value === 'center' || value === 'right' ? value : undefined;
