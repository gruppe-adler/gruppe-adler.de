<template>
    <div class="grad-header-color">
        <ActionButton v-if="color === null" icon="colorize" tooltip="Kopfzeilen-Farbe ändern" color="#C4C4C4" @click="pickerShown = true" />
        <ActionButton v-else icon="colorize" tooltip="Kopfzeilen-Farbe entfernen" color="#C4C4C4" @click="color = null" />
        <div class="grad-header-color__mask" v-if="pickerShown" @click="pickerShown=false"></div>
        <ColorPicker
            class="grad-header-color__color-picker"
            @click.stop
            v-if="pickerShown"
            theme="dark"
            :color="color || '#D18d1f'"
            :sucker-hide="true"
            :colors-default="['#66AA66', '#6CAACC', '#D18D1F', '#8F1167', '#2F80ED']"
            @changeColor="changeColor"
        />
    </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { ColorPicker } from 'vue-color-kit';
import 'vue-color-kit/dist/vue-color-kit.css';
import ActionButton from '@/components/ActionButton.vue';

const color = defineModel<string | null>({ required: true });

const pickerShown = ref(false);

function changeColor ({ rgba }: { rgba: { r: number; g: number; b: number; a: number } }) {
    const { r, g, b, a } = rgba;

    color.value = `rgba(${r},${g},${b},${a})`;
}
</script>

<style lang="scss" scoped>
.grad-header-color {
    position: relative;

    &__mask {
        position: fixed;
        top: 0;
        left: 0;
        width: 100vw;
        height: 100vh;
    }

    &__color-picker {
        position: absolute;
        top: 0;
        right: 0;
    }
}
</style>
