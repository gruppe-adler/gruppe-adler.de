import type { App, Directive } from 'vue';
import lozad from 'lozad';

const lazyImg: Directive<HTMLElement> = {
    mounted (el) {
        const observer = lozad(el);
        window.requestAnimationFrame(() => {
            observer.observe();
        });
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
