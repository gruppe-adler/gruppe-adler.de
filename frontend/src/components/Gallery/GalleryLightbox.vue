<template>
    <dialog ref="dialog" class="grad-gallery-lightbox" :aria-label="item.title || 'Galerie'" @close="$emit('close')" @click.self="dialog?.close()">
        <!-- the buttons come first, so the dialog focuses them instead of the video, which would get all key presses -->
        <button class="grad-gallery-lightbox__close" aria-label="Schließen" @click="dialog?.close()">
            <i class="material-icons" aria-hidden="true">close</i>
        </button>
        <button v-if="hasPrevious" class="grad-gallery-lightbox__previous" aria-label="Vorheriges" aria-keyshortcuts="ArrowLeft" @click="$emit('previous')">
            <i class="material-icons" aria-hidden="true">chevron_left</i>
        </button>
        <button v-if="hasNext" class="grad-gallery-lightbox__next" aria-label="Nächstes" aria-keyshortcuts="ArrowRight" @click="$emit('next')">
            <i class="material-icons" aria-hidden="true">chevron_right</i>
        </button>
        <!-- new elements for every item: a changed iframe would add an entry to the browser history, a changed image would show the old one while loading -->
        <iframe
            v-if="item.youtubeId !== null"
            :key="`video-${item.id}`"
            :src="`https://www.youtube-nocookie.com/embed/${item.youtubeId}?autoplay=1`"
            :title="item.title || 'YouTube Video'"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            referrerpolicy="strict-origin-when-cross-origin"
            allowfullscreen
        ></iframe>
        <img v-else :key="`image-${item.id}`" :src="imageUrl(item)" :width="item.width" :height="item.height" :alt="item.title" />
        <div v-if="item.title || item.author" class="grad-gallery-lightbox__caption">
            {{ item.title }} <span>{{ item.author }}</span>
        </div>
    </dialog>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue';
import { type GalleryItem, imageUrl } from '@/services/gallery';

const props = defineProps<{ item: GalleryItem; hasPrevious: boolean; hasNext: boolean }>();
const emit = defineEmits<{ close: []; previous: []; next: [] }>();

const dialog = useTemplateRef<HTMLDialogElement>('dialog');

// a modal dialog is above everything else, traps the focus and closes on escape
onMounted(() => dialog.value?.showModal());

function onKeydown (event: KeyboardEvent) {
    // e.g. Alt + left goes back in the browser
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

    if (event.key === 'ArrowLeft' && props.hasPrevious) emit('previous');
    if (event.key === 'ArrowRight' && props.hasNext) emit('next');
}

// not on the dialog, because it loses the focus when the focused button disappears at the first or last item
onMounted(() => document.addEventListener('keydown', onKeydown));
onBeforeUnmount(() => document.removeEventListener('keydown', onKeydown));
</script>

<style lang="scss" scoped>
.grad-gallery-lightbox {
    border: none;
    padding: 0;
    background: none;
    color: white;
    max-width: 95vw;
    max-height: 95vh;
    overflow: visible;

    &::backdrop {
        background-color: rgba(black, .9);
    }

    > img {
        display: block;
        width: auto;
        height: auto;
        max-width: 95vw;
        max-height: 88vh;
    }

    > iframe {
        display: block;
        border: none;
        width: min(95vw, 88vh * 16 / 9);
        aspect-ratio: 16 / 9;
    }

    &__caption {
        padding-top: .75rem;
        font-weight: bold;

        > span {
            opacity: .6;
        }
    }

    &__close,
    &__previous,
    &__next {
        position: fixed;
        z-index: 1;
        width: 2.5rem;
        padding: 0;
        color: white;
        background-color: rgba(black, .6);
    }

    &__close {
        top: 1rem;
        right: 1rem;
    }

    &__previous,
    &__next {
        top: 50%;
        transform: translateY(-50%);
    }

    &__previous { left: 1rem; }
    &__next { right: 1rem; }
}
</style>
