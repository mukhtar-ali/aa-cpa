import sanitizeHtml from 'sanitize-html';

/** The widths, colours and lines the editor's image, table and text tools write. Nothing that can load a file or move an element off its place. */
const LENGTH = [/^\d+(\.\d+)?(px|em|rem|%|pt)$/];
const COLOUR = [/^#[0-9a-f]{3,8}$/i, /^(rgb|hsl)a?\([\d\s.,%]+\)$/i, /^[a-z]+$/i];
const LINE = [/^(none|solid|dotted|dashed|double|groove|ridge|inset|outset)$/i];
const BOX_STYLES = {
    width: LENGTH,
    height: LENGTH,
    padding: LENGTH,
    'background-color': COLOUR,
    'border-color': COLOUR,
    'border-style': LINE,
    'border-width': LENGTH,
    border: [/^\d+(\.\d+)?px (none|solid|dotted|dashed|double) (#[0-9a-f]{3,8}|(rgb|hsl)a?\([\d\s.,%]+\)|[a-z]+)$/i],
    'text-align': [/^(left|right|center|justify|start|end)$/],
    'vertical-align': [/^(top|middle|bottom)$/],
};

const SANITIZE_OPTIONS: sanitizeHtml.IOptions = {
    allowedTags: [
        'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
        'p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'strike',
        'sub', 'sup', 'code', 'pre',
        'ul', 'ol', 'li',
        'blockquote', 'cite', 'hr', 'div', 'span', 'label', 'input',
        'a', 'img', 'figure', 'figcaption',
        'table', 'caption', 'colgroup', 'col', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td',
        'article', 'section', 'header', 'footer', 'aside', 'nav',
        'wbr',
    ],
    allowedAttributes: {
        a: ['href', 'title', 'target', 'rel'],
        img: ['src', 'alt', 'title', 'width', 'height'],
        ol: ['start', 'reversed'],
        th: ['colspan', 'rowspan'],
        td: ['colspan', 'rowspan'],
        col: ['span'],
        // The editor's checklist: always a disabled box (see `transformTags.input`).
        input: ['type', 'checked', 'disabled'],
        '*': ['data-*', 'style', 'dir'],
    },
    allowedClasses: {
        figure: ['image', 'image_resized', 'image-style-*', 'table', 'media'],
        img: ['image_resized', 'image-style-*'],
        span: ['text-tiny', 'text-small', 'text-big', 'text-huge', 'image-inline', 'image_resized', 'image-style-*', 'todo-list__label__description'],
        ul: ['todo-list'],
        label: ['todo-list__label'],
        code: ['language-*'],
    },
    allowedStyles: {
        '*': { 'text-align': BOX_STYLES['text-align'] },
        figure: BOX_STYLES,
        img: BOX_STYLES,
        table: BOX_STYLES,
        th: BOX_STYLES,
        td: BOX_STYLES,
        col: BOX_STYLES,
        span: { 'font-size': LENGTH, width: LENGTH },
        ol: { 'list-style-type': [/^[a-z-]+$/] },
        ul: { 'list-style-type': [/^[a-z-]+$/] },
    },
    // Drop empty spacer paragraphs, but NOT ones that hold media: an image has no text, so the
    // text-only check used to delete every <p><img ...></p> the editor produced (MUK-469).
    exclusiveFilter: (frame) =>
        (frame.tag === 'p' && !(frame.text || '').trim() && frame.mediaChildren.length === 0) ||
        // Only checklist boxes: any other form field has no place in article text.
        (frame.tag === 'input' && frame.attribs.type !== 'checkbox'),
    transformTags: {
        input: (tagName, attribs) => ({
            tagName,
            attribs: { ...(attribs.type ? { type: attribs.type } : {}), ...(attribs.checked !== undefined ? { checked: 'checked' } : {}), disabled: 'disabled' },
        }),
        a: (tagName, attribs) => {
            const href = attribs.href;
            if (href && !href.startsWith('#') && !href.startsWith('/')) {
                attribs.target = '_blank';
                attribs.rel = 'noopener noreferrer';
            }
            if (href && /^(javascript|vbscript|data):/i.test(href)) {
                delete attribs.href;
            }
            return { tagName, attribs };
        },
        img: (tagName, attribs) => {
            if (attribs.src && /^(javascript|vbscript|data):/i.test(attribs.src)) {
                delete attribs.src;
            }
            return { tagName, attribs };
        },
    },
};

/**
 * Sanitizes CKEditor-authored HTML before persisting it. Called at the service layer on
 * every create/update so anything already in the DB (and therefore anything rendered on the
 * public site via dangerouslySetInnerHTML) is trusted-safe with no render-time sanitization
 * pass needed.
 */
export function sanitizeRichText(html: string | undefined | null): string {
    if (!html) return '';
    try {
        return sanitizeHtml(html, SANITIZE_OPTIONS);
    } catch {
        return '';
    }
}
