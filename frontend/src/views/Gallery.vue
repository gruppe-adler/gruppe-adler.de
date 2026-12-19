<template>
    <Content>
        <ActionButtons v-if="isLoggedIn">
            <ActionButton icon="edit" tooltip="Galerie bearbeiten" @click="$router.push(`/edit${GALLERY_PATH}`)" />
        </ActionButtons>
        <Error v-if="loadingError">
            Scheint so als ob beim Laden der Galerie etwas schief gelaufen ist.<br />Versuche es in ein paar Sekunden erneut!
        </Error>
        <Loader v-else-if="items === null" />
        <Container v-else-if="items.length === 0">Hier gibt es noch keine Bilder.</Container>
        <GalleryGrid v-else>
            <GalleryTile v-for="(item, i) in items" :key="item.id" :item="item" @open="openIndex = i" />
        </GalleryGrid>
        <GalleryLightbox
            v-if="items !== null && openIndex !== null"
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
import { defineAsyncComponent, ref } from 'vue';
import { useHead } from '@unhead/vue';

import GalleryGrid from '@/components/Gallery/GalleryGrid.vue';
import GalleryTile from '@/components/Gallery/GalleryTile.vue';
import GalleryLightbox from '@/components/Gallery/GalleryLightbox.vue';

import { GALLERY_PATH, type GalleryItem, loadGallery } from '@/services/gallery';
import { isLoggedIn } from '@/services/user';

// only needed for logged in users, so not part of the main bundle
const ActionButtons = defineAsyncComponent(() => import('@/components/ActionButtons.vue'));
const ActionButton = defineAsyncComponent(() => import('@/components/ActionButton.vue'));

const items = ref<GalleryItem[] | null>(null);
const loadingError = ref(false);
const openIndex = ref<number | null>(null);

loadGallery().then(
    result => { items.value = result; },
    err => {
        console.error(err);
        loadingError.value = true;
    }
);

useHead({
    title: 'Eindrücke - Gruppe Adler',
    meta: [
        { name: 'description', content: 'Bilder und Videos aus den Arma Missionen der Gruppe Adler: Eindrücke von unseren Milsim Coop und taktischen TvT Abenden.' }
    ]
});
</script>
