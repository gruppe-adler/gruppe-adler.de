<template>
    <figure :class="['grad-gallery-tile', `grad-gallery-tile--${item.size}`]">
        <!-- loading has to be before src: Vue sets the attributes in this order, and Safari would load all images immediately -->
        <img
            loading="lazy"
            :src="imageUrl(item, 960)"
            :srcset="imageSrcset(item)"
            :sizes="sizes"
            :alt="item.title"
        />
        <slot>
            <span v-if="item.youtubeId !== null" class="grad-gallery-tile__play">
                <i class="material-icons" aria-hidden="true">play_arrow</i>
            </span>
            <figcaption v-if="item.title || item.author" class="grad-gallery-tile__caption">
                <span class="grad-gallery-tile__title">{{ item.title }}</span>
                <span class="grad-gallery-tile__author">{{ item.author }}</span>
            </figcaption>
            <button class="grad-gallery-tile__open" :aria-label="openLabel" @click="$emit('open')"></button>
        </slot>
    </figure>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { type GalleryItem, imageSrcset, imageUrl } from '@/services/gallery';

const props = defineProps<{ item: GalleryItem }>();
defineEmits<{ open: [] }>();

const sizes = computed(() => {
    const columns = { full: 1, half: 2, third: 3 }[props.item.size];
    return `(max-width: 800px) ${Math.round(100 / columns)}vw, ${Math.round(800 / columns)}px`;
});

const openLabel = computed(() => {
    const action = props.item.youtubeId === null ? 'Bild vergrößern' : 'Video abspielen';
    return props.item.title ? `${action}: ${props.item.title}` : action;
});
</script>

<style lang="scss" scoped>
@import "@/assets/color-macros.scss";

.grad-gallery-tile {
    position: relative;
    margin: 0;
    aspect-ratio: 16 / 9;
    background-color: #C4C4C4;
    color: white;
    min-width: 0;

    @media (prefers-color-scheme: dark) {
        background-color: #444;
    }

    &--full {
        grid-column: span 6;
        box-shadow: 0 .25rem 3.75rem $container-shadow, 0 .125rem 1.25rem $container-shadow;
    }
    &--half { grid-column: span 3; }
    &--third { grid-column: span 2; }

    > img {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: cover;
    }

    &__play {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        display: flex;
        padding: .75rem;
        border-radius: 50%;
        background-color: rgba(black, .6);
    }

    &__open {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        border-radius: 0;
        background: none;

        &:focus-visible {
            outline: .2rem solid $action-color;
        }
    }

    &__caption {
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        display: flex;
        gap: .5em;
        padding: 3rem 1.25rem 1rem;
        background: linear-gradient(0deg, rgba(black, .75), rgba(black, 0));
        font-weight: bold;
        white-space: nowrap;
    }

    &__title,
    &__author {
        overflow: hidden;
        text-overflow: ellipsis;
    }

    &__author {
        opacity: .6;
        flex-shrink: 2;
    }

    // smaller images only show their caption on hover, and never on mobile
    &--half &__caption,
    &--third &__caption {
        opacity: 0;
        transition: opacity .1s ease-in-out;
        padding-bottom: .75rem;
    }

    &--half:hover &__caption,
    &--third:hover &__caption,
    &--half:focus-within &__caption,
    &--third:focus-within &__caption {
        opacity: 1;
    }

    @media (max-width: 600px) {
        &--half &__caption,
        &--third &__caption {
            display: none;
        }
        &--third &__play {
            padding: .25rem;
        }
    }
}
</style>
