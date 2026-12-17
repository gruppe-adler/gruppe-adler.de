<template>
    <grad-navbar
        @gradpathchanged="onPathChanged"
        :active-path="route.path"
        :nav-style="navCollapsed ? 'transition: transform .25s ease-in-out; transform: translateY(-100%);' : 'transition: transform .25s ease-in-out;'"
    ></grad-navbar>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { GradNavbar, GradPathChangedEvent } from '@gruppe-adler/navbar-component';

if (!customElements.get('grad-navbar')) customElements.define('grad-navbar', GradNavbar);

let lastPath = '';

const route = useRoute();
const router = useRouter();

let lastScrollY = 0; // for hiding nav bar when scrolling
const navCollapsed = ref(false); // for hiding nav bar when scrolling

function onPathChanged (event: GradPathChangedEvent) {
    if (event.gradPath !== lastPath && event.gradPath !== route.path) {
        lastPath = event.gradPath;
        router.push(event.gradPath);
    }

    event.preventDefault();
}

/**
 * @description Window scroll handler callback. Hides navbar when user is scrolled down
 * @author DerZade
 */
function handleScroll () {
    if (window.scrollY > lastScrollY) {
        // user scrolled down
        if (window.scrollY > 80) {
            navCollapsed.value = true;
            document.body.classList.add('grad-nav-collapsed');
        }
    } else {
        // user scrolled up
        navCollapsed.value = false;
        document.body.classList.remove('grad-nav-collapsed');
    }
    lastScrollY = window.scrollY;
}

window.addEventListener('scroll', handleScroll);
onBeforeUnmount(() => window.removeEventListener('scroll', handleScroll));
</script>
<style lang="scss" scoped>
body.grad-nav-collapsed grad-navbar {
    background-color: red;
}
</style>
