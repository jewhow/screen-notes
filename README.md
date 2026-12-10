# Screen Notes (Firefox)

## Installation

For development, open `about:debugging#/runtime/this-firefox`, select **Load Temporary Add-on**, and choose `manifest.json`. Temporary installations disappear after Firefox restarts.

For permanent installation, submit a ZIP containing the extension files to the [Mozilla Add-ons Developer Hub](https://addons.mozilla.org/developers/) using the self-distribution (unlisted) option, download the signed XPI, and install it via `about:addons` → gear menu → Install Add-on From File.

## Features

- Select text on a page → button next to the selection → category → Save (Alt+Shift+N does the same from the keyboard).
- Alt+Shift+O — drag over a screen area and take its text (images, video, scans).
- Alt+Shift+S — save a screenshot of an area as a note. "Screenshot of an area" / "of the visible part" are also in the right-click menu and the toolbar popup.
- Right-click an image → "Save image to notes" or "Recognize text in image".
- Toolbar icon → "Open notes": search, grid/list layout, sorting, category cards, rename/delete, color and optional category icons. The ⋯ menu exports the current notes view as Markdown or JSON (the selected category and search filter are respected). New categories can use a color only; an icon is optional.
- Settings (bottom of the sidebar on the notes page): interface language (English / Русский), appearance (System / Light / Dark), recognition languages, selection button, and a nested "Keyboard shortcuts" section to rebind the three commands (click a shortcut, press the new keys; Esc cancels, Backspace clears).

Everything runs locally: OCR (Tesseract.js, rus/eng/slk/ukr data bundled), notes and screenshots stay in the browser.


The notes page uses a Firefox-inspired purple/orange/pink palette and the native system UI font. In version 1.2.1, the left sidebar stays fixed during scrolling, with its own scrollable category area and settings anchored at the bottom. Grid view uses aligned rows with compact note previews. Open any note to read its complete contents without covering the sidebar. On narrow windows the sidebar opens from a button. Theme preference is saved locally and also applies to the toolbar popup and the save-note overlay. Existing notes, category colors, icons and settings remain compatible.

Version 1.2.2: Firefox-inspired neutral charcoal and lavender palette, aligned category icon control, and a compact settings popover with no visible scrollbar (scrolling remains possible in very small windows).

Version 1.2.5: aligned note previews, truncated long text, contained screenshot previews, and a full-note viewer.

Version 1.2.6: solid category-colored note accents, compact note action menus, and creation date/time aligned in the lower-left corner.

## Development and release

No build or package installation is required to run the extension: OCR dependencies and language data are bundled. With Node.js installed, use `npx web-ext lint` and `npx web-ext run` from the repository root. Use `npx web-ext build` to create a submission ZIP.

Preserve the extension ID (`screen-notes@local`) across releases, increase the version in `manifest.json`, and submit updates to the same Mozilla add-on record.

## Privacy and dependencies

See [PRIVACY.md](PRIVACY.md) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
