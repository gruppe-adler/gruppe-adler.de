import { computed, ref } from 'vue';
import type { AuthUser } from './sso';

/** The logged-in user, shared app-wide; set by TheFooter after authentication */
export const user = ref<AuthUser | null>(null);

export const isLoggedIn = computed(() => user.value !== null);
