<template>
    <div id="app">
        <TheNavbar />
        <TheHeader />
        <router-view/>
        <TheFooter />
    </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue';
import TheNavbar from '@/components/TheNavbar.vue';
import TheHeader from '@/components/TheHeader.vue';
import TheFooter from '@/components/TheFooter.vue';

function makeOverscrollPretty () {
    let animFrame: number | undefined;
    let isTop = true;

    const updateColor = () => {
        if (animFrame !== undefined) window.cancelAnimationFrame(animFrame);
        const color = isTop ? '#000000' : '';

        animFrame = window.requestAnimationFrame(() => {
            document.body.style.backgroundColor = color;
            document.documentElement.style.backgroundColor = color;
        });
    };

    updateColor();

    document.addEventListener('scroll', () => {
        const top = (window.scrollY < 600);

        if (top === isTop) return;

        isTop = top;
        updateColor();
    });
}

onMounted(makeOverscrollPretty);
</script>

<style lang="scss">
@import '@/assets/global.scss';

// make the page min height 100vh
#app > .grad-header + *  {
    min-height: calc(100vh - 25rem);
}
</style>
