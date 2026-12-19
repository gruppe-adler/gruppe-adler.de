import type { App, Directive } from 'vue';
import lozad from 'lozad';

function loadWhenVisible (el: HTMLElement): void {
    const observer = lozad(el);
    window.requestAnimationFrame(() => {
        observer.observe();
    });
}

const lazyImg: Directive<HTMLElement> = {
    mounted: loadWhenVisible,
    updated (el, _binding, vnode, prevVnode) {
        if (vnode.props?.['data-src'] === prevVnode.props?.['data-src']) return;

        // lozad skips elements it has already loaded, so the new source would never be shown
        el.removeAttribute('data-loaded');
        loadWhenVisible(el);
    }
};

export default function globalDirectives (app: App): void {
    app.directive('lazy-img', lazyImg);
}

declare module 'vue' {
    export interface GlobalDirectives {
        vLazyImg: typeof lazyImg;
    }
}
