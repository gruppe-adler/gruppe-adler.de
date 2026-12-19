<template>
    <Content>
        <ActionButtons v-if="isLoggedIn">
            <ActionButton icon="edit" tooltip="Galerie bearbeiten" @click="$router.push(`/edit${GALLERY_PATH}`)" />
        </ActionButtons>
        <Error v-if="loadingError && items.length === 0">
            Scheint so als ob beim Laden der Galerie etwas schief gelaufen ist.<br />Versuche es in ein paar Sekunden erneut!
        </Error>
        <Loader v-else-if="items.length === 0 && hasMore" />
        <Container v-else-if="items.length === 0">Hier gibt es noch keine Bilder.</Container>
        <template v-else>
            <GalleryGrid>
                <GalleryTile v-for="(item, i) in items" :key="item.id" :item="item" @open="openIndex = i" />
            </GalleryGrid>
            <div v-if="hasMore" ref="end" class="grad-gallery-end" role="status">
                <template v-if="loadingError">
                    Weitere Bilder konnten nicht geladen werden.
                    <button @click="loadMore">Erneut versuchen</button>
                </template>
                <template v-else>Lade weitere Bilder...</template>
            </div>
        </template>
        <GalleryLightbox
            v-if="openIndex !== null"
            :item="items[openIndex]"
            :has-previous="openIndex > 0"
            :has-next="openIndex < items.length - 1"
            @previous="openIndex--"
            @next="openIndex++"
            @close="openIndex = null"
        />
    </Content>
</template>

<script setup lang="ts">
import { defineAsyncComponent, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue';
import { useHead } from '@unhead/vue';

import GalleryGrid from '@/components/Gallery/GalleryGrid.vue';
import GalleryTile from '@/components/Gallery/GalleryTile.vue';
import GalleryLightbox from '@/components/Gallery/GalleryLightbox.vue';

import { GALLERY_PAGE_SIZE, GALLERY_PATH, type GalleryItem, loadGalleryPage } from '@/services/gallery';
import { isLoggedIn } from '@/services/user';

// only needed for logged in users, so not part of the main bundle
const ActionButtons = defineAsyncComponent(() => import('@/components/ActionButtons.vue'));
const ActionButton = defineAsyncComponent(() => import('@/components/ActionButton.vue'));

const items = ref<GalleryItem[]>([]);
const hasMore = ref(true);
const loading = ref(false);
const loadingError = ref(false);
const openIndex = ref<number | null>(null);

async function loadMore () {
    if (loading.value || !hasMore.value) return;

    loading.value = true;
    loadingError.value = false;
    try {
        const page = await loadGalleryPage(items.value.at(-1));
        items.value.push(...page);
        hasMore.value = page.length === GALLERY_PAGE_SIZE;
    } catch (err) {
        console.error(err);
        loadingError.value = true;
    } finally {
        loading.value = false;
    }
}

loadMore();

const end = useTemplateRef<HTMLElement>('end');

// starts loading before the end is visible, so usually nobody has to wait
const observer = new IntersectionObserver(entries => {
    // after an error only the button tries again, otherwise it would repeat endlessly
    if (entries.at(-1)?.isIntersecting && !loadingError.value) loadMore();
}, { rootMargin: '0px 0px 1000px' });

// The observer only reports changes, but the end can still be in range after loading a page. Observing it anew always reports it.
watch([end, () => items.value.length], () => {
    observer.disconnect();
    if (end.value !== null) observer.observe(end.value);
}, { flush: 'post' });

onBeforeUnmount(() => observer.disconnect());

// the page doesn't scroll while the enlarged view is open, so load the following items before its last one is reached
watch(openIndex, index => {
    if (index !== null && index >= items.value.length - 3) loadMore();
});

useHead({
    title: 'Eindrücke - Gruppe Adler',
    meta: [
        { name: 'description', content: 'Bilder und Videos aus den Arma Missionen der Gruppe Adler: Eindrücke von unseren Milsim Coop und taktischen TvT Abenden.' }
    ]
});
</script>

<style lang="scss" scoped>
.grad-gallery-end {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1rem;
    padding-top: 2rem;
}
</style>
