const CAPITALIZED_NAME_PART = `[A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ]+(?:['’-][A-ZÀ-ÖØ-Þ]?[a-zà-öø-ÿ]+)*`;

const EXPLICIT_NAME_INTRODUCTION =
  /(?<!\p{L})(?:je m'appelle|mon nom est|my name is)\s+[\p{L}][\p{L}'’-]*(?:\s+[\p{L}][\p{L}'’-]*){0,2}(?!\p{L})/iu;
const FRENCH_NAME_INTRODUCTION = new RegExp(
  String.raw`(?<!\p{L})[Jj]e suis\s+${CAPITALIZED_NAME_PART}\s+${CAPITALIZED_NAME_PART}(?!\p{L})`,
  "u",
);

export function containsLikelyIdentityOrAddress(text: string): boolean {
  return (
    EXPLICIT_NAME_INTRODUCTION.test(text) ||
    FRENCH_NAME_INTRODUCTION.test(text) ||
    /(?<!\d)\d{1,5}\s+(?:rue|avenue|av\.?|boulevard|bd\.?|route|impasse|allée|chemin)\b/iu.test(
      text,
    ) ||
    /(?<!\p{L})(?:j'habite|habite|livre|livraison)\s+(?:au|à|chez)\s+\d{1,5}(?!\d)/iu.test(text)
  );
}
