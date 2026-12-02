import { readFile, writeFile } from "node:fs/promises";
import ingimData from "./ingim.json" with { type: "json" };

const ingim = ingimData as unknown as Record<string, string>;

interface Entry {
  word: string;
  pos: string[];
  ingim: string;
  frequency: number;
}

type Homographs = Record<string, { pos: string[]; ingim: string }[]>;

const html = await readFile("src/lex-rpx.html", "utf8");
const entries = html.split("\n")
  .map(line => line.replace(/^<p>/, "").trim())
  .filter(line => line.includes(":"))
  .map(parseEntry);

// one to many word mapping
const byWord = new Map<string, Entry[]>();
for (const entry of entries) {
  const variants = byWord.get(entry.word);
  if (variants) variants.push(entry);
  else byWord.set(entry.word, [entry]);
}

const dict: Record<string, string> = {};
const homographs: Homographs = {};

for (const [word, variants] of byWord) {
  dict[word] = variants[0].ingim;
  const homograph = resolveHomograph(variants);
  if (homograph) homographs[word] = homograph;
}

await writeFile("src/dict/ingim-dict.json", JSON.stringify(dict));
await writeFile("src/dict/ingim-homographs.json", JSON.stringify(homographs));
await writeFile("src/dict/ingim-inverse.json", JSON.stringify(buildInverse(entries)));

// maps each ingim spelling to the most frequent word that produces it
function buildInverse(entries: Entry[]) {
  const best = new Map<string, { word: string; frequency: number }>();
  for (const { word, ingim, frequency } of entries) {
    const current = best.get(ingim);
    if (!current || frequency > current.frequency) best.set(ingim, { word, frequency });
  }
  return Object.fromEntries([...best].map(([ingim, { word }]) => [ingim, word]));
}

function resolveHomograph(variants: Entry[]) {
  // merge variants that convert to the same ingim spelling
  const merged = new Map<string, Set<string>>();
  for (const v of variants) {
    const pos = merged.get(v.ingim) ?? new Set();
    v.pos.forEach(tag => pos.add(tag));
    merged.set(v.ingim, pos);
  }
  if (merged.size < 2) return null;

  // a tag only identifies a variant if no other variant shares it
  const tagCounts = new Map<string, number>();
  for (const pos of merged.values()) {
    for (const tag of pos) tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
  }
  const resolved = [...merged]
    .map(([ingim, pos]) => ({ ingim, pos: [...pos].filter(tag => tagCounts.get(tag) === 1) }))
    .filter(v => v.pos.length > 0);

  const fallback = variants[0].ingim;
  return resolved.some(v => v.ingim !== fallback) ? resolved : null;
}

function parseEntry(entry: string): Entry {
  const parts = entry.split(":");
  return {
    word: sanitiseIpa(parts[0]),
    pos: parts[2].split("/"),
    ingim: ipaToIngim(sanitiseIpa(decodeIpa(parts[3]))),
    frequency: Number(parts[5]) || 0,
  };
}

// strip the <FONT> wrapper and decode numeric entities
function decodeIpa(field: string) {
  return field
    .replace(/<[^>]*>/g, "")
    .replace(/&#(\d+);?/g, (_, n) => String.fromCodePoint(Number(n))); // some lack the trailing ;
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

function sanitiseIpa(word: string) {
  return word?.replace(/\P{L}|[ˈ'ːˌ.]|‍/gu, "");
}
