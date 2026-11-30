
<div align="center">
  <img src="icons/fx-icon.svg" alt="FxTwitter URL Converter Logo" width="96">

  <h1>FxTwitter URL Converter</h1>

  <p>
    A lightweight, open-source Firefox extension that uses <a href="https://github.com/FxEmbed/FxEmbed">FxEmbed</a> to make sharing X/Twitter posts easier by converting their URLs into embed-friendly links.
  </p>

  <p>
    <a href="https://addons.mozilla.org/en-US/firefox/addon/fxtwitter-url-converter/"><img src="https://img.shields.io/badge/Install_on-Firefox-6262FF?logo=firefoxbrowser&logoColor=white" alt="Install on Firefox"></a>&nbsp;
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-6262FF" alt="MIT License"></a>
    <a href="https://github.com/MrTytanic/fxtwitter-url-converter"><img src="https://img.shields.io/badge/Star_on-GitHub-6262FF?logo=github&logoColor=white" alt="Star on GitHub"></a>&nbsp;
    <a href="https://addons.mozilla.org/en-US/firefox/addon/fxtwitter-url-converter/reviews/"><img src="https://img.shields.io/badge/Leave_a-Review-6262FF?logo=firefoxbrowser&logoColor=white" alt="Leave a Review"></a>
  </p>
</div>

### How It Works

1. Visit [X (Twitter)](https://x.com/).
2. Open a post's **Share** menu and select **Copy link**, or right-click a post and select **Copy Embed Link**.
3. Paste the converted `fixupx.com` URL wherever needed.

The normal **Copy link** action copies a clean embed link and confirms when the
clipboard write succeeds. Tracking parameters and fragments are removed. Other
Share menu actions continue to work as usual.

### Development

Run `npm test` with Node.js to check URL conversion, right-click copying, and the
native Share menu integration. Tests use Node's built-in test runner and have no
dependencies.

To try changes in Firefox, open `about:debugging#/runtime/this-firefox`, click
**Load Temporary Add-on**, select `manifest.json`, and reload any open X tabs.
Temporary add-ons are removed when Firefox restarts.

### Privacy

All URL conversion happens locally within Firefox. The extension does not collect, store, or transmit personal data, and does not use analytics or tracking. Opening converted links is subject to the destination website's privacy practices.

### Disclaimer

This project is independent and is not affiliated with or endorsed by X, Twitter, or FixupX.

### License

Licensed under the [MIT License](LICENSE).

---

### Support the Project

If you find FxTwitter URL Converter useful, please consider supporting the project by [leaving a review on Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/fxtwitter-url-converter/reviews/) or [starring the repository on GitHub](https://github.com/MrTytanic/fxtwitter-url-converter), as your feedback and support help others discover the extension.

**Contributions are always welcome!** This project is free and open-source, and anyone interested in helping improve it is encouraged to contribute.
