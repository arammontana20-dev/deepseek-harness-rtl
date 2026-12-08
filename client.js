/**
 * Automatic right-to-left (RTL) rendering for Arabic and other bidirectional
 * scripts in the Chat interface.
 *
 * The browser implements the Unicode Bidirectional Algorithm, but every
 * paragraph needs a base direction. This module supplies one for each text
 * block in the chat: right-to-left-dominant blocks are marked `dir="rtl"` (and
 * aligned to the right through `text-align: start`), while left-to-right blocks
 * are marked `dir="ltr"` so they cannot inherit a neighbouring block's
 * direction. The application itself is never switched to RTL, and English UI,
 * English messages, code, math and table structure keep their layout.
 *
 * Lists and quotes are judged from their own text, and each list item keeps its
 * own direction, so an English item inside an Arabic list still reads
 * left-to-right. Streaming replies are handled incrementally: a
 * MutationObserver re-evaluates only the changed text (coalesced into one
 * animation frame).
 */

window.__ModuleLoader__.load({
  id: '@local/dsh-rtl-bidi',
  factory(require) {
    'use strict'

    var module = { exports: {} }
    var exports = module.exports

    /* @bidi-core:start */
    // Scripts written right-to-left: Hebrew through Arabic Extended, the Arabic
    // presentation forms, and the supplementary RTL scripts that matter in
    // practice (Hanifi Rohingya, Arabic mathematical symbols, Adlam and others).
    const RTL_SCRIPT = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF\u{10D00}-\u{10D3F}\u{10E60}-\u{10E7F}\u{1E800}-\u{1EFFF}]/u
    // Only letters are strong; digits, punctuation, symbols and emoji are neutral.
    const LETTER = /\p{L}/u
    // A URL is one unit of prose, not a run of Latin letters: a long link in an
    // Arabic sentence must not flip the paragraph direction. The last branch
    // also covers a bare `example.com/path` link text.
    const URL_TOKEN = /(?:[a-z][a-z0-9+.-]*:\/\/|www\.|mailto:|(?:[a-z0-9-]+\.)+[a-z]{2,})\S*/giu

    /**
     * Decide the paragraph direction from the strong letters in the text.
     * @param {string} text - Plain text of one paragraph-level block.
     * @returns {{rtl: number, ltr: number, direction: 'rtl' | 'ltr'}} the
     * paragraph direction, with ties decided by the first strong character.
     */
    function textDirection(text) {
      const prose = text.replace(URL_TOKEN, ' ')
      let rtl = 0
      let ltr = 0
      let first = null
      for (const character of prose) {
        if (!LETTER.test(character)) continue
        if (RTL_SCRIPT.test(character)) {
          rtl += 1
          if (first === null) first = 'rtl'
        } else {
          ltr += 1
          if (first === null) first = 'ltr'
        }
      }
      if (rtl === 0) return { rtl: 0, ltr, direction: 'ltr' }
      const direction = rtl === ltr ? first : (rtl > ltr ? 'rtl' : 'ltr')
      return { rtl, ltr, direction }
    }
    /* @bidi-core:end */

    const PLUGIN_ID = '@local/dsh-rtl-bidi'
    const ATTR = 'data-dsh-bidi'
    // Surfaces whose text belongs to the chat transcript, one message, or a
    // Markdown surface the chat renders (for example a plan or preview card).
    const SCOPE_SELECTOR = '[data-conversation-content], [data-message-bubble], [class*="_markdown_"]'
    // Content that must never drive paragraph direction or be annotated. The
    // composer is excluded because the editor already manages its own `dir`
    // attributes, and the document preview because it is not chat content.
    const SKIP_SELECTOR = 'pre, code, .md-code-block, .katex, .katex-display, [data-code-block-banner], textarea, input, script, style, [data-text-interaction-exclude], [contenteditable], [data-lexical-editor], [data-conversation-region="composer"], [data-document-markdown]'
    // Containers whose chrome (markers, quote rule) must follow their contents.
    const CONTAINER_SELECTOR = 'ul, ol, blockquote'
    // Elements whose direction must come from their own text, not nested lists.
    const ITEM_SELECTOR = 'ul, ol, blockquote, li'
    // Marker room reserved by the host for a list at its default nesting depth.
    const MARKER_ROOM = '18px'

    const STYLESHEET = [
      /* Annotated right-to-left blocks start at the right edge. */
      '[data-dsh-bidi="rtl"] { text-align: start; }',
      /* An English block nested in an Arabic one keeps its left alignment. */
      '[data-dsh-bidi="rtl"] [data-dsh-bidi="ltr"] { text-align: start; }',
      /* Lists reserve marker room on the reading-start side of the list. */
      ':is(ul, ol)[dir="rtl"],',
      '[data-dsh-bidi="rtl"] :is(ul, ol) { padding-left: 0; padding-right: ' + MARKER_ROOM + '; }',
      ':is(ul, ol)[dir="rtl"] :is(ol),',
      '[data-dsh-bidi="rtl"] :is(ul, ol) :is(ol) { padding-right: 0; }',
      /* An item whose direction differs from its list needs its own marker room. */
      ':is(ul, ol)[dir="ltr"] > li[dir="rtl"] { margin-right: ' + MARKER_ROOM + '; }',
      ':is(ul, ol)[dir="rtl"] > li[dir="ltr"] { margin-left: ' + MARKER_ROOM + '; }',
      /* Quotes mirror their rule on the reading-start side. */
      'blockquote[dir="rtl"] {',
      '  border-left: 0;',
      '  border-right: 2px solid var(--dsw-alias-label-caption);',
      '  padding-left: 0;',
      '  padding-right: 14px;',
      '}',
      /* Task-list boxes sit after the text in a right-to-left item. */
      '[data-dsh-bidi="rtl"] input[type="checkbox"] { margin-left: 8px; margin-right: 0; }',
      /* Code and math stay left-to-right, isolated from surrounding text. */
      'pre,',
      '.md-code-block,',
      ':not(pre) > code,',
      '.katex,',
      '.katex-display { direction: ltr; unicode-bidi: isolate; }',
      'pre,',
      '.md-code-block { text-align: left; }',
      /* Isolate links so a URL cannot reorder the Arabic text around it. */
      '[dir="rtl"] a { unicode-bidi: isolate; }',
    ].join('\n')

    let displayCache = new WeakMap()
    let dirtyContainers = new Set()
    let refreshedTargets = new Set()
    let pendingTexts = new Set()
    let pendingRoots = new Set()
    let scheduled = false
    let frame = 0
    let setTimeoutId = 0

    function isInside(node, root) {
      if (node === root) return true
      return root !== null && typeof root.contains === 'function' && root.contains(node)
    }

    function displayOf(element) {
      let display = displayCache.get(element)
      if (display === undefined) {
        display = window.getComputedStyle(element).display
        displayCache.set(element, display)
      }
      return display
    }

    function scopeOf(element) {
      return element.closest(SCOPE_SELECTOR)
    }

    /** Whether a mutation target belongs to (or introduces) a chat text surface. */
    function isRelevantNode(node) {
      if (node === null || node === undefined) return false
      if (node.nodeType === 3) {
        const parent = node.parentElement
        return parent !== null && scopeOf(parent) !== null
      }
      if (node.nodeType !== 1) return false
      if (scopeOf(node) !== null) return true
      return node.querySelector(SCOPE_SELECTOR) !== null
    }

    function collectText(element, skipLists) {
      let text = ''
      const visit = (node) => {
        const children = node.childNodes
        for (let index = 0; index < children.length; index += 1) {
          const child = children[index]
          if (child.nodeType === 3) text += child.nodeValue
          else if (child.nodeType === 1) {
            if (child.matches(SKIP_SELECTOR)) continue
            if (skipLists && child.matches('ul, ol')) continue
            visit(child)
          }
        }
      }
      visit(element)
      return text
    }

    function elementText(element) {
      // A list, quote or list item is judged by its own text; a nested list is
      // a separate block with a direction of its own.
      return collectText(element, element.matches(ITEM_SELECTOR))
    }

    /**
     * Nearest paragraph-level ancestor of a text run.
     *
     * Inline ancestors are skipped because setting a direction on them would
     * embed a span rather than establish a paragraph. Flex and grid containers
     * with several children are layout rows, not paragraphs; changing their
     * direction would reorder their boxes, so they are left alone.
     */
    function directionTarget(start, scope) {
      let element = start
      while (element !== null) {
        if (element.matches(SKIP_SELECTOR)) return null
        const display = displayOf(element)
        if (display === 'contents' || display.startsWith('inline')) {
          element = element.parentElement
          continue
        }
        if (!isInside(element, scope)) return null
        if (display === 'table-cell') return element
        if (display === 'flex' || display === 'grid'
          || display === 'table' || display.startsWith('table-row')
          || display.startsWith('table-header') || display.startsWith('table-footer')) {
          if (element.childElementCount > 1) return null
        }
        return element
      }
      return null
    }

    function refreshElement(element) {
      if (!element.isConnected) return
      const direction = textDirection(elementText(element)).direction
      // Rewrite when either half of the annotation is missing or stale: another
      // writer may have replaced `dir` while our marker survived.
      if (element.getAttribute(ATTR) === direction && element.getAttribute('dir') === direction) return
      element.setAttribute(ATTR, direction)
      element.setAttribute('dir', direction)
    }

    function markContainers(element, scope) {
      let node = element.parentElement
      while (node !== null && isInside(node, scope)) {
        if (node !== scope && node.matches(CONTAINER_SELECTOR)) dirtyContainers.add(node)
        node = node.parentElement
      }
    }

    function annotateText(textNode) {
      const parent = textNode.parentElement
      if (parent === null) return
      if (textNode.data.trim() === '') return
      // Skip code, the composer and previews before looking at the text at all.
      if (parent.closest(SKIP_SELECTOR) !== null) return
      const scope = scopeOf(parent)
      if (scope === null) return
      const target = directionTarget(parent, scope)
      if (target === null || refreshedTargets.has(target)) return
      refreshedTargets.add(target)
      refreshElement(target)
      markContainers(target, scope)
    }

    function processScope(scope) {
      const walker = document.createTreeWalker(
        scope,
        window.NodeFilter.SHOW_ELEMENT | window.NodeFilter.SHOW_TEXT,
        {
          acceptNode(node) {
            return node.nodeType === 1 && node.matches(SKIP_SELECTOR)
              ? window.NodeFilter.FILTER_REJECT
              : window.NodeFilter.FILTER_ACCEPT
          },
        },
      )
      let node = walker.nextNode()
      while (node !== null) {
        if (node.nodeType === 3) annotateText(node)
        node = walker.nextNode()
      }
    }

    function flush() {
      scheduled = false
      frame = 0
      setTimeoutId = 0
      displayCache = new WeakMap()
      dirtyContainers = new Set()
      refreshedTargets = new Set()
      const texts = pendingTexts
      const roots = pendingRoots
      pendingTexts = new Set()
      pendingRoots = new Set()
      for (const textNode of texts) {
        if (textNode.isConnected) annotateText(textNode)
      }
      for (const root of roots) {
        if (!root.isConnected) continue
        if (root.nodeType === 3) annotateText(root)
        else if (root.nodeType === 1 && isRelevantNode(root)) processScope(root)
      }
      for (const container of dirtyContainers) refreshElement(container)
    }

    function schedule() {
      if (scheduled) return
      scheduled = true
      if (typeof window.requestAnimationFrame === 'function') {
        frame = window.requestAnimationFrame(flush)
      } else {
        setTimeoutId = window.setTimeout(flush, 16)
      }
    }

    function onMutations(records) {
      let changed = false
      for (const record of records) {
        if (record.type === 'characterData') {
          if (isRelevantNode(record.target)) {
            pendingTexts.add(record.target)
            changed = true
          }
          continue
        }
        for (const node of record.addedNodes) {
          if (isRelevantNode(node)) {
            pendingRoots.add(node)
            changed = true
          }
        }
        if (record.removedNodes.length > 0 && isRelevantNode(record.target)) {
          // Removing content can change a parent's aggregate direction.
          pendingRoots.add(record.target)
          changed = true
        }
      }
      if (changed) schedule()
    }

    function scanAll() {
      displayCache = new WeakMap()
      dirtyContainers = new Set()
      refreshedTargets = new Set()
      const scopes = document.querySelectorAll(SCOPE_SELECTOR)
      for (let index = 0; index < scopes.length; index += 1) {
        const scope = scopes[index]
        const outer = scope.parentElement
        if (outer !== null && outer.closest(SCOPE_SELECTOR) !== null) continue
        processScope(scope)
      }
      // List and quote containers are marked while their contents are walked;
      // refresh them here because a scan does not go through flush().
      for (const container of dirtyContainers) refreshElement(container)
    }

    function apply(ctx) {
      if (typeof document === 'undefined' || typeof window === 'undefined') return

      ctx.effect(() => {
        const tag = document.createElement('style')
        tag.dataset.pluginCss = PLUGIN_ID + '/rtl-bidi.css'
        tag.textContent = STYLESHEET
        ;(document.head || document.documentElement).appendChild(tag)
        return () => { tag.remove() }
      }, 'rtl-bidi: stylesheet')

      ctx.effect(() => {
        const observer = new MutationObserver(onMutations)
        observer.observe(document.documentElement, {
          childList: true, subtree: true, characterData: true,
        })
        scanAll()
        return () => {
          observer.disconnect()
          if (frame !== 0 && typeof window.cancelAnimationFrame === 'function') {
            window.cancelAnimationFrame(frame)
          }
          if (setTimeoutId !== 0) window.clearTimeout(setTimeoutId)
          scheduled = false
          pendingTexts.clear()
          pendingRoots.clear()
          dirtyContainers.clear()
          refreshedTargets.clear()
          const annotated = document.querySelectorAll('[' + ATTR + ']')
          for (let index = 0; index < annotated.length; index += 1) {
            const element = annotated[index]
            const direction = element.getAttribute(ATTR)
            element.removeAttribute(ATTR)
            if (element.getAttribute('dir') === direction) element.removeAttribute('dir')
          }
        }
      }, 'rtl-bidi: direction annotator')
    }

    exports.apply = apply
    exports.inject = []
    return module.exports
  },
})
