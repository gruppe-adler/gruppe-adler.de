import neostandard from 'neostandard';
import pluginVue from 'eslint-plugin-vue';
import tseslint from 'typescript-eslint';

export default [
    {
        ignores: ['dist/']
    },
    ...neostandard({ ts: true, semi: true, filesTs: ['**/*.vue'] }),
    ...pluginVue.configs['flat/vue2-essential'],
    {
        files: ['**/*.vue'],
        languageOptions: {
            parserOptions: { parser: tseslint.parser }
        }
    },
    {
        rules: {
            '@stylistic/indent': ['error', 4],
            'vue/multi-word-component-names': 'off',
            'vue/no-reserved-component-names': 'off'
        }
    }
];
