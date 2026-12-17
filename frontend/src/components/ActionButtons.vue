<template>
    <div class="grad-action-buttons">
        <div>
            <slot />
        </div>
    </div>
</template>

<style lang="scss">
.grad-action-buttons {
    position: relative;
    width: 100%;

    > div {
        position: absolute;
        top: -3.25rem;
        left: 0;
        display: flex;
        width: 100%;

        > *:not(:last-child) {
            margin-right: .5rem;
        }
    }
}
</style>
