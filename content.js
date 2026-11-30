(() => {
    const articleSelector = 'article, [data-testid="tweet"], [data-testid="quoteTweet"], [data-testid="quotedTweet"], [data-quoted-tweet]';
    const quoteSelector = '[data-testid="quoteTweet"], [data-testid="quotedTweet"], [data-quoted-tweet]';
    const menuSelector = '[role="menu"], [data-slot="xds-menu-content"], [data-testid="Dropdown"]';
    const itemSelector = '[role="menuitem"], [data-slot="xds-menu-item"]';
    let selectedPostUrl = null;
    let activeShare = null;
    let toast = null;

    function targetElement(event) {
        return event.composedPath().find(node => node instanceof Element) || null;
    }

    function ownLink(link, article) {
        if (link.closest(articleSelector) !== article) return false;
        const quote = link.closest(quoteSelector);
        if (quote && quote !== article) return false;
        const container = link.parentElement?.closest('[role="link"]');
        return !container || container === article || !article.contains(container);
    }

    function articleUrl(article) {
        if (!article) return null;
        const posts = new Map();
        for (const link of article.querySelectorAll("a[href]")) {
            // A body link may point at another post. Use the post's own timestamp.
            if (!ownLink(link, article) || !link.querySelector("time")) continue;
            try {
                const url = new URL(link.getAttribute("href"), location.href).href;
                const embed = toEmbedUrl(url);
                if (embed) posts.set(embed, url);
            } catch {
                // Invalid or unrecognized links cannot establish the post identity.
            }
        }
        return posts.size === 1 ? [...posts.values()][0] : null;
    }

    document.addEventListener("contextmenu", event => {
        selectedPostUrl = articleUrl(targetElement(event)?.closest(articleSelector));
    }, true);

    browser.runtime.onMessage.addListener(message => {
        if (message.action === "getPostUrl") return Promise.resolve(selectedPostUrl);
    });

    function shareTrigger(target) {
        const button = target.closest('button, [role="button"], [data-engagement-action="share"]');
        const article = button?.closest(articleSelector);
        if (!article) return null;
        const container = button.parentElement?.closest('[role="link"]');
        if (container && container !== article && article.contains(container)) return null;
        if (button.matches('[data-engagement-action="share"]') ||
            button.querySelector('use[href="#icon-share-ios"]')) return button;
        return /^Share(?: (?:post|tweet))?$/i.test(button.getAttribute("aria-label")?.trim() || "") ? button : null;
    }

    function rememberShare(trigger) {
        const article = trigger.closest(articleSelector);
        const url = toEmbedUrl(articleUrl(article));
        activeShare = url ? { trigger, article, url, page: location.href, opened: Date.now(), pending: false } : null;
    }

    function liveContext() {
        const context = activeShare;
        if (!context || context.page !== location.href || Date.now() - context.opened > 120000 ||
            !context.article.isConnected || !context.trigger.isConnected ||
            toEmbedUrl(articleUrl(context.article)) !== context.url) {
            activeShare = null;
            return null;
        }
        return context;
    }

    function belongsToShare(menu, context) {
        if (!menu || context.trigger.getAttribute("aria-expanded") === "false") return false;
        const labelledBy = menu.getAttribute("aria-labelledby");
        if (labelledBy && context.trigger.id && !labelledBy.split(/\s+/).includes(context.trigger.id)) return false;
        const controls = context.trigger.getAttribute("aria-controls");
        if (controls && menu.id && !controls.split(/\s+/).includes(menu.id)) return false;
        return true;
    }

    function copyItem(target, context) {
        const item = target.closest(itemSelector);
        const menu = item?.closest(menuSelector);
        if (!item || !belongsToShare(menu, context) || item.getAttribute("aria-disabled") === "true" ||
            item.hasAttribute("data-disabled")) return null;
        const icon = item.querySelector('svg[data-icon="icon-link"], use[href="#icon-link"]');
        const testId = item.getAttribute("data-testid") || "";
        const label = (item.getAttribute("aria-label") || item.textContent || "").trim().replace(/\s+/g, " ");
        return icon || /^(?:copyLink|copyLinkToTweet|tweetCopyLink)$/.test(testId) ||
            /^Copy link(?: to (?:post|tweet))?$/i.test(label) ? { item, menu } : null;
    }

    function notify(message, failed = false) {
        toast?.remove();
        const element = document.createElement("div");
        element.setAttribute("data-fxtwitter-copy-status", "");
        element.setAttribute("role", failed ? "alert" : "status");
        element.textContent = message;
        Object.assign(element.style, {
            position: "fixed", bottom: "28px", left: "50%", transform: "translateX(-50%)",
            zIndex: "2147483647", padding: "12px 18px", borderRadius: "8px",
            background: failed ? "#9f2433" : "#6262ff", color: "#fff", font: "14px/1.4 system-ui, sans-serif",
            maxWidth: "calc(100vw - 40px)", pointerEvents: "none"
        });
        (document.body || document.documentElement).append(element);
        toast = element;
        setTimeout(() => { element.remove(); if (toast === element) toast = null; }, failed ? 6000 : 3000);
    }

    function copy(event, context, menu) {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (context.pending) return;
        context.pending = true;
        let result;
        try {
            result = navigator.clipboard.writeText(context.url);
        } catch {
            context.pending = false;
            notify("Could not copy embed link. Please try again.", true);
            return;
        }
        Promise.resolve(result).then(() => {
            if (activeShare === context) {
                activeShare = null;
                if (menu.isConnected) {
                    menu.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true }));
                }
            }
            notify("Embed link copied");
        }, () => {
            context.pending = false;
            notify("Could not copy embed link. Please try again.", true);
        });
    }

    globalThis.addEventListener("click", event => {
        if (!event.isTrusted) return;
        const target = targetElement(event);
        if (!target) return;
        const trigger = shareTrigger(target);
        if (trigger) { rememberShare(trigger); return; }
        const context = liveContext();
        if (!context) return;
        const match = copyItem(target, context);
        if (match) copy(event, context, match.menu);
        else if (!belongsToShare(target.closest(menuSelector), context) || target.closest(itemSelector)) activeShare = null;
    }, true);

    globalThis.addEventListener("keydown", event => {
        if (!event.isTrusted) return;
        if (event.key === "Escape") { activeShare = null; return; }
        if (event.key !== "Enter" && event.key !== " ") return;
        const target = targetElement(event);
        if (!target) return;
        const trigger = shareTrigger(target);
        if (trigger) { rememberShare(trigger); return; }
        const context = liveContext();
        if (!context) return;
        const match = copyItem(target, context);
        if (match) copy(event, context, match.menu);
        else if (target.closest(itemSelector)) activeShare = null;
    }, true);

    for (const name of ["popstate", "hashchange", "pagehide"]) {
        globalThis.addEventListener(name, () => { activeShare = null; });
    }
})();
