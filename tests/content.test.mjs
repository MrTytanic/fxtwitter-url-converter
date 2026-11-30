import assert from "node:assert/strict";
import { test } from "node:test";
import { createContentPage, flush } from "./helpers/content-page.mjs";

test("native Share > Copy link copies the selected post and confirms only after success", async () => {
    const page = createContentPage();
    const post = page.post("alpha", "111", { history: true });
    const { copy, menu } = page.open(post);
    const event = page.event("click", copy);
    assert.equal(event.prevented, true);
    assert.equal(event.stopped, true);
    assert.deepEqual(page.writes, [post.url]);
    assert.equal(page.toast(), null);
    await flush();
    assert.equal(page.toast().textContent, "Embed link copied");
    assert.equal(menu.events[0].key, "Escape");
});

test("neighboring and quoted posts do not replace the selected post identity", async () => {
    const page = createContentPage();
    const post = page.post("alpha", "111");
    page.post("neighbor", "222");
    const quote = page.create("div", { "data-testid": "quoteTweet", role: "link" });
    const link = page.create("a", { href: "/quoted/status/333" });
    link.append(page.create("time"));
    quote.append(link);
    post.article.children.unshift(quote);
    quote.parentElement = post.article;
    const { copy } = page.open(post);
    page.event("click", copy);
    await flush();
    assert.deepEqual(page.writes, [post.url]);
});

test("legacy English Share and Copy link controls still work", async () => {
    const page = createContentPage();
    const post = page.post("legacy", "222", { legacy: true });
    const { copy } = page.open(post, { icon: false, label: "Copy link to post", legacy: true });
    page.event("click", copy);
    await flush();
    assert.deepEqual(page.writes, [post.url]);
});

test("a share control inside an explicit quote copies that quoted post", async () => {
    const page = createContentPage();
    const post = page.post("alpha", "111");
    const quote = page.create("div", { "data-testid": "quoteTweet", role: "link" });
    const link = page.create("a", { href: "/quoted/status/333" });
    const trigger = page.create("button", { id: "quoted-share", "data-engagement-action": "share" });
    link.append(page.create("time"));
    quote.append(link, trigger);
    post.article.append(quote);
    const { copy } = page.open({ trigger });
    page.event("click", copy);
    await flush();
    assert.deepEqual(page.writes, ["https://fixupx.com/quoted/status/333"]);
});

test("other share actions and Copy link to List retain X's behavior", () => {
    const page = createContentPage();
    const post = page.post("alpha", "111");
    const first = page.open(post);
    assert.equal(page.event("click", first.other).stopped, false);
    const second = page.open(post, { icon: false, label: "Copy link to List" });
    assert.equal(page.event("click", second.copy).stopped, false);
    assert.deepEqual(page.writes, []);
});

test("navigation, removed posts and recycled timeline elements invalidate Share context", () => {
    for (const change of [
        page => { page.location.href = "https://x.com/explore"; },
        (_page, post) => post.article.remove(),
        (_page, post) => post.permalink.setAttribute("href", "/different/status/999")
    ]) {
        const page = createContentPage();
        const post = page.post("alpha", "111");
        const { copy } = page.open(post);
        change(page, post);
        assert.equal(page.event("click", copy).stopped, false);
        assert.deepEqual(page.writes, []);
    }
});

test("mismatched menus, ambiguous timestamps and untrusted clicks do not copy", () => {
    const page = createContentPage();
    const post = page.post("alpha", "111");
    const first = page.open(post);
    first.menu.setAttribute("aria-labelledby", "another-trigger");
    assert.equal(page.event("click", first.copy).stopped, false);
    const conflicting = page.create("a", { href: "/other/status/444" });
    conflicting.append(page.create("time"));
    post.article.append(conflicting);
    const second = page.open(post);
    assert.equal(page.event("click", second.copy).stopped, false);
    const fresh = page.post("fresh", "555");
    const third = page.open(fresh);
    assert.equal(page.event("click", third.copy, { isTrusted: false }).stopped, false);
    assert.deepEqual(page.writes, []);
});

test("keyboard copying reports rejected writes and supports retry without premature success", async () => {
    const page = createContentPage();
    const post = page.post("alpha", "111");
    const { copy, menu } = page.open(post);
    page.clipboard.result = Promise.reject(new Error("Clipboard denied"));
    assert.equal(page.event("keydown", copy, { key: "Enter" }).stopped, true);
    await flush();
    assert.equal(page.toast().getAttribute("role"), "alert");
    assert.match(page.toast().textContent, /Could not copy/);
    assert.equal(menu.events.length, 0);
    page.clipboard.result = Promise.resolve();
    page.event("click", copy);
    await flush();
    assert.equal(page.toast().textContent, "Embed link copied");
    assert.equal(page.writes.length, 2);
});

test("duplicate menu activation while a clipboard write is pending causes one write", async () => {
    const page = createContentPage();
    const post = page.post("alpha", "111");
    const { copy } = page.open(post);
    let complete;
    page.clipboard.result = new Promise(resolve => { complete = resolve; });
    assert.equal(page.event("click", copy).stopped, true);
    assert.equal(page.event("click", copy).stopped, true);
    assert.equal(page.writes.length, 1);
    complete();
    await flush();
});

test("right-click post lookup and getPostUrl messaging are preserved and reset outside a post", async () => {
    const page = createContentPage();
    const post = page.post("alpha", "111");
    page.event("contextmenu", post.trigger);
    assert.equal(await page.message({ action: "getPostUrl" }), "https://x.com/alpha/status/111");
    page.event("contextmenu", page.body);
    assert.equal(await page.message({ action: "getPostUrl" }), null);
    assert.equal(page.message({ action: "unrelated" }), undefined);
    assert.deepEqual(page.writes, []);
});

test("a lone link to another post cannot identify an article without its own timestamp", async () => {
    const page = createContentPage();
    const post = page.post("alpha", "111");
    post.permalink.remove();
    const externalPost = page.create("a", { href: "/other/status/999" }, "A post mentioned in the body");
    post.article.append(externalPost);
    const { copy } = page.open(post);
    assert.equal(page.event("click", copy).stopped, false);
    page.event("contextmenu", post.trigger);
    assert.equal(await page.message({ action: "getPostUrl" }), null);
    assert.deepEqual(page.writes, []);
});
