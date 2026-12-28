import { describe, expect, it } from "vitest";
import { errorText } from "./errors";
import italian from "./errors.it.json";

const sources = import.meta.glob<string>(
  ["../../src-tauri/src/**/*.rs", "../../src-tauri/crates/*/src/**/*.rs"],
  { query: "?raw", import: "default", eager: true },
);

/** Files whose sentences are only technical details, never the message of an error. */
const DETAILS_ONLY =
  /\/(dv-media\/src\/probe|dv-queue\/src\/bin\/.*|.*\/tests|dv-queue\/src\/tests)\.rs$/;
const TEST_MODULE = /#\[cfg\(test\)\]\s*(?:#\[[^\]]*\]\s*)*mod \w+ \{/;

const SQL = /^(SELECT|INSERT|UPDATE|DELETE) /;

const anyName = (text: string) => text.replace(/\{\w+\}/g, "{}");

/** Sentences (a string that ends like one) in the Rust code that is not a test or a comment. */
function sentences(source: string): string[] {
  const code = (source.split(TEST_MODULE)[0] ?? "").replace(/^\s*\/\/.*$/gm, "");
  return [...code.matchAll(/"((?:[^"\\]|\\[\s\S])*)"/g)]
    .map((m) => (m[1] ?? "").replace(/\\\r?\n\s*/g, "").replace(/\\(["\\])/g, "$1"))
    .filter((text) => /^[A-Za-z][\w-]* .*[.!?]$/.test(text) && !SQL.test(text));
}

describe("errorText", () => {
  it("translates only when the language is Italian", () => {
    expect(errorText("The file no longer exists.", "en")).toBe("The file no longer exists.");
    expect(errorText("The file no longer exists.", "it")).toBe("Il file non esiste più.");
  });

  it("keeps the value of a placeholder, even with special characters", () => {
    expect(errorText("Invalid domain: a$&b.example", "it")).toBe(
      "Dominio non valido: a$&b.example",
    );
  });

  it("leaves unknown messages as they are", () => {
    expect(errorText("Something new.", "it")).toBe("Something new.");
  });

  it("every sentence written by the backend has a translation, and none is left over", () => {
    const code = Object.entries(sources).filter(([path]) => !DETAILS_ONLY.test(path));
    expect(code.length).toBeGreaterThan(20);
    const known = new Set(Object.keys(italian).map(anyName));
    const written = code.flatMap(([, source]) => sentences(source)).map(anyName);
    expect([...new Set(written)].filter((text) => !known.has(text))).toEqual([]);

    const all = code
      .map(([, source]) => anyName(source.replace(/\\\r?\n\s*/g, "").replace(/\\(["\\])/g, "$1")))
      .join("\n");
    expect([...known].filter((text) => !all.includes(text))).toEqual([]);
  });
});
