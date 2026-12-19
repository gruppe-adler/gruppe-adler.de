<template>
    <div class="grad-editable-image">
        <slot v-if="img !== null" name="img" :img="img">
            <img v-lazy-img :data-src="img" alt="">
        </slot>
        <slot v-else name="placeholder">
            <div class="grad-editable-image__placeholder" :style="placeholderStyle">
                <i class="material-icons" style="font-size: inherit">image</i>
            </div>
        </slot>
        <div class="grad-editable-image__actions">
            <template v-if="img === null">
                <i class="material-icons" @click="onClick">add_photo_alternate</i>
            </template>
            <template v-else>
                <i class="material-icons" @click="onClick">photo</i>
                <i class="material-icons" @click="img = null">delete</i>
            </template>
        </div>
        <input type="file" multiple="false" accept="image/jpeg, image/png, .gif, image/svg+xml" ref="file_input" @input="onInput" />
    </div>
</template>

<script setup lang="ts">
import { useTemplateRef } from 'vue';

const img = defineModel<string | null>({ required: true });
withDefaults(defineProps<{ placeholderStyle?: string }>(), { placeholderStyle: '' });

const fileInput = useTemplateRef<HTMLInputElement>('file_input');

function onClick () {
    fileInput.value?.click();
}

function onInput () {
    const file = fileInput.value?.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.readAsDataURL(file);

    reader.onload = () => {
        if (typeof reader.result === 'string') img.value = reader.result;
    };
}
</script>

<style lang="scss" scoped>
.grad-editable-image {
    color: white;
    position: relative;

    &:hover > #{&}__actions {
        visibility: initial;
    }

    > input {
        display: none;
    }

    > #{&}__placeholder {
        background-color: #C4C4C4;

        @media (prefers-color-scheme: dark) {
            background-color: #444;
        }

        display: flex;
        justify-content: center;
        user-select: none;
        align-items: center;
    }

    > #{&}__actions {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        display: grid;
        visibility: hidden;
        grid-column-gap: .5rem;
        grid-auto-flow: column;

        > i {
            cursor: pointer;
            user-select: none;
            text-transform: none;
            padding: 0.5rem;
            border-radius: 50%;
            width: 1em;
            height: 1em;
            text-align: center;
            line-height: 1em;
            background-color: rgba(black,0.8);
        }
    }
}
</style>
