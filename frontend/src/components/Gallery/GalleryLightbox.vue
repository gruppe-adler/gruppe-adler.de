<template>
    <dialog ref="dialog" class="grad-gallery-lightbox" :aria-label="item.title || 'Galerie'" @close="$emit('close')" @click.self="dialog?.close()">
        <iframe
            v-if="item.youtubeId !== null"
            :src="`https://www.youtube-nocookie.com/embed/${item.youtubeId}?autoplay=1`"
            :title="item.title || 'YouTube Video'"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            referrerpolicy="strict-origin-when-cross-origin"
            allowfullscreen
        ></iframe>
        <img v-else :src="imageUrl(item)" :width="item.width" :height="item.height" :alt="item.title" />
        <div v-if="item.title || item.author" class="grad-gallery-lightbox__caption">
            {{ item.title }} <span>{{ item.author }}</span>
        </div>
        <button class="grad-gallery-lightbox__close" aria-label="Schließen" @click="dialog?.close()">
            <i class="material-icons" aria-hidden="true">close</i>
        </button>
    </dialog>
</template>

<script setup lang="ts">
import { onMounted, useTemplateRef } from 'vue';
import { type GalleryItem, imageUrl } from '@/services/gallery';

defineProps<{ item: GalleryItem }>();
defineEmits<{ close: [] }>();

const dialog = useTemplateRef<HTMLDialogElement>('dialog');

// a modal dialog is above everything else, traps the focus and closes on escape
onMounted(() => dialog.value?.showModal());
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

    &__close {
        position: fixed;
        top: 1rem;
        right: 1rem;
        width: 2.5rem;
        padding: 0;
        color: white;
        background-color: rgba(black, .6);
    }
}
</style>
