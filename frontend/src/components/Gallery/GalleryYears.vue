<template>
    <nav ref="nav" :class="['grad-gallery-years', { 'grad-gallery-years--vertical': vertical }]" aria-label="Jahre">
        <!-- plain links instead of smooth scrolling, which would load all images on the way -->
        <template v-for="year in years" :key="year.heading">
            <a :href="`#${headingToID(year.heading)}`" :aria-current="year === currentYear ? 'true' : undefined">
                {{ year.heading }}
            </a>
            <!-- only for the current year, because the months of all years don't fit into the window -->
            <div v-if="vertical && year === currentYear && monthsOf(year).length > 0" class="grad-gallery-years__months">
                <a
                    v-for="month in monthsOf(year)"
                    :key="monthID(year, month)"
                    :href="`#${monthID(year, month)}`"
                    :aria-current="month === currentMonth ? 'true' : undefined"
                >
                    {{ month.heading }}
                </a>
            </div>
        </template>
    </nav>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from 'vue';
import { type GalleryMonth, type GalleryYear, monthID } from '@/services/gallery';
import { headingToID } from '@/services/headingToID';

const props = defineProps<{ years: GalleryYear[]; vertical?: boolean }>();

const nav = useTemplateRef('nav');
const currentYear = shallowRef<GalleryYear | null>(null);
const currentMonth = shallowRef<GalleryMonth | null>(null);

/** Without the items of a year of which no month is known, they are directly below the heading of the year */
function monthsOf (year: GalleryYear): GalleryMonth[] {
    return year.months.filter(month => month.heading !== null);
}

/** The current entry is the last one whose heading has reached the upper part of the window */
function findCurrent<T> (entries: T[], toID: (entry: T) => string): T | null {
    const reached = entries.filter(entry => {
        const top = document.getElementById(toID(entry))?.getBoundingClientRect().top;
        return top !== undefined && top < 200;
    });
    return reached.at(-1) ?? entries[0] ?? null;
}

function updateCurrent () {
    const year = findCurrent(props.years, ({ heading }) => headingToID(heading));
    currentYear.value = year;
    currentMonth.value = year === null ? null : findCurrent(monthsOf(year), month => monthID(year, month));
}

// in small windows the links have their own scrollbar, scrollIntoView() could also move the page
watch([currentYear, currentMonth], () => {
    const links = nav.value?.querySelectorAll('[aria-current]');
    const link = links?.[links.length - 1];
    if (!nav.value || !link) return;

    const outer = nav.value.getBoundingClientRect();
    const inner = link.getBoundingClientRect();
    if (inner.top < outer.top) nav.value.scrollTop -= outer.top - inner.top;
    else if (inner.bottom > outer.bottom) nav.value.scrollTop += inner.bottom - outer.bottom;
}, { flush: 'post' });

onMounted(() => {
    updateCurrent();
    window.addEventListener('scroll', updateCurrent, { passive: true });
});
onBeforeUnmount(() => window.removeEventListener('scroll', updateCurrent));
</script>

<style lang="scss" scoped>
@import "@/assets/color-macros.scss";

.grad-gallery-years {
    display: flex;
    flex-wrap: wrap;
    gap: .5rem 1.25rem;

    &--vertical {
        flex-direction: column;
        flex-wrap: nowrap;
        // the links are only as wide as their text, not as the whole column next to the gallery
        align-items: flex-start;
        position: sticky;
        top: 9rem;
        max-height: calc(100vh - 10rem);
        overflow-y: auto;
        transition: top .25s ease-in-out;

        [aria-current] {
            font-weight: bold;
            color: $text-color-primary;
        }
    }

    &__months {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: .25rem;
        padding-left: 1rem;
        font-size: .875rem;
    }
}
</style>

<style lang="scss">
body.grad-nav-collapsed .grad-gallery-years--vertical {
    top: 9rem - 4.5rem; // 4.5rem = navbar height
}
</style>
