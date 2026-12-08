# Arabic & RTL text for DeepSeek Harness — Arabic, Hebrew, Persian, Urdu and more

Automatic right-to-left (RTL) rendering for **Arabic, Hebrew, Persian (Farsi), Urdu, Pashto,
Sindhi, Kurdish, Uyghur, Dhivehi, Syriac, Yiddish, N'Ko, Adlam** and every other RTL language
in the **[DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)** chat — without
switching the whole interface to RTL.

![Arabic and RTL text plugin icon — two arrows pointing in opposite directions](icon.svg)

> Unofficial community plugin, not affiliated with DeepSeek. MIT licensed. Built and tested
> against DSH Desktop `0.2.2-rc.3`.

**Jump to:** [The problem](#the-problem) · [What it fixes](#what-it-fixes) ·
[Supported languages](#supported-rtl-languages-and-scripts) · [Install](#install) ·
[Verify](#verify-it-works) · [How it works](#how-it-works) ·
[Limitations](#scope-and-limitations) · [FAQ](#faq) · [Development](#development)

## The problem

DeepSeek Harness renders chat messages left-to-right. Arabic, Hebrew, Persian and Urdu replies
therefore come out left-aligned, list bullets sit on the wrong side, quotes use the wrong border,
and mixed RTL/English paragraphs look broken — even though the browser already knows how to
order the characters. The missing piece is a per-paragraph direction.

**Before:** Arabic, Hebrew, Persian and Urdu replies are left-aligned, and list bullets sit on the
left. **After:** they are right-aligned, with list markers and quote rules on the right.

## What it fixes

- **Detects the direction of every chat text block** from its strong letters. Every RTL script
  counts as right-to-left; Latin, Greek, Cyrillic, CJK and other LTR scripts stay left-to-right.
- **Aligns RTL blocks to the right**: paragraphs, headings, list items, list containers, quotes,
  table cells and user-message bubbles get `dir="rtl"` and `text-align: start`.
- **Keeps English LTR**, including English nested inside an Arabic quote or list, by giving Latin
  blocks an explicit `dir="ltr"`.
- **Handles mixed RTL/English, numbers, URLs and inline code** in the same paragraph: one block
  direction, and the Unicode Bidirectional Algorithm orders the runs inside it.
- **Preserves Markdown**: code blocks, inline code and math stay LTR and isolated; tables keep
  their column order; list marker room and quote rules are mirrored for RTL.
- **Works while the answer streams**, and on assistant replies, reasoning, tool output, user
  messages, steering messages and Markdown cards the chat renders.
- **No configuration, no model requests, no telemetry.** It is a browser-side plugin.

## Supported RTL languages and scripts

| Language | Script | Result |
|---|---|---|
| Arabic (MSA and dialects) | Arabic | RTL, right-aligned |
| Persian / Farsi | Arabic (Persian letters) | RTL, right-aligned |
| Urdu | Arabic (Nastaliq) | RTL, right-aligned |
| Pashto | Arabic | RTL, right-aligned |
| Sindhi | Arabic | RTL, right-aligned |
| Kurdish (Sorani, Badini) | Arabic | RTL, right-aligned |
| Uyghur | Arabic | RTL, right-aligned |
| Kashmiri, Balochi, Punjabi (Shahmukhi), Saraiki, Malay (Jawi), Hausa (Ajami) | Arabic | RTL, right-aligned |
| Hebrew | Hebrew | RTL, right-aligned |
| Yiddish | Hebrew | RTL, right-aligned |
| Syriac / Aramaic | Syriac | RTL, right-aligned |
| Dhivehi | Thaana | RTL, right-aligned |
| N'Ko (Manding) | N'Ko | RTL, right-aligned |
| Adlam (Fulani) | Adlam | RTL, right-aligned |
| Mandaic, Samaritan | Mandaic / Samaritan | RTL, right-aligned |

Direction is detected from the Unicode script of the text, **not from a language setting**, so
any language written in an RTL script is covered automatically — including mixed Arabic/English
messages and RTL text inside otherwise English replies.

## Install

### DeepSeek Harness Desktop (recommended)

1. Open **Settings → Plugins**.
2. Click **Add plugin** and choose **Install a third-party plugin**.
3. Choose one of these:
   - **Git repository** — paste this repository's Git URL (copy it from the **Code** button on
     the repository page), or
   - **Local directory** — download the repository ZIP, extract it, and select the extracted
     project folder.
4. Click **Install**. Restart or reload DSH if it asks.

The plugin appears as **Arabic and RTL text**.

### No Git installed?

GitHub's **Code → Download ZIP** plus **Local directory** works without Git: extract the ZIP,
then point the plugin manager at the extracted folder. The same works for any copy of this
plugin you receive directly.

## Verify it works

Send an RTL message to any assistant, for example Arabic:

```text
اشرح لي الفرق بين الاتصال المتزامن وغير المتزامن في ثلاث نقاط، مع مثال قصير.
```

or Persian:

```text
تفاوت بین برنامه‌نویسی همزمان و ناهمزمان را در سه نکته توضیح بده.
```

The reply should be right-aligned, its bullets should sit on the right, and English words,
numbers and code inside it should read left-to-right. English replies are unchanged.

## How it works

`client.js` is a small DSH client plugin. It observes the chat surfaces
(`[data-conversation-content]`, `[data-message-bubble]` and the Markdown roots the chat renders),
coalesces changes into one animation frame, and sets only two attributes — `dir` and
`data-dsh-bidi` — on the nearest paragraph-level block of each changed text run. A companion
stylesheet turns those attributes into right/left alignment, mirrored list and quote chrome,
LTR code and math, and isolated links.

Code, the message composer (the editor manages its own direction) and the sidebar document
preview are excluded on purpose. Every registration is a Cordis effect, so disabling the plugin
removes its stylesheet, observer and attributes.

## Scope and limitations

- **Tables are not mirrored.** Column order stays exactly as authored; only cell text direction
  changes. This keeps Markdown tables intact.
- **A block direction is chosen by majority.** A truly half-RTL/half-English block follows the
  majority of its letters; an exact tie follows its first strong character. URLs are excluded
  from the count so a long link cannot flip an Arabic paragraph.
- **A user-message bubble is one block**, so a multi-line message that mixes RTL and English
  follows the bubble's overall direction.
- **The application UI is not switched to RTL.** Menus, sidebars and English UI stay LTR.
- **The composer is left to DSH.** The chat editor already manages per-block input direction;
  this plugin does not write into it.

## FAQ

**Does it make the whole interface RTL?**
No. Only chat text blocks are annotated. Menus, sidebars, buttons and English UI keep their
normal left-to-right layout.

**Does it support Hebrew, Persian, Urdu, Pashto and other RTL languages?**
Yes — see the [language table](#supported-rtl-languages-and-scripts). Detection is script-based,
so no language has to be configured.

**Will it break Markdown tables, lists or code blocks?**
No. Code and math are pinned LTR, tables keep their column order, and list/quote chrome is
mirrored only when the block itself is right-to-left.

**Does it work while the model is streaming?**
Yes. A `MutationObserver` updates the direction as text arrives, once per animation frame.

**Does it send data anywhere?**
No. It runs entirely in the browser page; there are no network calls, model requests or
telemetry.

**Why does an English sentence inside an Arabic list stay left-aligned?**
Each list item is judged on its own text, so English items keep their own direction and marker
side. That is intentional.

**How do I update or remove it?**
Uninstall the bundle in **Settings → Plugins**, then reinstall from the Git URL (or replace the
local folder) to update. Removing it deletes all styles and attributes it added.

**Which DSH versions are supported?**
DSH `0.2.x` client UI. The plugin relies on a few stable hooks: the `data-conversation-content`
and `data-message-bubble` containers, Markdown roots whose class contains `_markdown_`, and the
usual `pre` / `.md-code-block` / `:not(pre) > code` code markup. If a future release renames
those, update `SCOPE_SELECTOR` and `SKIP_SELECTOR` in `client.js`.

## Development

No build step, no dependencies.

```sh
npm test        # direction-detection unit tests (pure text analysis)
npm run check   # syntax-check index.js and client.js
```

The browser annotation is exercised by a fixture that loads `client.js` against the real DSH
Markdown stylesheet:

```sh
# From a running DSH environment (or pass --css <path to index-*.css>)
DSH_INSTALL_DIR=".../app.asar/dsh/node_modules/@deepseek-ai/dsh" node test/make-fixture.cjs
```

Open the printed HTML file in Chrome or Edge. Its `#rtl-report` element contains computed
direction, alignment and geometry for RTL, LTR, mixed, nested, list, quote, table, code and
streaming cases, plus a teardown check. For an automated run:

```sh
chrome --headless=new --dump-dom "file:///path/to/fixture.html" | grep rtl-report
```

CI runs the syntax check and unit tests on every push.

## Keywords

Arabic, Hebrew, Persian, Farsi, Urdu, Pashto, Sindhi, Kurdish, Uyghur, Dhivehi, Syriac, Yiddish,
N'Ko, Adlam, RTL, right-to-left, bidirectional text, bidi, i18n, Markdown, chat, DeepSeek Harness,
DSH, DSH plugin.

## License

[MIT](LICENSE)
