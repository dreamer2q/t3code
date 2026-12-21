import type { ChatCodeLinkClicks } from "@t3tools/contracts";

import { matchChatUrl } from "./chatUrlText";

/** The inline code or code block under the pointer, when there is one and it is not already a link. */
export function codeElementAt(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) return null;
  if (target.closest("a")) return null;
  return target.closest("code, .chat-markdown-shiki");
}

export interface ChatCodeUrl {
  readonly url: string;
  readonly range: Range;
}

const SCHEME_START = /https?:/gi;

/**
 * The http(s) URL under a point inside code, or null.
 *
 * Syntax highlighting splits code into many text nodes, and often cuts a URL itself, as `sh`
 * does into `https`, `:` and `//host/path`. So the URL is found in the text of the line that holds
 * the point, and its range spans the nodes the line is made of.
 */
export function chatUrlAt(node: Node, offset: number): ChatCodeUrl | null {
  if (!(node instanceof Text)) return null;
  const line = node.parentElement?.closest(".line") ?? node.parentElement;
  if (!line) return null;
  const nodes = textNodesIn(line);
  const { text, starts } = joinText(nodes);
  const point = (starts[nodes.indexOf(node)] ?? 0) + offset;

  for (let scheme = SCHEME_START.exec(text); scheme; scheme = SCHEME_START.exec(text)) {
    const match = matchChatUrl(text, scheme.index);
    // The URL must cover the point: a point beside it is on other code.
    if (!match || point < match.start || point > match.end) continue;
    const first = nodeAt(nodes, starts, match.start);
    const last = nodeAt(nodes, starts, match.end);
    if (!first || !last) return null;
    const range = document.createRange();
    range.setStart(first.node, first.offset);
    range.setEnd(last.node, last.offset);
    return { url: match.url, range };
  }
  return null;
}

/** The text node that holds the character at `at`, and where it is in that node. */
function nodeAt(
  nodes: readonly Text[],
  starts: readonly number[],
  at: number,
): { node: Text; offset: number } | null {
  // The last node that starts at or before `at`.
  let index = 0;
  while (index + 1 < nodes.length && starts[index + 1]! <= at) index++;
  const node = nodes[index];
  return node ? { node, offset: at - starts[index]! } : null;
}

function textNodesIn(root: Node): Text[] {
  const nodes: Text[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) nodes.push(node as Text);
  return nodes;
}

/** The text of `nodes` joined, and where each one starts in it. */
function joinText(nodes: readonly Text[]): { text: string; starts: number[] } {
  const text: string[] = [];
  const starts: number[] = [];
  let length = 0;
  for (const node of nodes) {
    starts.push(length);
    text.push(node.data);
    length += node.data.length;
  }
  return { text: text.join(""), starts };
}

/** Whether this click opens the URL under the pointer. */
export function opensCodeUrl(
  mode: ChatCodeLinkClicks,
  event: { readonly metaKey: boolean; readonly ctrlKey: boolean },
): boolean {
  if (mode === "off") return false;
  return mode === "always" || event.metaKey || event.ctrlKey;
}

/** Whether the pointer is on a URL the user could click, so it is highlighted. */
export function hoversCodeUrl(
  mode: ChatCodeLinkClicks,
  event: { readonly metaKey: boolean; readonly ctrlKey: boolean },
): boolean {
  return mode === "always" || (mode === "modifier" && (event.metaKey || event.ctrlKey));
}
