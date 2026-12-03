import { readFile } from "node:fs/promises";
import ingimData from "./in/ingim.json" with { type: "json" };

export interface LexEntry {
  word: string;
  disambiguator: string;
  pos: string[];
  ingim: string;
  frequency: number;
}

const ingim = ingimData as unknown as Record<string, string>;

export async function loadEntries() {
  const html = await readFile("src/scripts/in/lex-rpx.html", "utf8");
  return html.split("\n")
    .map(line => line.replace(/^<p>/, "").trim())
    .filter(line => line.includes(":"))
    .map(parseEntry);
}

export async function loadExclusions() {
  const raw = await readFile("src/scripts/in/exclusions.txt", "utf8");
  return new Set(raw.split("\n")
    .filter(line => line.trim() !== "" && !line.trim().startsWith("#"))
    .map(line => line.replace(/^<p>/, "").trim())
    .filter(line => line.includes(":"))
    .map(entry => entry.split(":").slice(0, 2).join("")));
}

export function applyExclusions(exclusions: Set<string>, entries: LexEntry[]) {
  return entries.filter(e => !exclusions.has(e.word + e.disambiguator));
}

function sanitise(word: string) {
  return word?.replace(/\P{L}|[ˈ'ːˌ.]|‍/gu, "");
}

// strip the <FONT> wrapper and decode numeric entities
function decodeIpa(field: string) {
  return field
    .replace(/<[^>]*>/g, "")
    .replace(/&#(\d+);?/g, (_, n) => String.fromCodePoint(Number(n)));
}

function ipaToIngim(text: string) {
  const chars = [...text];
  const result: string[] = [];
  let i = 0;
  while (i < chars.length) {
    const two = chars[i] + (chars[i + 1] ?? '');
    if (ingim[two] !== undefined) {
      result.push(ingim[two]);
      i += 2;
    } else {
      result.push(ingim[chars[i]] ?? chars[i]);
      i++;
    }
  }
  return result.join("");
}

function parseEntry(entry: string): LexEntry {
  const parts = entry.split(":");
  return {
    word: sanitise(parts[0]),
    disambiguator: parts[1],
    pos: parts[2].split("/"),
    ingim: ipaToIngim(sanitise(decodeIpa(parts[3]))),
    frequency: Number(parts[5]) || 0,
  };
}

