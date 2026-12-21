import { scriptPunctuationAfterAscii } from "@t3tools/shared/markdownLinks";

// Only these open a link. `javascript:`, `data:` and `file:` never match.
const SCHEME = /^(?:https?:)\/\//i;

// GFM drops these from the end of a bare URL. A `)` stays when it closes a `(` inside the URL.
const TRAILING_PUNCTUATION = /[.,:;!?)\]}>,，。；：！？）〕］｝》」』】〉»]/;

// A URL-shaped placeholder in a command, a template or an example, which opens nothing real.
const PLACEHOLDER =
  /\$(?:\{|[a-z_])+|\{\{|\*|<[^>]*>|(?:^|\/|\.)\.\.\.$|…$|\/\/example\.(?:com|org|net)\/(?:\.{3}|…)?$|\/…$/i;

/** A bare http(s) URL in plain text. */
export interface ChatUrlMatch {
  readonly url: string;
  readonly start: number;
  readonly end: number;
}

function count(text: string, character: string): number {
  return text.split(character).length - 1;
}

function endOfWord(text: string, start: number): number {
  const at = text.slice(start).search(/\s/);
  return at === -1 ? text.length : start + at;
}

/**
 * The http(s) URL that starts at `start` in `text`, or null when the text there is not one.
 * It ends at whitespace, at trailing punctuation, or where ASCII text runs into a CJK mark, as a
 * URL GFM links does. A `)` that closes a parenthesis outside the URL is not part of it.
 * Placeholders such as `https://${HOST}/x` are not URLs.
 */
export function matchChatUrl(text: string, start: number): ChatUrlMatch | null {
  const word = text.slice(start, endOfWord(text, start));
  // A URL needs a host after its scheme.
  if (!SCHEME.test(word) || word.length <= 8) return null;
  let end = word.length;
  const scriptMark = scriptPunctuationAfterAscii(word);
  if (scriptMark > 0) end = scriptMark;
  while (end > 0 && TRAILING_PUNCTUATION.test(word[end - 1]!)) end--;
  // A `)` that closes a `(` inside the URL belongs to it; the ones after it do not.
  while (
    end < word.length &&
    word[end] === ")" &&
    count(word.slice(0, end), "(") > count(word.slice(0, end), ")")
  ) {
    end++;
  }
  const url = word.slice(0, end);
  if (PLACEHOLDER.test(url)) return null;
  return { url, start, end: start + end };
}

/** The URL that is the whole inline code span, or null when the span holds anything else. */
export function inlineCodeUrl(codeText: string): string | null {
  const text = codeText.trim();
  const match = matchChatUrl(text, 0);
  return match?.end === text.length ? match.url : null;
}
