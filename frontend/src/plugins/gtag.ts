import { createGtag } from 'vue-gtag';
import router from './router';

export default createGtag({
    tagId: 'UA-58235044-4',
    pageTracker: { router }
});
