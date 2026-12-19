<template>
    <div
        :class="['grad-gallery-upload', { 'grad-gallery-upload--dragging': dragging }]"
        @dragover.prevent="dragging = !loading"
        @dragleave.self="dragging = false"
        @drop.prevent="onDrop"
    >
        <div v-if="loading" class="grad-gallery-upload__loading" role="status">{{ loadingText }}</div>
        <div v-else class="grad-gallery-upload__area">
            <button type="button" class="grad-gallery-upload__file" @click="fileInput?.click()">Bild hierher ziehen oder auswählen</button>
            <span>oder</span>
            <form @submit.prevent="$emit('video', url)">
                <input v-model="url" type="text" inputmode="url" placeholder="Youtube URL eingeben" aria-label="Youtube URL" />
                <button v-if="url.trim().length > 0" type="submit">Fertig</button>
            </form>
            <input ref="file_input" type="file" multiple hidden :accept="GALLERY_IMAGE_TYPES.join(', ')" @change="onSelect" />
        </div>
    </div>
</template>

<script setup lang="ts">
import { ref, useTemplateRef } from 'vue';
import { GALLERY_IMAGE_TYPES } from '@/services/gallery';

const props = withDefaults(defineProps<{ loading?: boolean; loadingText?: string }>(), { loading: false, loadingText: 'Lade hoch...' });
const emit = defineEmits<{ images: [files: File[]]; video: [url: string] }>();

const url = ref('');
const dragging = ref(false);
const fileInput = useTemplateRef<HTMLInputElement>('file_input');

function onDrop (event: DragEvent) {
    dragging.value = false;
    if (props.loading) return;

    const files = Array.from(event.dataTransfer?.files ?? []);
    if (files.length > 0) emit('images', files);
}

function onSelect () {
    const files = Array.from(fileInput.value?.files ?? []);
    if (files.length > 0) emit('images', files);
}
</script>

<style lang="scss" scoped>
@import "@/assets/color-macros.scss";

.grad-gallery-upload {
    box-sizing: border-box;
    width: 100%;
    aspect-ratio: 16 / 9;
    padding: 2rem;
    margin-bottom: 1.25rem;
    display: flex;
    align-items: center;
    background-color: #C4C4C4;
    color: rgba(black, .7);
    font-weight: bold;
    z-index: 1;
    box-shadow: 0 .25rem 3.75rem $container-shadow, 0 .125rem 1.25rem $container-shadow;

    @media (prefers-color-scheme: dark) {
        background-color: #444;
        color: rgba(white, .8);
    }

    &__area {
        box-sizing: border-box;
        width: 100%;
        height: 100%;
        padding: 1rem;
        border: .15rem dashed currentColor;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 1.5rem;
    }

    &--dragging &__area {
        border-color: #D18D1F;
        background-color: rgba(#D18D1F, .2);
    }

    &__file {
        color: inherit;
    }

    form {
        box-sizing: border-box;
        display: flex;
        width: 100%;
        max-width: 32rem;
        padding: .25rem;
        border-radius: .25rem;
        background-color: rgba(white, .5);

        @media (prefers-color-scheme: dark) {
            background-color: rgba(black, .3);
        }

        > input {
            flex-grow: 1;
            min-width: 0;
            height: 2.5rem;
            border: none;
            outline: none;
            background: none;
            color: inherit;
            font: inherit;
            text-align: center;

            &::placeholder {
                color: inherit;
                opacity: .7;
            }
        }

        > button {
            border-radius: .25rem;
            background-color: $action-color;
            color: white;
        }
    }

    &__loading {
        position: relative;
        overflow: hidden;
        width: 100%;
        padding: 1rem 0;
        text-align: center;
        color: white;
        background-color: rgba(#D18D1F, .5);
        border-radius: .25rem;
        z-index: 0;

        &::before {
            content: '';
            position: absolute;
            z-index: -1;
            inset: 0;
            width: 50%;
            background-color: #D18D1F;
            animation: grad-gallery-upload 1.5s infinite alternate ease-in-out;
        }
    }
}

@keyframes grad-gallery-upload {
    from { transform: translateX(-20%); }
    to { transform: translateX(120%); }
}
</style>
