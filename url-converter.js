function toEmbedUrl(value) {
    if (typeof value !== "string") return null;

    try {
        const url = new URL(value);
        const hosts = ["x.com", "www.x.com", "mobile.x.com", "twitter.com", "www.twitter.com", "mobile.twitter.com"];
        const post = /^\/((?:[A-Za-z0-9_]+\/status|i\/web\/status|i\/status)\/\d+)(?:\/(?:photo|video)\/\d+|\/history)?\/?$/.exec(url.pathname);

        if (!hosts.includes(url.hostname) || !/^https?:$/.test(url.protocol) ||
            url.username || url.password || url.port || !post) return null;

        return `https://fixupx.com/${post[1]}`;
    } catch {
        return null;
    }
}
