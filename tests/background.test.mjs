import assert from "node:assert/strict";
import { test } from "node:test";
import vm from "node:vm";
import { flush, script } from "./helpers/content-page.mjs";

function background(options = {}) {
    const calls = { created: [], messages: [], writes: [], errors: [], debug: [], removeAll: 0 };
    let onClicked;
    const browser = {
        menus: {
            async removeAll() { calls.removeAll++; if (options.menuError) throw options.menuError; },
            create: config => calls.created.push(config),
            onClicked: { addListener: listener => { onClicked = listener; } }
        },
        tabs: {
            async sendMessage(...args) {
                calls.messages.push(args);
                if (options.messageError) throw options.messageError;
                return options.selectedPost;
            }
        }
    };
    const context = vm.createContext({
        URL, browser,
        navigator: { clipboard: { async writeText(value) {
            calls.writes.push(value);
            if (options.copyError) throw options.copyError;
        } } },
        console: { error: (...args) => calls.errors.push(args), debug: (...args) => calls.debug.push(args) }
    });
    vm.runInContext(script("url-converter.js"), context);
    vm.runInContext(script("background.js"), context);
    return { calls, click: (info, tab) => onClicked(info, tab) };
}

test("the existing Copy Embed Link context menu remains available only on X/Twitter", async () => {
    const page = background();
    await flush();
    assert.equal(page.calls.removeAll, 1);
    assert.equal(page.calls.created.length, 1);
    const menu = page.calls.created[0];
    assert.equal(menu.id, "copy-embed-link");
    assert.equal(menu.title, "Copy Embed Link");
    assert.deepEqual(Array.from(menu.contexts), ["all"]);
    assert.ok(menu.documentUrlPatterns.every(pattern => /(?:x|twitter)\.com/.test(pattern)));
    assert.ok(!menu.documentUrlPatterns.includes("<all_urls>"));
});

test("context-menu selected post takes priority over a different clicked link or page", async () => {
    const page = background({ selectedPost: "https://x.com/selected/status/111/history?s=20" });
    await page.click({ menuItemId: "copy-embed-link", frameId: 4, linkUrl: "https://x.com/link/status/222", pageUrl: "https://x.com/page/status/333" }, { id: 7 });
    assert.deepEqual(page.calls.writes, ["https://fixupx.com/selected/status/111"]);
    assert.equal(page.calls.messages[0][0], 7);
    assert.equal(page.calls.messages[0][1].action, "getPostUrl");
    assert.equal(page.calls.messages[0][2].frameId, 4);
});

test("invalid selected candidates fall back to the clicked link then the page", async () => {
    const page = background({ selectedPost: "https://example.org/selected/status/111" });
    await page.click({ menuItemId: "copy-embed-link", linkUrl: "https://twitter.com/link/status/222/photo/1?s=20", pageUrl: "https://x.com/page/status/333" }, { id: 7 });
    assert.deepEqual(page.calls.writes, ["https://fixupx.com/link/status/222"]);
    assert.equal(page.calls.messages[0][2].frameId, 0);
    const fallback = background();
    await fallback.click({ menuItemId: "copy-embed-link", linkUrl: "https://x.com/search?q=example", pageUrl: "https://x.com/page/status/333?s=20" }, { id: 7 });
    assert.deepEqual(fallback.calls.writes, ["https://fixupx.com/page/status/333"]);
});

test("an unavailable content script does not break direct-link context copying", async () => {
    const page = background({ messageError: new Error("No receiving end") });
    await page.click({ menuItemId: "copy-embed-link", linkUrl: "https://x.com/link/status/222/video/1" }, { id: 7 });
    assert.deepEqual(page.calls.writes, ["https://fixupx.com/link/status/222"]);
});

test("unknown menu actions and invalid candidates never change the clipboard", async () => {
    const page = background();
    await page.click({ menuItemId: "unrelated", pageUrl: "https://x.com/page/status/333" }, { id: 7 });
    assert.deepEqual(page.calls.messages, []);
    await page.click({ menuItemId: "copy-embed-link", linkUrl: "https://x.com.example.org/user/status/123", pageUrl: "https://x.com/home" }, { id: 7 });
    assert.deepEqual(page.calls.writes, []);
});

test("a missing tab still permits valid page URL fallback and write failures are handled", async () => {
    const page = background({ copyError: new Error("Clipboard denied") });
    await page.click({ menuItemId: "copy-embed-link", pageUrl: "https://x.com/page/status/333?s=20" });
    assert.equal(page.calls.messages.length, 0);
    assert.deepEqual(page.calls.writes, ["https://fixupx.com/page/status/333"]);
    assert.equal(page.calls.errors.length, 1);
});

test("context-menu initialization failure is handled", async () => {
    const page = background({ menuError: new Error("Menus unavailable") });
    await flush();
    assert.equal(page.calls.created.length, 0);
    assert.equal(page.calls.errors.length, 1);
});
