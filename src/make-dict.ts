import { readFile, writeFile } from "node:fs/promises";
import ingimData from "./ingim.json" with { type: "json" };

const ingim = ingimData as unknown as Record<string, string>;

const html = await readFile("src/lex_rpx_1770_5ipa.html", "utf8");
const entries = html.split("\n")
  .map(line => line.replace(/^<p>/, "").trim())
  .filter(line => line.includes(":"))
  .map(parseEntry);
await writeFile("src/ingim-dict.json", JSON.stringify(Object.fromEntries(entries.reverse())))

function parseEntry(entry: string) {
  const parts = entry.split(":");
  const conversion = ipaToIngim(sanitiseIpa(decodeIpa(parts[3])));
  return [sanitiseIpa(parts[0]), conversion]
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
  return word?.replace(/\P{L}|[ˈ'ːˌ.]|\u200D/gu, "");
}
