// Adapted from ggoswami777/BriefReady; user-authorized reuse.

type Offset = {
  start: number;
  end: number;
};

type NormalizedText = {
  text: string;
  offsets: Offset[];
};

const ZERO_WIDTH = /[\u200B-\u200D\uFEFF]/u;
const WHITESPACE = /\s/u;

function normalizeCharacter(character: string): string {
  const replacements: Record<string, string> = {
    "\u2018": "'",
    "\u2019": "'",
    "\u201B": "'",
    "\u201C": '"',
    "\u201D": '"',
    "\u201E": '"',
    "\u2013": "-",
    "\u2014": "-",
    "\u2212": "-",
  };

  return (replacements[character] ?? character).normalize("NFC").toLowerCase();
}

export function normalizeWithOffsets(input: string): NormalizedText {
  let text = "";
  const offsets: Offset[] = [];

  for (let index = 0; index < input.length;) {
    const codePoint = input.codePointAt(index);

    if (codePoint === undefined) {
      break;
    }

    const character = String.fromCodePoint(codePoint);
    const start = index;
    index += character.length;

    if (ZERO_WIDTH.test(character)) {
      continue;
    }

    if (WHITESPACE.test(character)) {
      let end = index;

      while (index < input.length) {
        const nextCodePoint = input.codePointAt(index);

        if (nextCodePoint === undefined) {
          break;
        }

        const nextCharacter = String.fromCodePoint(nextCodePoint);

        if (ZERO_WIDTH.test(nextCharacter)) {
          index += nextCharacter.length;
          end = index;
          continue;
        }

        if (!WHITESPACE.test(nextCharacter)) {
          break;
        }

        index += nextCharacter.length;
        end = index;
      }

      text += " ";
      offsets.push({ start, end });
      continue;
    }

    const normalizedCharacter = normalizeCharacter(character);

    for (const normalizedPart of normalizedCharacter) {
      text += normalizedPart;
      offsets.push({ start, end: index });
    }
  }

  return { text, offsets };
}
