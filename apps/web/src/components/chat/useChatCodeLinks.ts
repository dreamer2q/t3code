import type { MouseEvent, PointerEvent as ReactPointerEvent } from "react";

import { useClientSettings } from "~/hooks/useSettings";
import { useEffect, useEffectEvent, useRef } from "react";

import { chatUrlAt, codeElementAt, hoversCodeUrl, opensCodeUrl } from "./chatCodeLinks";

const HIGHLIGHT_NAME = "t3-chat-code-url";
const HIGHLIGHTS_ATTRIBUTE = "data-chat-code-link-highlights";

function sameRange(left: AbstractRange | null, right: Range | null): boolean {
  if (left === right) return true;
  if (!left || !right) return false;
  return (
    left.startContainer === right.startContainer &&
    left.startOffset === right.startOffset &&
    left.endContainer === right.endContainer &&
    left.endOffset === right.endOffset
  );
}

/** Paints a URL in code as a link while the pointer is on it, without changing the text or its copy. */
function paintHighlight(root: HTMLElement, range: Range | null) {
  // The pointer moves many times over one URL; repaint only when the highlighted text changes.
  const highlight = CSS.highlights.get(HIGHLIGHT_NAME);
  if (!highlight) return;
  if (sameRange([...highlight][0] ?? null, range)) return;
  highlight.clear();
  if (range) highlight.add(range);
  // The ::highlight rule sits under this marker, so an idle message computes no highlight style.
  if (range) root.setAttribute(HIGHLIGHTS_ATTRIBUTE, "");
  else root.removeAttribute(HIGHLIGHTS_ATTRIBUTE);
}

const registerHighlight = () => {
  if (!CSS.highlights) return;
  CSS.highlights.set(HIGHLIGHT_NAME, new Highlight());
  return () => {
    CSS.highlights.delete(HIGHLIGHT_NAME);
  };
};

/**
 * Opens http(s) URLs inside inline code and code blocks. Plain text already links its URLs; code
 * keeps a URL as text so that it can be copied, so a click opens it only as the setting says.
 */
export function useChatCodeLinks(openUrl: (url: string) => void) {
  const mode = useClientSettings((settings) => settings.chatCodeLinkClicks);
  /** Where the button went down, so a release elsewhere is known to end a drag. */
  const pressAt = useRef<{ x: number; y: number } | null>(null);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- registers the CSS Custom Highlight in the browser's HighlightRegistry until unmount
  useEffect(registerHighlight, []);

  const urlAt = useEffectEvent(
    (root: HTMLElement, clientX: number, clientY: number, target: EventTarget | null) => {
      if (!codeElementAt(target)) return null;
      const caret = root.ownerDocument.caretPositionFromPoint?.(clientX, clientY);
      return caret ? chatUrlAt(caret.offsetNode, caret.offset) : null;
    },
  );

  return {
    onPointerMove(event: ReactPointerEvent<HTMLElement>) {
      const found = hoversCodeUrl(mode, event)
        ? urlAt(event.currentTarget, event.clientX, event.clientY, event.target)
        : null;
      paintHighlight(event.currentTarget, found?.range ?? null);
    },
    onPointerLeave(event: ReactPointerEvent<HTMLElement>) {
      paintHighlight(event.currentTarget, null);
    },
    onMouseDown(event: MouseEvent<HTMLElement>) {
      pressAt.current = { x: event.clientX, y: event.clientY };
    },
    // Not `click`: a modified press starts a word selection in code, and the browser then raises no
    // click event. The press and the release must share a point, so a drag is not a click.
    onMouseUp(event: MouseEvent<HTMLElement>) {
      const root = event.currentTarget;
      const press = pressAt.current;
      pressAt.current = null;
      paintHighlight(root, null);
      if (!press || press.x !== event.clientX || press.y !== event.clientY) return;
      const found = urlAt(root, event.clientX, event.clientY, event.target);
      if (!found || !opensCodeUrl(mode, event)) return;
      event.preventDefault();
      event.stopPropagation();
      // The modified press selected the word under the pointer; opening the link leaves no selection.
      root.ownerDocument.getSelection()?.removeAllRanges();
      openUrl(found.url);
    },
  };
}
