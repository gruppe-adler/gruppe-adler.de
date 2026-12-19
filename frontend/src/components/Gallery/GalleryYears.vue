<template>
    <nav :class="['grad-gallery-years', { 'grad-gallery-years--vertical': vertical }]" aria-label="Jahre">
        <!-- plain links instead of smooth scrolling, which would load all images on the way -->
        <a
            v-for="heading in headings"
            :key="heading"
            :href="`#${headingToID(heading)}`"
            :aria-current="heading === current ? 'true' : undefined"
        >
            {{ heading }}
        </a>
    </nav>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { headingToID } from '@/services/headingToID';

const props = defineProps<{ headings: string[]; vertical?: boolean }>();

const current = ref<string | null>(null);

/** The current year is the last one whose heading has reached the upper part of the window */
function updateCurrent () {
    const reached = props.headings.filter(heading => {
        const top = document.getElementById(headingToID(heading))?.getBoundingClientRect().top;
        return top !== undefined && top < 200;
    });
    current.value = reached.at(-1) ?? props.headings[0] ?? null;
}

onMounted(() => {
    updateCurrent();
    window.addEventListener('scroll', updateCurrent, { passive: true });
});
onBeforeUnmount(() => window.removeEventListener('scroll', updateCurrent));
</script>

<style lang="scss" scoped>
@import "@/assets/color-macros.scss";

.grad-gallery-years {
    display: flex;
    flex-wrap: wrap;
    gap: .5rem 1.25rem;

    &--vertical {
        flex-direction: column;
        position: sticky;
        top: 9rem;
        transition: top .25s ease-in-out;

        > [aria-current] {
            font-weight: bold;
            color: $text-color-primary;
        }
    }
}
</style>

<style lang="scss">
body.grad-nav-collapsed .grad-gallery-years--vertical {
    top: 9rem - 4.5rem; // 4.5rem = navbar height
}
</style>
