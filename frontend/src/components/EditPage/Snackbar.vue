<template>
    <div v-if="message.length > 0" class="grad-snackbar" :style="{ '--grad-snackbar-color': color }">
        <span>{{ message }}</span>
        <i class="material-icons" @click="message = ''" style="cursor: pointer;">close</i>
    </div>
</template>

<script setup lang="ts">
import { onMounted, watch } from 'vue';

const message = defineModel<string>({ default: 'gespeichert' });
const props = withDefaults(defineProps<{
    duration?: number;
    color?: string;
}>(), {
    duration: 5000,
    color: ''
});

function scheduleHide () {
    if (message.value.length === 0) return;

    window.setTimeout(() => { message.value = ''; }, props.duration);
}

onMounted(scheduleHide);
watch(message, scheduleHide);
</script>

<style lang="scss" scoped>
.grad-snackbar {
    position: fixed;
    bottom: 2rem;
    right: 2rem;
    z-index: 3; // above the footer, which comes later in the DOM
    display: grid;
    grid-auto-flow: column;
    align-items: center;
    width: auto;
    grid-column-gap: 2rem;
    padding: 1rem;
    font-size: 1rem;
    color: white;
    border-radius: .5rem;

    background-color: var(--grad-snackbar-color, #6CAACC);
    box-shadow: 0 .25rem 2.75rem rgba(0, 0, 0, 0.25);
}
</style>
