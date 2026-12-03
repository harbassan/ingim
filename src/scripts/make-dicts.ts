// INFO: script for generating dictionary files for use in translator

import { writeFile } from "node:fs/promises";
import { applyExclusions, loadEntries, loadExclusions, type LexEntry } from "./shared.ts";

type Homographs = Record<string, { pos: string[]; ingim: string }[]>;

const exclusions = await loadExclusions();
const entries = applyExclusions(exclusions, await loadEntries());

// one to many word mapping
const byWord = new Map<string, LexEntry[]>();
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
function buildInverse(entries: LexEntry[]) {
  const best = new Map<string, { word: string; frequency: number }>();
  for (const { word, ingim, frequency } of entries) {
    const current = best.get(ingim);
    if (!current || frequency > current.frequency) best.set(ingim, { word, frequency });
  }
  return Object.fromEntries([...best].map(([ingim, { word }]) => [ingim, word]));
}

function resolveHomograph(variants: LexEntry[]) {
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
