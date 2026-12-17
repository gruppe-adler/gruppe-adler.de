import { createApp } from 'vue';
import { createHead } from '@unhead/vue/client';
import App from './App.vue';
import globalComponents from './plugins/globalComponents';
import globalDirectives from './plugins/globalDirectives';
import gtag from './plugins/gtag';
import router from './plugins/router';

const ieHint = document.getElementById('IEHint');
if (ieHint) ieHint.remove();

createApp(App)
    .use(router)
    .use(createHead())
    .use(gtag)
    .use(globalComponents)
    .use(globalDirectives)
    .mount('#app');
