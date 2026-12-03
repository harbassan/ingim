// INFO: script for analysing homographs in the lexicon

import { writeFile, mkdir } from "node:fs/promises";
import { loadEntries, type LexEntry } from "./shared.ts";

const entries = await loadEntries();

const homographs = entries.filter(entry => entry.disambiguator !== "");

const out = [];
let unique = 0;

let window: LexEntry[] = [];
let active = null;
for (let i = 0; i < homographs.length; i++) {
  const entry = homographs[i];
  if (
    active === entry.word // homograph
    && !window.some(e => e.ingim === entry.ingim) // heterophonic
    && entry.pos.toString() === window[0].pos.toString() // free variant
  )
    window.push(entry);
  else {
    if (window.length > 1) {
      out.push(...window);
      unique++;
    }
    window = [entry];
    active = entry.word;
  }
}

const outstring = `total: ${out.length}, distinct spellings: ${unique}\n`
  + out.map(entry => Object.values(entry).join(":")).join("\n");

await mkdir("src/scripts/out", { recursive: true });
await writeFile("src/scripts/out/homographs.txt", outstring);
