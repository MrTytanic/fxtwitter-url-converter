import { readFileSync } from "node:fs";
import vm from "node:vm";

export function script(name) {
    return readFileSync(new URL(`../../${name}`, import.meta.url), "utf8");
}

// DOM boundary doubles model neighboring posts, quotes and portaled Share menus.
class Element {
    constructor(tag, attributes = {}, text = "") {
        this.tagName = tag.toLowerCase();
        this.attributes = new Map(Object.entries(attributes));
        this.children = [];
        this.parentElement = null;
        this.style = {};
        this.text = text;
        this.events = [];
    }
    get id() { return this.getAttribute("id") || ""; }
    get href() { return new URL(this.getAttribute("href"), "https://x.com/home").href; }
    get isConnected() { return this.root || Boolean(this.parentElement?.isConnected); }
    get textContent() { return this.text + this.children.map(child => child.textContent).join(""); }
    set textContent(value) { this.text = value; this.children = []; }
    getAttribute(name) { return this.attributes.get(name) ?? null; }
    setAttribute(name, value) { this.attributes.set(name, String(value)); }
    hasAttribute(name) { return this.attributes.has(name); }
    append(...nodes) {
        for (const node of nodes) {
            node.remove();
            node.parentElement = this;
            this.children.push(node);
        }
    }
    remove() {
        if (this.parentElement) this.parentElement.children = this.parentElement.children.filter(child => child !== this);
        this.parentElement = null;
    }
    matches(selector) {
        return selector.split(",").some(part => {
            const match = part.trim().match(/^([\w-]+)?(?:\[([\w-]+)(?:(\*|\^|\$|~)?="([^"]*)")?\])?$/);
            if (!match) throw new Error(`Unsupported test selector: ${part}`);
            if (match[1] && this.tagName !== match[1]) return false;
            if (!match[2]) return true;
            const value = this.getAttribute(match[2]);
            if (value === null) return false;
            if (match[4] === undefined) return true;
            if (match[3] === "*") return value.includes(match[4]);
            if (match[3] === "^") return value.startsWith(match[4]);
            if (match[3] === "$") return value.endsWith(match[4]);
            if (match[3] === "~") return value.split(/\s+/).includes(match[4]);
            return value === match[4];
        });
    }
    closest(selector) {
        for (let node = this; node; node = node.parentElement) if (node.matches(selector)) return node;
        return null;
    }
    contains(other) {
        for (let node = other; node; node = node.parentElement) if (node === this) return true;
        return false;
    }
    querySelectorAll(selector) {
        const results = [];
        for (const child of this.children) {
            if (child.matches(selector)) results.push(child);
            results.push(...child.querySelectorAll(selector));
        }
        return results;
    }
    querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
    dispatchEvent(event) { this.events.push(event); return true; }
}

export function createContentPage() {
    const handlers = new Map();
    const messages = [];
    const writes = [];
    const root = new Element("html");
    root.root = true;
    const body = new Element("body");
    root.append(body);
    const on = (name, fn) => {
        const group = handlers.get(name) || [];
        group.push(fn);
        handlers.set(name, group);
    };
    const document = { body, documentElement: root, createElement: tag => new Element(tag), addEventListener: on };
    const location = { href: "https://x.com/home" };
    const clipboard = {
        result: Promise.resolve(),
        error: null,
        writeText(value) {
            writes.push(value);
            if (this.error) throw this.error;
            return this.result;
        }
    };
    const context = vm.createContext({
        Element, document, location, URL, navigator: { clipboard },
        browser: { runtime: { onMessage: { addListener: fn => messages.push(fn) } } },
        KeyboardEvent: class { constructor(type, options) { this.type = type; Object.assign(this, options); } },
        addEventListener: on,
        setTimeout() { return 1; }
    });
    vm.runInContext(script("url-converter.js"), context, { filename: "url-converter.js" });
    vm.runInContext(script("content.js"), context, { filename: "content.js" });
    const create = (tag, attributes, text) => new Element(tag, attributes, text);
    function post(name, id, { legacy = false, history = false } = {}) {
        const article = create("article", { "data-testid": "tweet" });
        const permalink = create("a", { href: `/${name}/status/${id}${history ? "/history" : ""}` });
        permalink.append(create("time", {}, "Timestamp"));
        const trigger = create("button", legacy
            ? { id: `share-${name}`, "aria-label": "Share post" }
            : { id: `share-${name}`, "data-engagement-action": "share", "aria-label": "Compartir" });
        article.append(permalink, trigger);
        body.append(article);
        return { article, permalink, trigger, url: `https://fixupx.com/${name}/status/${id}` };
    }
    function event(type, target, extra = {}) {
        const emitted = {
            type, target, isTrusted: true, key: "", prevented: false, stopped: false,
            composedPath: () => [target],
            preventDefault() { this.prevented = true; },
            stopImmediatePropagation() { this.stopped = true; },
            ...extra
        };
        for (const fn of handlers.get(type) || []) {
            fn(emitted);
            if (emitted.stopped) break;
        }
        return emitted;
    }
    function open(post, { icon = true, label = "Copier le lien", legacy = false } = {}) {
        event("click", post.trigger);
        post.trigger.setAttribute("aria-expanded", "true");
        const menu = create("div", legacy
            ? { "data-testid": "Dropdown", "aria-labelledby": post.trigger.id }
            : { role: "menu", "aria-labelledby": post.trigger.id, "data-slot": "xds-menu-content" });
        const copy = create("div", { role: "menuitem", "data-slot": "xds-menu-item" }, label);
        if (icon) copy.append(create("svg", { "data-icon": "icon-link" }));
        const other = create("div", { role: "menuitem" }, "Send via Chat");
        menu.append(copy, other);
        body.append(menu);
        return { menu, copy, other };
    }
    return {
        body, document, location, writes, clipboard, context, post, create, open, event,
        toast: () => body.querySelector("[data-fxtwitter-copy-status]"),
        message: message => {
            for (const listener of messages) {
                const value = listener(message);
                if (value !== undefined) return value;
            }
        }
    };
}

export const flush = async () => { await Promise.resolve(); await Promise.resolve(); };
