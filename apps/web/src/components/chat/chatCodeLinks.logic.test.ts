import { describe, expect, it } from "vite-plus/test";

import { hoversCodeUrl, opensCodeUrl } from "./chatCodeLinks";
import { inlineCodeUrl, matchChatUrl } from "./chatUrlText";

const SCHEME = /https?:\/\//i;
const urlIn = (text: string) => {
  const start = text.search(SCHEME);
  return start === -1 ? null : (matchChatUrl(text, start)?.url ?? null);
};

describe("matchChatUrl", () => {
  it.each([
    "https://example.com/docs?a=1#top",
    "http://localhost:3000/",
    "https://a.dev/x_(y)",
    "https://a.dev/(x)",
  ])("keeps a whole URL: %s", (text) => {
    expect(urlIn(text)).toBe(text);
  });

  it.each([
    ["https://a.dev/x.", "https://a.dev/x"],
    ["https://a.dev/x, then", "https://a.dev/x"],
    ["(https://a.dev/x)", "https://a.dev/x"],
    ["https://a.dev/x).", "https://a.dev/x"],
    ["https://a.dev/x!).", "https://a.dev/x"],
  ])("ends an ASCII URL before trailing punctuation: %s", (text, url) => {
    expect(urlIn(text)).toBe(url);
  });

  it.each([
    ["访问 https://a.dev/x，然后继续", "https://a.dev/x"],
    ["https://a.dev/x。", "https://a.dev/x"],
    ["https://a.dev/x）】", "https://a.dev/x"],
    ["https://a.dev/x！", "https://a.dev/x"],
  ])("ends an ASCII URL before CJK punctuation: %s", (text, url) => {
    expect(urlIn(text)).toBe(url);
  });

  it.each([
    "javascript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "file:///etc/passwd",
    "vbscript:msgbox(1)",
    "ftp://a.dev/x",
  ])("does not match another scheme: %s", (text) => {
    expect(text.search(SCHEME) === -1 || urlIn(text) === null).toBe(true);
  });

  it.each([
    "https://${HOST}/x",
    "https://{{base}}/x",
    "https://<host>/x",
    "https://*.example.com",
    "https://example.com/...",
    "https://",
  ])("does not match a placeholder: %s", (text) => {
    expect(urlIn(text)).toBeNull();
  });
});

describe("inlineCodeUrl", () => {
  it("links a span that is only a URL", () => {
    expect(inlineCodeUrl(" https://a.dev/x ")).toBe("https://a.dev/x");
  });

  it.each(["curl https://a.dev/x", "https://a.dev/x https://b.dev", "not a url"])(
    "leaves a span that holds more than a URL as code: %s",
    (text) => {
      expect(inlineCodeUrl(text)).toBeNull();
    },
  );
});

describe("code link clicks", () => {
  it("opens with the modifier held by default, and not without it", () => {
    expect(opensCodeUrl("modifier", { metaKey: true, ctrlKey: false })).toBe(true);
    expect(opensCodeUrl("modifier", { metaKey: false, ctrlKey: true })).toBe(true);
    expect(opensCodeUrl("modifier", { metaKey: false, ctrlKey: false })).toBe(false);
  });

  it("opens on any click, or never, as the setting says", () => {
    expect(opensCodeUrl("always", { metaKey: false, ctrlKey: false })).toBe(true);
    expect(opensCodeUrl("off", { metaKey: true, ctrlKey: false })).toBe(false);
    expect(hoversCodeUrl("off", { metaKey: true, ctrlKey: false })).toBe(false);
  });
});
