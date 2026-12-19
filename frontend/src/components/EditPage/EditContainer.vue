<template>
    <div class="grad-edit-container">
        <Container
            v-if="values !== null"
            :headerColor="values.headerColor"
        >
            <template v-slot:header>
                <EditableField v-model="editHeading" style="flex-grow: 1;">
                    <template v-slot:edit>
                        <input
                            class="grad-edit-container__heading-text-field"
                            type="text"
                            ref="headingInput"
                            v-model="values.heading"
                            @blur="editHeading = false"
                        />
                    </template>
                    <span>{{values.heading}}</span>
                </EditableField>
                <EditableImage v-model="values.headerImage" style="margin-left: 1rem;" placeholderStyle="height: 3rem; border-radius: .5rem; width: 4rem; font-size: 2rem;">
                    <template v-slot:img="{ img }">
                        <img v-lazy-img :data-src="img" alt="" class="grad-container__header-image">
                    </template>
                </EditableImage>
            </template>
            <template v-slot:image>
                <EditableImage v-model="values.pinnedImage" style="max-height: inherit;" placeholderStyle="min-height: 10rem; margin-top: 4.5rem; font-size: 3rem;">
                    <template v-slot:img="{ img }">
                        <img v-lazy-img :data-src="img" alt="" style="max-width: 100%">
                    </template>
                </EditableImage>
            </template>
            <MarkdownTextField
                v-model="values.content"
            />
            <template v-slot:footer>
                <MarkdownTextField
                    v-model="values.footer"
                />
            </template>
        </Container>
        <div v-if="values !== null" class="grad-edit-container__actions">
            <EditHeaderColor v-model="values.headerColor" />
            <div class="grad-edit-container__move">
                <ActionButton icon="arrow_upward" tooltip="Nach oben verschieben" color="#6CAACC" :disabled="first" @click="$emit('move', -1)" />
                <ActionButton icon="arrow_downward" tooltip="Nach unten verschieben" color="#6CAACC" :disabled="last" @click="$emit('move', 1)" />
            </div>
            <span style="height: 1rem;"></span>
            <ActionButton v-if="saveShown" icon="save" :tooltip="values.new ? 'Container speichern' : 'Änderungen speichern'" color="#66AA66" @click="save" />
            <template v-if="cancelShown">
                <ActionButton icon="cancel" tooltip="Änderungen verwerfen" @click="updateValues" />
                <span style="height: 1rem;"></span>
            </template>
            <div class="grad-edit-container__delete">
                <ActionButton icon="delete" tooltip="Container löschen" color="#8F1167" @click="deletePopup = !deletePopup" />
                <div v-if="deletePopup">
                    <button @click="$emit('delete', container)">Bestätigen</button>
                    <button @click="deletePopup = false">Abbrechen</button>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue';
import equal from 'fast-deep-equal';

import type { Container } from '@/services/page';
import MarkdownTextField from './MarkdownTextField.vue';
import EditableField from './EditableField.vue';
import ActionButton from '@/components/ActionButton.vue';
import EditableImage from './EditableImage.vue';
import EditHeaderColor from './HeaderColor.vue';

const props = defineProps<{
    container: Container;
    first?: boolean;
    last?: boolean;
}>();
const emit = defineEmits<{
    save: [values: Container | (Partial<Container> & Pick<Container, 'id'>)];
    delete: [container: Container];
    move: [offset: -1 | 1];
}>();

const values = ref<Container | null>(null);
const editHeading = ref(false);
const deletePopup = ref(false);
const headingInput = useTemplateRef<HTMLInputElement>('headingInput');

function updateValues () {
    values.value = { ...props.container };
}

updateValues();

// moving a container only changes its index, which must not discard unsaved changes
watch(() => props.container.index, index => {
    if (values.value !== null) values.value.index = index;
});
watch(() => ({ ...props.container, index: 0 }), (container, oldContainer) => {
    if (!equal(container, oldContainer)) updateValues();
});

watch(editHeading, async () => {
    if (!editHeading.value) return;

    await nextTick();
    headingInput.value?.focus();
});

const saveShown = computed(() => !equal(props.container, values.value) || props.container.new === true);
const cancelShown = computed(() => !equal(props.container, values.value) && props.container.new !== true);

function save () {
    if (values.value === null) return;

    if (values.value.new === true) {
        emit('save', values.value);
        return;
    }

    const updatedValues: Partial<Container> & Pick<Container, 'id'> = {
        id: values.value.id
    };

    for (const key of Object.keys(values.value) as Array<keyof Container>) {
        const value = values.value[key];

        if (value === undefined) continue;

        if (!Object.prototype.hasOwnProperty.call(props.container, key) || !equal(props.container[key], value)) {
            // key is not present in original container -> we assume it has to be "updated"
            // value is not the same as it was on the original container -> it has to be updated
            (updatedValues as Record<string, unknown>)[key] = value;
        }
    }

    emit('save', updatedValues);
}
</script>

<style lang="scss" scoped>
.grad-edit-container {
    width: 100%;
    position: relative;

    .grad-container + &,
    & + & {
        margin-top: 2rem;
    }

    &__actions {
        position: absolute;
        left: calc(100% + .5rem);
        top: 0;
        bottom: 0;
        display: grid;
        grid-row-gap: .5rem;
        align-content: flex-start;
        justify-items: start;
    }

    &__move {
        display: flex;
        column-gap: .5rem;
    }

    &__delete {
        position: relative;
        display: flex;
        align-items: center;

        > div:nth-child(2) {
            position: absolute;
            left: 100%;
            background-color: #C4C4C4;
            padding: .5rem;
            border-radius: 1rem;
            margin-left: .75rem;
            display: grid;
            grid-row-gap: .5rem;

            > button {
                background-color: white;
                // color: #2F80ED;

                &:hover {
                    background-color: #2F80ED;
                }

                &:first-of-type {
                    color: #8F1167;

                    &:hover {
                        color: white;
                        background-color: #8F1167;
                    }
                }
            }

            &::before {
                background-color: inherit;
                content: '';
                width: 1rem;
                height: 1rem;
                position: absolute;
                left: 0;
                transform: translate(-50%, -50%) rotate(45deg);
                top: 50%;
            }
        }
    }

    &__heading-text-field {
        text-transform: uppercase;
        font-size: inherit;
        height: 1em;
        line-height: normal;
        font-family: inherit;
        padding: 0.2rem;
        margin-left: -0.2rem;
        margin-top: -0.2rem;
        border: 0;
        width: 100%;
        background-color: transparent;
        border: none;
        outline: none;
    }

    &__header-image-placeholder {
        background-color: #C4C4C4;
        display: flex;
        justify-content: center;
        align-items: center;
        color: white;
        cursor: pointer;
        position: relative;

        > i {
            position: absolute;
            transition: font-size .1s cubic-bezier(0.455, 0.03, 0.515, 0.955);
            font-size: inherit;
        }

        &:hover > i {
            font-size: 1.2em;
        }
    }

    &__header-color,
    &__header-image-placeholder {
        height: 2rem;
        width: 2rem;
        padding: .5rem;
        font-size: 1.5rem;
        border-radius: 50%;
        margin-left: 1rem;
    }
}
</style>
