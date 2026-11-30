import assert from "node:assert/strict";
import { test } from "node:test";
import vm from "node:vm";
import { script } from "./helpers/content-page.mjs";

function convert(value) {
    const context = vm.createContext({ URL, value });
    vm.runInContext(script("url-converter.js"), context);
    return vm.runInContext("toEmbedUrl(value)", context);
}

test("X and Twitter post URLs become HTTPS embed URLs without tracking", async t => {
    for (const host of ["x.com", "www.x.com", "mobile.x.com", "twitter.com", "www.twitter.com", "mobile.twitter.com"]) {
        await t.test(host, () => {
            assert.equal(convert(`https://${host}/example/status/123?a=tracking&s=20#fragment`), "https://fixupx.com/example/status/123");
        });
    }
    assert.equal(convert("http://x.com/example/status/123?s=20"), "https://fixupx.com/example/status/123");
});

test("media, history, trailing slashes and internal post paths resolve to the canonical post", async t => {
    const cases = [
        ["/example/status/123", "/example/status/123"],
        ["/example/status/123/", "/example/status/123"],
        ["/example/status/123/photo/2", "/example/status/123"],
        ["/example/status/123/video/1/", "/example/status/123"],
        ["/example/status/123/history", "/example/status/123"],
        ["/i/web/status/123", "/i/web/status/123"],
        ["/i/status/123", "/i/status/123"]
    ];
    for (const [path, expected] of cases) {
        await t.test(path, () => {
            assert.equal(convert(`https://x.com${path}?s=20#tracking`), `https://fixupx.com${expected}`);
        });
    }
});

test("non-post URLs, hostile lookalikes and invalid input are rejected", async t => {
    const invalid = [
        "https://x.com/search?q=example", "https://x.com/example", "https://x.com/i/flow/login?redirect=home",
        "https://example.com/example/status/123", "https://x.com.example.org/example/status/123",
        "https://notx.com/example/status/123", "https://x.com@evil.example/example/status/123",
        "https://user:password@x.com/example/status/123", "https://x.com:8443/example/status/123",
        "https://x.com/example/status/not-a-number", "https://x.com/example/status/123/unrelated",
        "ftp://x.com/example/status/123", "/example/status/123", "not a URL", "", null, undefined
    ];
    for (const value of invalid) {
        await t.test(String(value), () => assert.equal(convert(value), null));
    }
});
