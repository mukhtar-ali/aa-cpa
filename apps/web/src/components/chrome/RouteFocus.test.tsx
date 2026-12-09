import { StrictMode, act, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let currentPathname = '/ar';

vi.mock('next/navigation', () => ({
    usePathname: () => currentPathname,
}));

import { RouteFocus } from './RouteFocus';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Minimal DOM surface needed for `react-dom/client` to mount `<StrictMode><RouteFocus /></StrictMode>` in Node. */
function installMinimalDom() {
    const focus = vi.fn();
    let activeElement: unknown = null;
    const main = {
        id: 'main',
        focus: (options?: FocusOptions) => {
            activeElement = main;
            focus(options);
        },
    };

    const makeNode = (nodeType: number, tagName = '') => {
        const node = {
            nodeType,
            tagName,
            nodeName: tagName,
            ownerDocument: null as unknown,
            parentNode: null as unknown,
            childNodes: [] as unknown[],
            firstChild: null as unknown,
            lastChild: null as unknown,
            nextSibling: null as unknown,
            previousSibling: null as unknown,
            appendChild(child: unknown) {
                this.childNodes.push(child);
                return child;
            },
            removeChild(child: unknown) {
                const idx = this.childNodes.indexOf(child);
                if (idx >= 0) this.childNodes.splice(idx, 1);
                return child;
            },
            insertBefore(child: unknown) {
                this.childNodes.push(child);
                return child;
            },
            addEventListener: () => undefined,
            removeEventListener: () => undefined,
            contains: () => false,
        };
        return node;
    };

    const doc = {
        nodeType: 9,
        defaultView: globalThis,
        documentElement: makeNode(1, 'HTML'),
        body: makeNode(1, 'BODY'),
        get activeElement() {
            return activeElement;
        },
        getElementById: (id: string) => (id === 'main' ? main : null),
        createElement: (tag: string) => {
            const el = makeNode(1, tag.toUpperCase());
            el.ownerDocument = doc;
            return el;
        },
        createTextNode: () => {
            const text = makeNode(3, '#text');
            text.ownerDocument = doc;
            return text;
        },
        createComment: () => {
            const comment = makeNode(8, '#comment');
            comment.ownerDocument = doc;
            return comment;
        },
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
    };
    doc.documentElement.ownerDocument = doc;
    doc.body.ownerDocument = doc;

    const container = doc.createElement('div');
    const prevWindow = globalThis.window;
    const prevDocument = globalThis.document;
    const prevHTMLIFrameElement = (globalThis as Record<string, unknown>).HTMLIFrameElement;
    const prevNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');

    Object.defineProperty(globalThis, 'window', { value: globalThis, configurable: true, writable: true });
    Object.defineProperty(globalThis, 'document', { value: doc, configurable: true, writable: true });
    Object.defineProperty(globalThis, 'HTMLIFrameElement', { value: class HTMLIFrameElement {}, configurable: true, writable: true });
    if (!globalThis.navigator) {
        Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node' }, configurable: true, writable: true });
    }

    const cleanup = () => {
        if (prevWindow === undefined) Reflect.deleteProperty(globalThis, 'window');
        else Object.defineProperty(globalThis, 'window', { value: prevWindow, configurable: true, writable: true });
        if (prevDocument === undefined) Reflect.deleteProperty(globalThis, 'document');
        else Object.defineProperty(globalThis, 'document', { value: prevDocument, configurable: true, writable: true });
        if (prevHTMLIFrameElement === undefined) Reflect.deleteProperty(globalThis, 'HTMLIFrameElement');
        else Object.defineProperty(globalThis, 'HTMLIFrameElement', { value: prevHTMLIFrameElement, configurable: true, writable: true });
        if (prevNavigator) Object.defineProperty(globalThis, 'navigator', prevNavigator);
    };

    return { container: container as unknown as Element, main, focus, cleanup };
}

describe('RouteFocus', () => {
    let dom: ReturnType<typeof installMinimalDom>;
    let root: Root;

    beforeEach(() => {
        currentPathname = '/ar';
        dom = installMinimalDom();
        root = createRoot(dom.container);
    });

    afterEach(() => {
        act(() => {
            root.unmount();
        });
        dom.cleanup();
    });

    it('does not focus #main on initial mount', () => {
        act(() => {
            root.render(<RouteFocus />);
        });

        expect(dom.focus).not.toHaveBeenCalled();
        expect(document.activeElement).not.toBe(dom.main);
    });

    it('does not focus #main on initial mount under React.StrictMode (even though effects run twice)', () => {
        let mountEffects = 0;
        function StrictModeProbe() {
            useEffect(() => {
                mountEffects += 1;
            }, []);
            return null;
        }

        act(() => {
            root.render(
                <StrictMode>
                    <StrictModeProbe />
                    <RouteFocus />
                </StrictMode>,
            );
        });

        expect(mountEffects).toBe(2);
        expect(dom.focus).not.toHaveBeenCalled();
        expect(document.activeElement).not.toBe(dom.main);
    });

    it('moves focus to #main after the pathname changes (including under React.StrictMode)', () => {
        act(() => {
            root.render(
                <StrictMode>
                    <RouteFocus />
                </StrictMode>,
            );
        });
        expect(dom.focus).not.toHaveBeenCalled();

        currentPathname = '/ar/careers/senior-auditor';
        act(() => {
            root.render(
                <StrictMode>
                    <RouteFocus />
                </StrictMode>,
            );
        });

        expect(dom.focus).toHaveBeenCalledTimes(1);
        expect(dom.focus).toHaveBeenCalledWith({ preventScroll: true });
        expect(document.activeElement).toBe(dom.main);

        // Re-rendering on the same pathname must not re-focus.
        act(() => {
            root.render(
                <StrictMode>
                    <RouteFocus />
                </StrictMode>,
            );
        });
        expect(dom.focus).toHaveBeenCalledTimes(1);
    });
});
