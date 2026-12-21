import { describe, expect, it, vi } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";

import { render } from "../../../test/render";
import "../../index.css";

import ChatMarkdown from "../ChatMarkdown";

const URL_TEXT = "https://a.dev/install.sh";
const MARKDOWN = [
  `Run \`curl ${URL_TEXT} | sh\` first.`,
  "",
  "```sh",
  `curl ${URL_TEXT}`,
  "```",
  "",
  "Template: `https://${HOST}/webhook` and `javascript:alert(1)`.",
].join("\n");

/**
 * Stands in for the tab the app opens a link in, so that no request leaves the test. The app
 * builds the link in that tab and clicks it; `links` are the addresses it clicked. Keep the
 * return value in a `using` for as long as the case needs it.
 */
function openedLinks(): { links: () => string[]; [Symbol.dispose](): void } {
  const clicked: string[] = [];
  const tab = {
    opener: null,
    document: {
      createElement: () => ({
        href: "",
        rel: "",
        click(this: { href: string }) {
          clicked.push(this.href);
        },
      }),
      body: { append: () => undefined },
    },
  };
  const open = vi.spyOn(window, "open").mockReturnValue(tab as unknown as WindowProxy);
  return { links: () => clicked, [Symbol.dispose]: () => open.mockRestore() };
}

/** A point, relative to `target`, on the first character of `text` as the code shows it. */
function pointOn(target: Element, text: string) {
  const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const start = (node as Text).data.indexOf(text);
    if (start === -1) continue;
    const range = document.createRange();
    range.setStart(node, start);
    range.setEnd(node, start + 1);
    const box = range.getBoundingClientRect();
    const targetBox = target.getBoundingClientRect();
    return { x: box.x - targetBox.x + box.width / 2, y: box.y - targetBox.y + box.height / 2 };
  }
  throw new Error(`"${text}" is not in ${target.outerHTML.slice(0, 60)}`);
}

/** Control plus a click: the modifier on the platforms that have no Command key. */
const modifiedClick = (target: Element, position: { x: number; y: number }) =>
  userEvent.click(target, { modifiers: ["Control"], position });

const inlineCode = (container: HTMLElement) => [
  ...container.querySelectorAll("code[data-inline-code]"),
];

describe("URLs in code", () => {
  it("opens a URL in inline code with the modifier held, and not without it", async () => {
    using opened = openedLinks();
    const links = opened.links;
    await using screen = await render(<ChatMarkdown cwd={undefined} text={MARKDOWN} />, {
      router: false,
    });
    const code = inlineCode(screen.container)[0]!;

    await userEvent.click(code, { position: pointOn(code, "https") });
    expect(links()).toEqual([]);

    await modifiedClick(code, pointOn(code, "https"));
    expect(links()).toEqual([URL_TEXT]);
  });

  it("opens a URL in a highlighted code block, which highlighting splits across nodes", async () => {
    using opened = openedLinks();
    const links = opened.links;
    await using screen = await render(<ChatMarkdown cwd={undefined} text={MARKDOWN} />, {
      router: false,
    });
    const block = () => screen.container.querySelector(".chat-markdown-shiki code");
    // Syntax highlighting loads its grammar before it renders.
    await vi.waitFor(() => expect(block()?.textContent).toBe(`curl ${URL_TEXT}\n`));
    const scheme = block()!.querySelector(".line span:nth-child(2)")!;
    expect(scheme.textContent).toBe("https");

    await modifiedClick(scheme, pointOn(scheme, "h"));
    expect(links()).toEqual([URL_TEXT]);
  });

  it("does not open a URL-shaped placeholder or another scheme", async () => {
    using opened = openedLinks();
    const links = opened.links;
    await using screen = await render(<ChatMarkdown cwd={undefined} text={MARKDOWN} />, {
      router: false,
    });
    const [template, script] = inlineCode(screen.container).slice(1);

    await modifiedClick(template!, pointOn(template!, "h"));
    await modifiedClick(script!, pointOn(script!, "j"));
    expect(links()).toEqual([]);
  });
});
