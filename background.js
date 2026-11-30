const menuId = "copy-embed-link";

browser.menus.removeAll().then(() => {
    browser.menus.create({
        id: menuId,
        title: "Copy Embed Link",
        contexts: ["all"],
        documentUrlPatterns: ["*://x.com/*", "*://*.x.com/*", "*://twitter.com/*", "*://*.twitter.com/*"]
    });
}).catch(console.error);

browser.menus.onClicked.addListener(async (info, tab) => {
    if (info.menuItemId !== menuId) return;

    let postUrl;

    if (tab?.id != null) {
        try {
            postUrl = await browser.tabs.sendMessage(tab.id, { action: "getPostUrl" }, { frameId: info.frameId ?? 0 });
        } catch (error) {
            console.debug("Content script unavailable:", error.message);
        }
    }

    const url = [postUrl, info.linkUrl, info.pageUrl].map(toEmbedUrl).find(Boolean);

    if (!url) return;

    try {
        await navigator.clipboard.writeText(url);
    } catch (error) {
        console.error("Failed to copy link:", error);
    }
});
