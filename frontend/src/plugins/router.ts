import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router';
import LoaderVue from '@/components/Loader.vue';
import CMSPageVue from '@/views/CMSPage.vue';
import HomeVue from '@/views/Home.vue';

const redirects: { [from: string]: string } = {
    '/': '/home',
    '/ueber-uns': '/ueber-uns/miteinander',
    '/technik': '/technik/server',
    '/spielweise': '/spielweise/uebersicht',
    '/mitspielen': '/mitspielen/allgemeines'
};

const externalRedirect = (path: string, url: string): RouteRecordRaw => ({
    path,
    // never rendered: the navigation is aborted, the record only needs a component
    component: LoaderVue,
    beforeEnter () {
        window.location.href = url;
        return false;
    }
});

// CMS and home pages are bundled with the app, only the editor is loaded on demand
const routes: RouteRecordRaw[] = [
    {
        path: '/:pathMatch(.*)*',
        component: CMSPageVue
    },
    {
        path: '/edit/:pathMatch(.*)*',
        component: () => import('@/views/EditPage.vue')
    },
    {
        path: '/home',
        component: HomeVue
    },
    externalRedirect('/forum', 'https://forum.gruppe-adler.de'),
    externalRedirect('/wiki', 'https://wiki.gruppe-adler.de/')
];

for (const [from, to] of Object.entries(redirects)) {
    routes.push({ path: from, redirect: to });
}

const router = createRouter({
    history: createWebHistory(import.meta.env.BASE_URL),
    scrollBehavior (to, from) {
        if (to.path === from.path) return;
        return { left: 0, top: 0 };
    },
    routes
});

export default router;
