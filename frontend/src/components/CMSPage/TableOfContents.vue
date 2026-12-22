<template>
    <div class="grad-toc__container" v-if="containers.length > 1">
        <a
            v-for="(c, i) in containers"
            :class="[i == currentId ? 'grad-toc--active' : '']"
            :key="i"
            :href="`#${containerID(c)}`"
            @click="onLinkClicked($event, containerID(c))"
        >
            {{c.heading}}
        </a>
    </div>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type { Container } from '@/services/page';
import { headingToID } from '@/services/headingToID';

const props = withDefaults(defineProps<{ containers?: Container[] }>(), {
    containers: () => []
});

const route = useRoute();
const router = useRouter();

const currentId = ref(-1);
const offset = -120;

function containerID (container: Container): string {
    return headingToID(container.heading);
}

function scrollTo (id: string) {
    const el = document.getElementById(id);
    if (el === null) return;

    const { top } = el.getBoundingClientRect();
    const offsetPosition = top + offset + window.scrollY;

    window.scrollTo({ top: offsetPosition, behavior: 'smooth' });
}

function onLinkClicked (event: MouseEvent, id: string) {
    event.preventDefault();

    const hash = `#${id}`.toLowerCase();
    if (route.hash.toLowerCase() !== hash) router.push({ hash });

    scrollTo(id);
}

/**
 * Find the first container which is completely shown and sets it's id as currentId
 */
function updateCurrentContainer () {
    // itereate all containers and find the one first one which is more than 50px from top of screen
    for (let index = 0; index < props.containers.length; index++) {
        const container = document.getElementById(headingToID(props.containers[index].heading));
        if (container) {
            const top = container.getBoundingClientRect().top;

            if (top > 50) {
                currentId.value = index;
                return;
            }
        }
    }
}

window.addEventListener('scroll', updateCurrentContainer);
onBeforeUnmount(() => window.removeEventListener('scroll', updateCurrentContainer));

nextTick(() => {
    if (route.hash.length > 0) {
        scrollTo(route.hash.substring(1));
    } else {
        updateCurrentContainer();
    }
});
</script>

<style lang="scss" scoped>
@import "@/assets/color-macros.scss";
.grad-toc {

    &__container {
        position: -webkit-sticky;
        position: sticky;
        top: 9rem;
        transition: top .25s ease-in-out;

        > a + a {
            margin-top: .5rem;
        }

        > a {
            display: block;
            // only as wide as the text, not as the whole column next to the content
            width: fit-content;
            cursor: pointer;
        }
    }

    &--active {
        font-weight: bold;
        color: $text-color-primary !important;
    }
}
</style>

<style lang="scss">
body.grad-nav-collapsed .grad-toc__container {
    top: 9rem - 4.5rem; // 4.5rem = navbar height
}
</style>
