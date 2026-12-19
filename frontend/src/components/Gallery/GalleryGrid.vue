<template>
    <div class="grad-gallery-grid">
        <slot />
    </div>
</template>

<style lang="scss" scoped>
.grad-gallery-grid {
    width: 100%;
    display: grid;
    grid-template-columns: repeat(6, 1fr);
    // fills gaps, e.g. if a full size image follows a single half size image
    grid-auto-flow: dense;
    gap: 1.25rem;

    @media (max-width: 600px) {
        gap: .5rem;
    }
}
</style>
