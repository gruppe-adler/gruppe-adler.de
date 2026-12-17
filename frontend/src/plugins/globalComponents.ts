import type { App } from 'vue';

import ErrorVue from '@/components/Error.vue';
import LoaderVue from '@/components/Loader.vue';
import ContentVue from '@/components/Content.vue';
import ContainerVue from '@/components/Container.vue';

export default function globalComponents (app: App): void {
    app.component('Error', ErrorVue);
    app.component('Loader', LoaderVue);
    app.component('Content', ContentVue);
    app.component('Container', ContainerVue);
}

declare module 'vue' {
    export interface GlobalComponents {
        Error: typeof ErrorVue;
        Loader: typeof LoaderVue;
        Content: typeof ContentVue;
        Container: typeof ContainerVue;
    }
}
