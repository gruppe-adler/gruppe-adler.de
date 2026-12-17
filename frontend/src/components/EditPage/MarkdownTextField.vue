<template>
    <EditableField v-model="editMode">
        <template v-slot:edit>
            <textarea
                ref="textArea"
                v-model="md"
                @input="expandToHeight"
                @blur="editMode = false"
            ></textarea>
        </template>
        <Markdown :md="md" />
    </EditableField>
</template>

<script setup lang="ts">
import { nextTick, ref, useTemplateRef, watch } from 'vue';
import EditableField from './EditableField.vue';
import Markdown from '@/components/Markdown.vue';

const md = defineModel<string>({ default: '' });

const editMode = ref(false);
const textArea = useTemplateRef<HTMLTextAreaElement>('textArea');

function expandToHeight () {
    if (!textArea.value) return;

    textArea.value.style.height = '';
    textArea.value.style.height = `${textArea.value.scrollHeight}px`;
}

watch(editMode, async () => {
    if (!editMode.value) return;

    await nextTick();
    if (textArea.value) {
        textArea.value.focus();
        expandToHeight();
    }
});
</script>

<style lang="scss" scoped>
@import "@/assets/color-macros.scss";

textarea {
    width: 100%;
    font-size: 1rem;
    min-height: 5em;
    height: auto;
    outline: none;
    background-color: transparent;
    border: none;
    color: $text-color-primary;
}
</style>
