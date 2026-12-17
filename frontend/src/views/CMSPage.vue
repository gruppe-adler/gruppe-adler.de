<template>
    <Content v-if="page">
        <ActionButtons v-if="isLoggedIn">
            <ActionButton icon="edit" tooltip="Seite bearbeiten" @click="$router.push(`/edit${$route.path}`)" />
        </ActionButtons>
        <template v-if="page.toc" v-slot:left>
            <TableOfContents :containers="page.containers" />
        </template>
        <Container
            v-for="c in page.containers"
            :key="c.id"
            :id="containerID(c)"
            :headerColor="c.headerColor"
        >
            <template v-slot:header v-if="c.heading">
                <h1 style="font-size: inherit; font-weight: inherit;">{{c.heading}}</h1>
                <img
                    v-if="c.headerImage !== null"
                    v-lazy-img
                    class="grad-container__header-image"
                    alt=""
                    aria-hidden="true"
                    :data-src="c.headerImage"
                />
            </template>
            <template v-slot:image  v-if="c.pinnedImage !== null">
                <img v-lazy-img :data-src="c.pinnedImage" alt="">
            </template>
            <template v-if="c.content">
                <Markdown :md="c.content" />
            </template>
            <template v-slot:footer v-if="c.footer">
                <Markdown :md="c.footer" />
            </template>
        </Container>
    </Content>
    <Content v-else>
        <!-- If page is still null -->
        <Error v-if="loadingError">
            Scheint so als ob beim Laden der Seite etwas schief gelaufen ist.<br />Versuche es in ein paar Sekunden erneut!
        </Error>
        <Error v-else-if="pageNotFound" type="404">
            <ActionButtons v-if="isLoggedIn">
                <ActionButton icon="edit" tooltip="Seite bearbeiten" @click="$router.push(`/edit${$route.path}`)" />
            </ActionButtons>
            <h3>Leider ausgeflogen.</h3>
            <div class="subline">Seite existiert nicht.</div><br/>
            <router-link to="/">
                <button class="grad-back">Zurück zum Anfang</button>
            </router-link>
        </Error>
        <Loader v-else />
    </Content>
</template>
<script setup lang="ts">
import { computed, defineAsyncComponent, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useHead } from '@unhead/vue';

import TableOfContents from '@/components/CMSPage/TableOfContents.vue';
import Markdown from '@/components/Markdown.vue';

import { type Page, loadPage, type Container } from '@/services/page';
import { headingToID } from '@/services/headingToID';
import { isLoggedIn } from '@/services/user';
import ResponseError from '@/services/utils/ResponseError';

// only needed for logged in users, so not part of the main bundle
const ActionButtons = defineAsyncComponent(() => import('@/components/ActionButtons.vue'));
const ActionButton = defineAsyncComponent(() => import('@/components/ActionButton.vue'));

const route = useRoute();

const page = ref<Page | null>(null);
const loadingError = ref(false);
const pageNotFound = ref(false);

/**
 * @description Fetch new cms page data
 * @author DerZade
 */
async function fetchPageData () {
    page.value = null;
    loadingError.value = false;
    pageNotFound.value = false;

    try {
        page.value = await loadPage(route.path);
    } catch (err) {
        if (ResponseError.is(err)) {
            if (err.response.status === 404) {
                pageNotFound.value = true;
                return;
            }
        }

        console.error(err);
        loadingError.value = true;
    }
}

fetchPageData();
watch(() => route.path, fetchPageData);

function containerID (container: Container): string {
    return headingToID(container.heading);
}

useHead(computed(() => {
    const titleTemplate = '%s - Gruppe Adler';

    if (pageNotFound.value) return { titleTemplate, title: 'Seite nicht gefunden' };
    if (page.value === null) return {};

    const meta: Array<{ name: string; content: string }> = [];

    if (page.value.description.length > 0) {
        meta.push({
            name: 'description',
            content: page.value.description
        });
    }

    let title: string | undefined;
    if (page.value.title.length > 0) {
        title = page.value.title;
    } else if (page.value.containers.length === 1) {
        title = page.value.containers[0].heading;
    }

    return { titleTemplate, title, meta };
}));
</script>
