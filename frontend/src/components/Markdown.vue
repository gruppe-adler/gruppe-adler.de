<template>
    <div ref="root" v-html="renderedHTML"></div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUpdated, useTemplateRef } from 'vue';
import { useRouter } from 'vue-router';
import { marked, Renderer } from 'marked';

const renderer = new Renderer();

renderer.link = function (href, title, text) {
    let external = false;

    if (href !== null) {
        try {
            const url = new URL(href, window.location.origin);
            external = (url.host !== window.location.host);
        } catch (err) {
            external = false;
        }
    }

    const titleStr = title === null ? '' : ` title="${title}"`;

    if (external) {
        return `<a target="_blank" rel="noreferrer" href="${href}"${titleStr}>${text}</a>`;
    } else {
        return `<a data-grad-internal-link href="${href}"${titleStr}>${text}</a>`;
    }
};

const props = defineProps<{ md: string }>();

const router = useRouter();
const root = useTemplateRef<HTMLDivElement>('root');

const renderedHTML = computed(() => marked(props.md, { renderer }) as string);

/**
 * Called every time component is rendered.
 * Adds click event listener to all internal links (linking to page of gruppe-adler.de),
 * to makes sure we use vue router instead of a complete page reload.
 */
function registerRouterEventHandlerToInternalLinks () {
    if (!root.value) return;

    const internalLinks = root.value.querySelectorAll('[data-grad-internal-link]');

    for (const link of Array.from(internalLinks)) {
        link.removeAttribute('data-grad-internal-link');

        const href = link.getAttribute('href');
        if (href === null) continue;

        const url = new URL(href, window.location.origin);
        const path = `${url.pathname}${url.search}`;

        link.addEventListener('click', e => { e.preventDefault(); router.push(path); });
    }
}

onMounted(registerRouterEventHandlerToInternalLinks);
onUpdated(registerRouterEventHandlerToInternalLinks);
</script>
