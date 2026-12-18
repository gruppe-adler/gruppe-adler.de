<template>
    <Content v-if="page">
        <ActionButtons>
            <ActionButton icon="add" tooltip="Container hinzufügen" @click="addContainer" />
        </ActionButtons>
        <Container>
            <form class="grad-edit-page__form">
                <label for="page-title">Titel</label>
                <input type="text" id="page-title" v-model="values.title" />
                <span>Kurzer Name wird im Browser Tab angezeigt. (Bitte ohne "- Gruppe Adler" angeben)</span>
                <label for="page-description">Beschreibung</label>
                <textarea id="page-description" type="text" v-model="values.description" rows="5" />
                <span>Für Google. Sollte min 100 Zeichen und max. 155 Zeichen lang sein.</span>
                <label for="page-priority">Priorität</label>
                <input type="number" max="1" min="0" step="0.1" id="page-title" v-model.number="values.priority" />
                <span>Priorität für sitemap.xml <a target="_blank" rel="noreferrer" href="https://www.sitemaps.org/protocol.html#prioritydef">(siehe hier)</a>. Standard ist 0.5 und sollte auch in den meisten Fällen so bleiben.</span>
                <input type="checkbox" id="page-toc" v-model="values.toc" />
                <label for="page-toc">Inhaltsverzeichnis anzeigen</label>
                <span>Ein Inhaltsverzeichnis wird nur bei Seiten mit mehreren Containern angezeigt.</span>
            </form>
            <div class="grad-edit-page__setting-actions">
                <ActionButton v-if="saveShown" icon="save" tooltip="Einstellungen speichern" color="#66AA66" @click="save" />
            </div>
        </Container>
        <EditContainer
            v-for="(c, i) in page.containers"
            :key="c.id"
            :id="`grad-container-${c.id}`"
            :container="c"
            :first="i === 0"
            :last="i === page.containers.length - 1"
            @save="saveContainer"
            @delete="deleteContainer"
            @move="moveContainer(i, $event)"
        />
        <Snackbar v-model="snackbar" :color="snackbarColor" />
    </Content>
    <Content v-else>
        <!-- If page is still null -->
        <Error v-if="loadingError">
            Scheint so als ob beim Laden der Seite etwas schief gelaufen ist.<br />Versuche es in ein paar Sekunden erneut!
        </Error>
        <Loader v-else />
    </Content>
</template>
<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useRoute } from 'vue-router';

import ActionButtons from '@/components/ActionButtons.vue';
import ActionButton from '@/components/ActionButton.vue';
import EditContainer from '@/components/EditPage/EditContainer.vue';
import Snackbar from '@/components/EditPage/Snackbar.vue';

import { type Page, type Container, loadPage, updatePage, createContainer, updateContainer, saveContainerOrder, createPage as createPageRequest, deleteContainer as deleteContainerRequest } from '@/services/page';
import ResponseError from '@/services/utils/ResponseError';

type PageSettings = Pick<Page, 'toc' | 'title' | 'description' | 'priority'>;

const route = useRoute();

const page = ref<Page | null>(null);
const loadingError = ref(false);
const newPage = ref(false);
const snackbar = ref('');
const snackbarColor = ref('#66AA66');
const values = ref<PageSettings>({
    toc: true,
    title: '',
    description: '',
    priority: 0.5
});

function showError (message: string, err: ResponseError) {
    snackbarColor.value = 'rgb(201, 17, 6)';
    snackbar.value = `${message} (${err.response.status} - ${err.response.statusText})`;
}

function showSuccess (message: string) {
    snackbarColor.value = '#66AA66';
    snackbar.value = message;
}

function addContainer () {
    if (page.value === null) return;
    const containers = page.value.containers;

    // generate random id for new container and make sure another container doesn't have it yet
    let id = Math.floor(Math.random() * 10000);
    while (containers.findIndex(c => c.id === id) > -1) {
        id = Math.floor(Math.random() * 10000);
    }

    // find highest index and add one
    let index = 0;
    if (containers.length > 0) {
        index = 1 + containers[containers.length - 1].index;
    }

    containers.push({
        id,
        heading: 'Titel hinzufügen...',
        content: 'Inhalt hinzufügen...',
        footer: '',
        headerImage: null,
        pinnedImage: null,
        headerColor: null,
        index,
        new: true,
        pageSlug: route.path.replace(/^\/edit/i, '')
    });

    nextTick(() => {
        const el = document.getElementById(`grad-container-${id}`);
        if (el === null) return;

        el.scrollIntoView({ behavior: 'smooth' });
    });
}

/**
 * Creates the page on the server, for pages which do not exist yet
 * @returns {boolean} whether the page was created
 */
async function createPage (): Promise<boolean> {
    if (page.value === null) return false;

    let created: Page;

    try {
        created = await createPageRequest(page.value);
    } catch (err) {
        if (ResponseError.is(err)) {
            showError('Beim Speichern des Containers ist ein Fehler aufgetreten', err);
            return false;
        }

        throw err;
    }

    created.containers = page.value.containers;

    page.value = created;
    newPage.value = false;
    return true;
}

let savingOrder = false;

