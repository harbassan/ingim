type Dict = Record<string, string>;
type Homographs = Record<string, { pos: string[]; ingim: string }[]>;

interface SanitisedWord {
  wordIndex: number;
  word: string;
  leading: string | null;
  trailing: string | null;
  uppercase: boolean;
}

function lazy<T>(load: () => Promise<T>) {
  let promise: Promise<T> | null = null;
  return () => promise ??= load().catch(err => {
    promise = null;
    throw err;
  });
}

const getDicts = lazy(async () => {
  const [dict, homographs] = await Promise.all([
    import("./dict/ingim-dict.json"),
    import("./dict/ingim-homographs.json"),
  ]);
  return {
    dict: dict.default as unknown as Dict,
    homographs: homographs.default as unknown as Homographs,
  };
});

const getInverseDict = lazy(async () => {
  const inverse = await import("./dict/ingim-inverse.json");
  return inverse.default as unknown as Dict;
});

const getTagger = lazy(async () => {
  const { default: PosTagger } = await import("wink-pos-tagger");
  return new PosTagger();
});

function sanitise(text: string): SanitisedWord[] {
  const words = text.split(/\s+/).filter(Boolean);

  return words.map((word, index) => ({
    wordIndex: index,
    word: word.replace(/[\p{P}\p{S}]+/gu, '').toLowerCase(),
    leading: word.match(/^[\p{P}\p{S}]+/u)?.[0] ?? null,
    trailing: word.match(/[\p{P}\p{S}]+$/u)?.[0] ?? null,
    uppercase: /^\P{P}*\p{Lu}/u.test(word),
  }));
}

export async function convert(base: string) {
  const sanitised = sanitise(base);
  const { dict, homographs } = await getDicts();

  const converted = sanitised.map(s => dict[s.word] ?? "?");

  // pos based homograph handling
  if (sanitised.some(s => Object.hasOwn(homographs, s.word))) {
    const tagger = await getTagger();
    const tagged = tagger.tagRawTokens(sanitised.map(s => s.word));
    tagged.forEach((t, i) => {
      const word = sanitised[i].word;
      if (!Object.hasOwn(homographs, word)) return;
      const variant = homographs[word].find(v => v.pos.includes(t.pos));
      if (variant) converted[i] = variant.ingim;
    });
  }

  const output = converted.map((word, i) => {
    const { leading, trailing, uppercase } = sanitised[i];
    const cased = uppercase ? word[0].toUpperCase() + word.slice(1) : word;
    return `${leading ?? ""}${cased}${trailing ?? ""}`;
  });

  return output.join(" ");
}

export async function revert(converted: string) {
  const sanitised = sanitise(converted);
  const inverseDict = await getInverseDict();
  const base = sanitised.map(s => inverseDict[s.word] ?? "?");

  // TODO: ingim homograph handling via specially trained model

  const output = base.map((word, i) => {
    const { leading, trailing, uppercase } = sanitised[i];
    const cased = uppercase ? word[0].toUpperCase() + word.slice(1) : word;
    return `${leading ?? ""}${cased}${trailing ?? ""}`;
  });

  return output.join(" ");
}
