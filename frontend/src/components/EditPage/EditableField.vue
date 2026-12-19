<template>
    <div class="grad-editable-field">
        <slot name="edit" v-if="editMode"></slot>
        <template v-else>
            <slot />
            <div class="grad-editable-field__overlay" @click="editMode = true"></div>
        </template>
    </div>
</template>

<script setup lang="ts">
const editMode = defineModel<boolean>({ default: false });
</script>

<style lang="scss" scoped>
.grad-editable-field {
    position: relative;
    min-height: 1rem;

    &__overlay {
        position: absolute;
        top: 0;
        left: 0;
        bottom: 0;
        right: 0;
        background-color: rgba(black, 0.3);
        display: none;
        justify-content: center;
        align-items: center;
        font-family: 'Material Icons';
        font-size: 1.5rem;
        color: white;
        cursor: pointer;
        margin: -.5rem;
        border-radius: .5rem;

        &:before {
            content: "edit";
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

    &:hover > #{&}__overlay {
        display: flex;
    }
}
</style>
