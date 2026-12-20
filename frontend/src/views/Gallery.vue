<template>
    <Content>
        <ActionButtons v-if="isLoggedIn">
            <ActionButton icon="edit" tooltip="Galerie bearbeiten" @click="$router.push(`/edit${GALLERY_PATH}`)" />
        </ActionButtons>
        <template v-if="years.length > 1" v-slot:left>
            <GalleryYears :years="years" vertical />
        </template>
        <Error v-if="loadingError">
            Scheint so als ob beim Laden der Galerie etwas schief gelaufen ist.<br />Versuche es in ein paar Sekunden erneut!
        </Error>
        <Loader v-else-if="items === null" />
        <Container v-else-if="items.length === 0">Hier gibt es noch keine Bilder.</Container>
        <template v-else>
            <!-- replaces the links on the left, which are hidden on small screens -->
            <Container v-if="years.length > 1" class="grad-gallery-jump">
                <GalleryYears :years="years" />
            </Container>
            <section
                v-for="(year, i) in years"
                :id="headingToID(year.heading)"
                :key="year.heading"
                :class="['grad-gallery-year', { 'grad-gallery-year--first': i === 0 }]"
            >
                <Container>
                    <template v-slot:header><h2>{{ year.heading }}</h2></template>
                </Container>
                <div
                    v-for="month in year.months"
                    :id="month.heading === null ? undefined : monthID(year, month)"
                    :key="month.heading ?? ''"
                    class="grad-gallery-month"
                >
                    <h3 v-if="month.heading !== null">{{ month.heading }}</h3>
                    <GalleryGrid>
                        <GalleryTile v-for="item in month.items" :key="item.id" :item="item" @open="openIndex = shownItems.indexOf(item)" />
                    </GalleryGrid>
                </div>
            </section>
        </template>
        <GalleryLightbox
            v-if="openIndex !== null"
            :item="shownItems[openIndex]"
            :has-previous="openIndex > 0"
            :has-next="openIndex < shownItems.length - 1"
            @previous="openIndex--"
            @next="openIndex++"
            @close="openIndex = null"
        />
    </Content>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, ref } from 'vue';
import { useRoute } from 'vue-router';
import { useHead } from '@unhead/vue';

import GalleryGrid from '@/components/Gallery/GalleryGrid.vue';
import GalleryTile from '@/components/Gallery/GalleryTile.vue';
import GalleryLightbox from '@/components/Gallery/GalleryLightbox.vue';
import GalleryYears from '@/components/Gallery/GalleryYears.vue';

import { GALLERY_PATH, type GalleryItem, groupByYear, loadGallery, monthID } from '@/services/gallery';
import { headingToID } from '@/services/headingToID';
import { isLoggedIn } from '@/services/user';

// only needed for logged in users, so not part of the main bundle
const ActionButtons = defineAsyncComponent(() => import('@/components/ActionButtons.vue'));
const ActionButton = defineAsyncComponent(() => import('@/components/ActionButton.vue'));

const items = ref<GalleryItem[] | null>(null);
const loadingError = ref(false);
const openIndex = ref<number | null>(null);

const years = computed(() => groupByYear(items.value ?? []));
/** In the order of the page, which differs from the one of the API for items without a known month */
const shownItems = computed(() => years.value.flatMap(year => year.months.flatMap(month => month.items)));

const route = useRoute();

loadGallery().then(
    async result => {
        items.value = result;

        // the browser can't do this itself, because the years and months don't exist yet when the page opens
        await nextTick();
        document.getElementById(route.hash.substring(1))?.scrollIntoView();
    },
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

<style lang="scss" scoped>
@import "@/assets/color-macros.scss";

.grad-gallery-year {
    width: 100%;
    scroll-margin-top: 7.5rem; // height of the fixed navbar

    & + & {
        margin-top: 2.5rem;
    }

    h2 {
        margin: 0;
        font-size: inherit;
        font-weight: inherit;
    }

    > .grad-container {
        margin-bottom: 1.25rem;

        @media (max-width: 600px) {
            margin-bottom: .5rem;
        }
    }
}

// the header image reaches 6.5rem into the page and would cover the first month, so it starts below the image
.grad-gallery-year--first > .grad-container {
    margin-bottom: 3.25rem;
}

// the jump links are above the first year, so it is already below the image
@media (max-width: 1180px) {
    .grad-gallery-jump + .grad-gallery-year--first > .grad-container {
        margin-bottom: 1.25rem;
    }
}
@media (max-width: 600px) {
    .grad-gallery-jump + .grad-gallery-year--first > .grad-container {
        margin-bottom: .5rem;
    }
}

.grad-gallery-month {
    scroll-margin-top: 7.5rem; // height of the fixed navbar

    & + & {
        margin-top: 1.75rem;
    }

    h3 {
        margin: 0 0 .75rem;
        color: $text-color-secondary;
        font-family: 'Oswald', sans-serif;
        font-size: 1.125rem;
        font-weight: normal;
        text-transform: uppercase;
    }
}

.grad-gallery-jump {
    display: none;
    margin-bottom: 1.25rem;

    // the same width at which Content hides its left side
    @media (max-width: 1180px) {
        display: inline-block;
    }
}
</style>