async function moveContainer (index: number, offset: -1 | 1) {
    if (page.value === null) return;
    const containers = page.value.containers;

    const target = index + offset;
    if (target < 0 || target >= containers.length) return;

    const el = document.getElementById(`grad-container-${containers[index].id}`);
    const focused = document.activeElement as HTMLElement | null;
    const top = el?.getBoundingClientRect().top ?? 0;

    containers.splice(target, 0, ...containers.splice(index, 1));

    // keep the container in place on the screen, so it can be moved further without chasing the button
    await nextTick();
    if (el) window.scrollBy({ top: el.getBoundingClientRect().top - top, behavior: 'instant' });
    focused?.focus({ preventScroll: true });

    // a running save also picks up this change
    if (savingOrder) return;
    savingOrder = true;

    try {
        if (await saveContainerOrder(containers)) showSuccess('Reihenfolge gespeichert!');
    } catch (err) {
        // go back to the order which is actually stored
        containers.sort((a, b) => a.index - b.index);

        if (ResponseError.is(err)) {
            showError('Beim Speichern der Reihenfolge ist ein Fehler aufgetreten', err);
            return;
        }

        throw err;
    } finally {
        savingOrder = false;
    }
}

async function saveContainer (newValues: Partial<Container> & Pick<Container, 'id'>) {
    if (page.value === null) return;

    // this a new page so we have to create the page first
    if (newPage.value && !(await createPage())) return;

    let newContainer: Container;

    try {
        if (newValues.new === true) {
            newContainer = await createContainer(newValues as Container);
        } else {
            newContainer = await updateContainer(newValues);
        }
    } catch (err) {
        if (ResponseError.is(err)) {
            showError('Beim Speichern des Containers ist ein Fehler aufgetreten', err);
            return;
        }

        throw err;
    }

    // look up the position now, the container could have been moved while saving
    const index = page.value.containers.findIndex(c => c.id === newValues.id);
    if (index > -1) page.value.containers[index] = newContainer;

    showSuccess('Speichern erfolgreich!');
}

async function deleteContainer (container: Container) {
    if (page.value === null) return;

    if (container.new !== true) {
        try {
            await deleteContainerRequest(container.id);
        } catch (err) {
            if (ResponseError.is(err)) {
                showError('Beim Löschen des Containers ist ein Fehler aufgetreten', err);
                return;
            }

            throw err;
        }

        showSuccess('Löschen erfolgreich!');
    }

    // look up the position now, the container could have been moved while deleting
    const index = page.value.containers.findIndex(c => c.id === container.id);
    if (index > -1) page.value.containers.splice(index, 1);
}

/**
 * @description Fetch new cms page data
 * @author DerZade
 */
async function fetchPageData () {
    page.value = null;
    loadingError.value = false;
    newPage.value = false;

    const slug = route.path.replace(/^\/edit/i, '');

    try {
        page.value = await loadPage(slug);

        values.value = {
            toc: page.value.toc,
            title: page.value.title,
            description: page.value.description,
            priority: page.value.priority
        };
    } catch (err) {
        if (ResponseError.is(err)) {
            if (err.response.status === 404) {
                newPage.value = true;
                page.value = {
                    slug,
                    containers: [],
                    ...values.value
                };
                return;
            }
        }

        console.error(err);
        loadingError.value = true;
    }
}

fetchPageData();
watch(() => route.path, fetchPageData);

// v-model.number yields '' for an empty input
const priorityChanged = (current: Page) =>
    current.priority !== values.value.priority && (values.value.priority as unknown) !== '';

async function save () {
    if (page.value === null) return;

    if (newPage.value && !(await createPage())) return;

    const current = page.value;
    const data: Partial<PageSettings> & Pick<Page, 'slug'> = {
        slug: current.slug,
        toc: (values.value.toc !== current.toc) ? values.value.toc : undefined,
        title: (values.value.title !== current.title) ? values.value.title : undefined,
        priority: priorityChanged(current) ? values.value.priority : undefined,
        description: (values.value.description !== current.description) ? values.value.description : undefined
    };

    try {
        const updatedPage = await updatePage(data);

        updatedPage.containers = current.containers;

        page.value = updatedPage;
    } catch (err) {
        if (ResponseError.is(err)) {
            showError('Beim Speichern der Einstellungen ist ein Fehler aufgetreten', err);
            return;
        }

        throw err;
    }

    showSuccess('Speichern erfolgreich!');
}

const saveShown = computed((): boolean => {
    if (page.value === null) return false;

    return (page.value.title !== values.value.title ||
            page.value.toc !== values.value.toc ||
            page.value.description !== values.value.description ||
            priorityChanged(page.value)
    );
});
</script>

<style lang="scss" scoped>
@import '@/assets/color-macros.scss';

.grad-edit-page__form {
    display: grid;
    grid-template-columns: auto 1fr;
    grid-column-gap: .5rem;
    justify-content: center;
    align-items: center;

    textarea,
    label,
    span,
    input[type=text],
    input[type=number] {
        grid-column: 1 / 3;
        color: $text-color-primary;
    }

    input[type=checkbox] + label {
        grid-column: 2;
    }

    span {
        margin-top: .25rem;
        margin-bottom: 1rem;
        font-size: .75em;
        line-height: 1em;
    }

    input, textarea {
        font-size: 1rem;
        border: none;
        outline: none;
        border-radius: .25rem;
        padding: .5rem;
        transition: background-color .2s ease-in-out;
        background-color: rgba($background-color-rgb, 0.3);

        &:focus, &:active {
            background-color: rgba($background-color-rgb, 1);
        }
    }

    input[type=checkbox] {
        height: 1.25rem;
        width: 1.25rem;
    }
}

.grad-edit-page__setting-actions  {
    position: absolute;
    top: 0px;
    left: calc(100% + 0.5rem);
    bottom: 0px;
    width: auto !important;
}
</style>
