<template>
    <Content>
        <ActionButtons>
            <ActionButton v-if="uploadShown" icon="close" tooltip="Abbrechen" color="#8F1167" :disabled="uploading" @click="uploadShown = false" />
            <ActionButton v-else icon="add" tooltip="Bild oder Video hinzufügen" @click="uploadShown = true" />
            <ActionButton icon="visibility" tooltip="Bearbeiten beenden" color="#6CAACC" @click="$router.push(GALLERY_PATH)" />
        </ActionButtons>
        <Error v-if="loadingError">
            Scheint so als ob beim Laden der Galerie etwas schief gelaufen ist.<br />Versuche es in ein paar Sekunden erneut!
        </Error>
        <Loader v-else-if="items === null" />
        <template v-else>
            <GalleryUpload v-if="uploadShown" :loading="uploading" :loading-text="uploadText" @images="addImages" @video="addVideo" />
            <Container v-else-if="items.length === 0">Hier gibt es noch keine Bilder. Füge über das Plus das erste hinzu.</Container>
            <GalleryGrid>
                <EditGalleryTile v-for="item in items" :key="item.id" :item="item" @update="updateItem(item.id, $event)" @delete="deleteItem(item.id)" />
            </GalleryGrid>
        </template>
        <Snackbar v-model="snackbar" :color="snackbarColor" />
    </Content>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useHead } from '@unhead/vue';

import ActionButtons from '@/components/ActionButtons.vue';
import ActionButton from '@/components/ActionButton.vue';
import Snackbar from '@/components/EditPage/Snackbar.vue';
import GalleryGrid from '@/components/Gallery/GalleryGrid.vue';
import GalleryUpload from '@/components/Gallery/GalleryUpload.vue';
import EditGalleryTile from '@/components/Gallery/EditGalleryTile.vue';

import {
    GALLERY_PATH,
    type GalleryItem,
    type GalleryItemUpdate,
    addGalleryVideo,
    deleteGalleryItem,
    errorMessage,
    loadGallery,
    updateGalleryItem,
    uploadGalleryImage
} from '@/services/gallery';

const items = ref<GalleryItem[] | null>(null);
const loadingError = ref(false);
const uploadShown = ref(false);
const uploading = ref(false);
const uploadText = ref('');
const snackbar = ref('');
const snackbarColor = ref('');

function showError (message: string) {
    snackbarColor.value = 'rgb(201, 17, 6)';
    snackbar.value = message;
}

function showSuccess (message: string) {
    snackbarColor.value = '#66AA66';
    snackbar.value = message;
}

loadGallery().then(
    result => { items.value = result; },
    err => {
        console.error(err);
        loadingError.value = true;
    }
);

async function addImages (files: File[]) {
    uploading.value = true;
    const errors: string[] = [];

    // one after another, so the server does not have to process all of them at once
    for (const [i, file] of files.entries()) {
        uploadText.value = files.length > 1 ? `Lade hoch... (${i + 1}/${files.length})` : 'Lade hoch...';
        try {
            items.value?.unshift(await uploadGalleryImage(file));
        } catch (err) {
            errors.push(`${file.name}: ${await errorMessage(err)}`);
        }
    }

    uploading.value = false;

    if (errors.length > 0) {
        const more = errors.length > 1 ? ` (und ${errors.length - 1} weitere Fehler)` : '';
        showError(`Hochladen fehlgeschlagen: ${errors[0]}${more}`);
        return;
    }

    uploadShown.value = false;
    showSuccess('Hochladen erfolgreich!');
}

async function addVideo (url: string) {
    uploading.value = true;
    uploadText.value = 'Lade Video...';

    try {
        items.value?.unshift(await addGalleryVideo(url));
        uploadShown.value = false;
        showSuccess('Video hinzugefügt!');
    } catch (err) {
        showError(await errorMessage(err));
    } finally {
        uploading.value = false;
    }
}

async function updateItem (id: number, values: GalleryItemUpdate) {
    try {
        const updated = await updateGalleryItem(id, values);
        items.value = items.value?.map(item => item.id === id ? updated : item) ?? null;
        showSuccess('Speichern erfolgreich!');
    } catch (err) {
        showError(`Speichern fehlgeschlagen: ${await errorMessage(err)}`);
    }
}

async function deleteItem (id: number) {
    try {
        await deleteGalleryItem(id);
        items.value = items.value?.filter(item => item.id !== id) ?? null;
        showSuccess('Löschen erfolgreich!');
    } catch (err) {
        showError(`Löschen fehlgeschlagen: ${await errorMessage(err)}`);
    }
}

useHead({ title: 'Eindrücke bearbeiten - Gruppe Adler' });
</script>
