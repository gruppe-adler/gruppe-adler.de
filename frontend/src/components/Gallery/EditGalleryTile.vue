<template>
    <GalleryTile :item="item" class="grad-edit-gallery-tile">
        <div class="grad-edit-gallery-tile__controls">
            <div class="grad-edit-gallery-tile__sizes">
                <Tooltip v-for="s in SIZES" :key="s.size" :text="s.name">
                    <button
                        :class="{ active: item.size === s.size }"
                        :aria-label="s.name"
                        :aria-pressed="item.size === s.size"
                        @click="item.size !== s.size && $emit('update', { size: s.size })"
                    >
                        <i class="material-icons" aria-hidden="true">{{ s.icon }}</i>
                    </button>
                </Tooltip>
            </div>
            <div class="grad-edit-gallery-tile__buttons">
                <Tooltip :text="popup === 'text' ? '' : (item.title || 'Titel, Autor und Jahr')">
                    <button :class="{ open: popup === 'text' }" aria-label="Titel, Autor und Jahr bearbeiten" @click="toggleText">
                        <i class="material-icons" aria-hidden="true">text_fields</i>
                    </button>
                </Tooltip>
                <Tooltip :text="sourceUrl(item)">
                    <a :href="sourceUrl(item)" target="_blank" rel="noreferrer" aria-label="Original öffnen">
                        <i class="material-icons" aria-hidden="true">link</i>
                    </a>
                </Tooltip>
                <Tooltip :text="popup === 'delete' ? '' : 'Löschen'">
                    <button class="delete" aria-label="Löschen" @click="popup = popup === 'delete' ? null : 'delete'">
                        <i class="material-icons" aria-hidden="true">delete</i>
                    </button>
                </Tooltip>
            </div>
            <form v-if="popup === 'text'" class="grad-edit-gallery-tile__popup" @submit.prevent="saveText" @keydown.esc="popup = null">
                <input ref="title_input" v-model="title" type="text" maxlength="200" placeholder="Titel" aria-label="Titel" />
                <input v-model="author" type="text" maxlength="200" placeholder="Autor" aria-label="Autor" />
                <input v-model="year" type="number" min="2001" :max="new Date().getFullYear()" placeholder="Jahr (leer: ohne Datum)" aria-label="Jahr, leer lassen für ohne Datum" />
                <button type="submit">Speichern</button>
            </form>
            <div v-else-if="popup === 'delete'" class="grad-edit-gallery-tile__popup">
                <button @click="$emit('delete')">Endgültig löschen</button>
                <button @click="popup = null">Abbrechen</button>
            </div>
        </div>
    </GalleryTile>
</template>

<script setup lang="ts">
import { nextTick, ref, useTemplateRef } from 'vue';
import GalleryTile from './GalleryTile.vue';
import Tooltip from '@/components/Tooltip.vue';
import { type GalleryItem, type GalleryItemUpdate, type GallerySize, sourceUrl, yearOf } from '@/services/gallery';

const SIZES: Array<{ size: GallerySize; name: string; icon: string }> = [
    { size: 'full', name: 'Volle Größe', icon: 'photo_size_select_actual' },
    { size: 'half', name: 'Mittlere Größe', icon: 'photo_size_select_large' },
    { size: 'third', name: 'Kleine Größe', icon: 'photo_size_select_small' }
];

const props = defineProps<{ item: GalleryItem }>();
const emit = defineEmits<{
    update: [values: GalleryItemUpdate];
    delete: [];
}>();

const popup = ref<'text' | 'delete' | null>(null);
const title = ref('');
const author = ref('');
const year = ref<number | ''>(''); // an empty number input is ''
const titleInput = useTemplateRef<HTMLInputElement>('title_input');

async function toggleText () {
    if (popup.value === 'text') {
        popup.value = null;
        return;
    }

    title.value = props.item.title;
    author.value = props.item.author;
    year.value = yearOf(props.item) ?? '';
    popup.value = 'text';

    await nextTick();
    titleInput.value?.focus();
}

function saveText () {
    popup.value = null;

    const values: GalleryItemUpdate = { title: title.value, author: author.value };
    const newYear = year.value === '' ? null : year.value;
    // only if it was changed, because it replaces the exact date
    if (newYear !== yearOf(props.item)) values.year = newYear;

    emit('update', values);
}
</script>

<style lang="scss" scoped>
$grey: #5F5F5F;

// the popup of a tile has to be above the following tiles
.grad-edit-gallery-tile:hover,
.grad-edit-gallery-tile:focus-within {
    z-index: 1;
}

// the controls don't fit into smaller tiles on mobile
@media (max-width: 600px) {
    .grad-edit-gallery-tile {
        grid-column: 1 / -1;
    }
}

.grad-edit-gallery-tile__controls {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: .5rem;
    width: max-content;
    max-width: 100%;

    button,
    a {
        box-sizing: border-box;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 2.5rem;
        height: 2.5rem;
        padding: 0;
        border-radius: 50%;
        color: white;
        background-color: $grey;

        &:hover,
        &.open {
            background-color: #2F80ED;
        }

        &.delete {
            background-color: #8F1167;
        }
    }
}

.grad-edit-gallery-tile__buttons {
    display: flex;
    gap: .5rem;
}

.grad-edit-gallery-tile__sizes {
    display: flex;
    padding: 0 .5rem;
    border-radius: 1.25rem;
    background-color: $grey;

    button {
        border-radius: 0;

        &.active {
            color: $grey;
            background-color: white;
        }
    }
}

.grad-edit-gallery-tile__popup {
    position: absolute;
    top: calc(100% + .5rem);
    left: 50%;
    transform: translateX(-50%);
    width: 16rem;
    padding: .5rem;
    display: grid;
    gap: .25rem;
    border-radius: .25rem;
    background-color: black;
    box-shadow: 0 .5rem 1.25rem rgba(black, .25);

    input {
        padding: .75rem;
        border: none;
        outline: none;
        color: white;
        background-color: #333;
        font: inherit;
    }

    button {
        width: 100%;
        border-radius: .25rem;
    }
}
</style>
