<template>
    <div class="grad-tooltip" @mouseenter="shown = true;" @mouseleave="shown = false;">
        <slot/>
        <span ref="tooltip" v-if="shown && text.length > 0" class="grad-tooltip__text">{{text}}</span>
    </div>
</template>

<script setup lang="ts">
import { nextTick, ref, useTemplateRef, watch } from 'vue';

withDefaults(defineProps<{ text?: string }>(), { text: '' });

const shown = ref(false);
const tooltip = useTemplateRef<HTMLSpanElement>('tooltip');

/**
 * @description Adjusts position of tooltip to make sure it doesn't clip over the left side of the screen
 * @author DerZade
 */
async function fixClipping () {
    if (!shown.value) return;

    // try again on the next tick if the text field wrapper isn't rendered atm
    if (!tooltip.value) {
        await nextTick();
        if (!tooltip.value) return;
    }

    // find offset from left screen border
    const div = tooltip.value;
    const left = div.getBoundingClientRect().left;

    // make sure the wrapper is a minimum 8px away of the left screen border
    if (left > 8) {
        div.style.marginLeft = '';
    } else {
        const prevMargin = div.style.marginLeft ? Number.parseFloat(div.style.marginLeft) : 0;

        div.style.marginLeft = `${prevMargin + 8 - left}px`;
    }
}

watch(shown, fixClipping);
</script>

<style lang="scss" scoped>
.grad-tooltip {
    position: relative;
    display: flex;
    justify-content: center;
    font-family: 'Source Sans 3', sans-serif;
    text-transform: none;

    &__text {
        color: white;
        white-space: nowrap;
        background-color: rgba(black, 0.8);
        padding: .5rem;
        border-radius: .25rem;
        position: absolute;
        font-size: 1rem;
        font-weight: bold;
        top: 0;
        letter-spacing: 0.08em;
        transform: translateY( calc(-100% - .25rem) );
        z-index: 2;
    }
}
</style>
