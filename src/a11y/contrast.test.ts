// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("../index.css", import.meta.url), "utf8");

function tokens(selector: string): Map<string, string> {
  const block = css.slice(css.indexOf(`${selector} {`));
  const body = block.slice(0, block.indexOf("}"));
  return new Map(
    [...body.matchAll(/--c-([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1] ?? "", m[2] ?? ""]),
  );
}

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(a: string, b: string): number {
  const [light = 0, dark = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/** Backgrounds on which `--c-line-strong` outlines a button or a field. */
const SURFACES = ["app", "surface", "control", "selected", "hover"];

/** Text and its background (WCAG 1.4.3). The brand colours are the same in both themes. */
const TEXT_PAIRS = [
  ["fg", "app"],
  ["muted", "app"],
  ["muted", "surface"],
  ["muted", "hover"],
  ["fg-2", "hover"],
  ["on-accent", "accent"],
  ["on-accent", "accent-hover"],
  ["on-danger", "danger"],
  ["danger", "app"],
  ["danger", "danger-bg"],
  ["success", "app"],
  ["success", "success-bg"],
] as const;
const BRAND_PAIRS = [
  ["on-stage", "stage"],
  ["stage-2", "stage"],
  ["crest", "stage"],
  ["on-stage", "film"],
] as const;

describe("text (WCAG 1.4.3)", () => {
  const brand = tokens(":root");
  for (const selector of [":root", ":root.dark"]) {
    it(`${selector}: every text reaches 4.5:1`, () => {
      const theme = new Map([...brand, ...tokens(selector)]);
      for (const [text, background] of [...TEXT_PAIRS, ...BRAND_PAIRS]) {
        const value = ratio(theme.get(text) ?? "", theme.get(background) ?? "");
        expect(value, `${text} on ${background}`).toBeGreaterThanOrEqual(4.5);
      }
    });
  }
});

describe("control borders (WCAG 1.4.11)", () => {
  for (const selector of [":root", ":root.dark"]) {
    it(`${selector}: line-strong reaches 3:1 on every surface`, () => {
      const theme = tokens(selector);
      for (const surface of SURFACES) {
        const value = ratio(theme.get("line-strong") ?? "", theme.get(surface) ?? "");
        expect(value, surface).toBeGreaterThanOrEqual(3);
      }
    });
  }
});
