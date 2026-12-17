import love from 'eslint-config-love';
import stylistic from '@stylistic/eslint-plugin';

export default [
    {
        ignores: ['build/']
    },
    {
        ...love,
        files: ['src/**/*.ts', 'test/**/*.ts']
    },
    {
        ...stylistic.configs.customize({ indent: 4, semi: true, commaDangle: 'never', braceStyle: '1tbs' }),
        files: ['src/**/*.ts', 'test/**/*.ts']
    },
    {
        files: ['src/**/*.ts', 'test/**/*.ts'],
        rules: {
            '@typescript-eslint/strict-boolean-expressions': 'off',
            // stricter than the former config and noisy for this Express app
            '@typescript-eslint/no-magic-numbers': 'off',
            '@typescript-eslint/prefer-destructuring': 'off',
            '@typescript-eslint/no-unsafe-type-assertion': 'off',
            '@typescript-eslint/class-methods-use-this': 'off',
            '@typescript-eslint/init-declarations': 'off',
            '@typescript-eslint/require-await': 'off',
            'no-param-reassign': ['error', { props: false }], // express-session works by assigning req.session.*
            'require-atomic-updates': 'off',
            'require-unicode-regexp': 'off',
            'arrow-body-style': 'off',
            'complexity': 'off',
            'no-console': 'off',
            '@typescript-eslint/strict-void-return': 'off', // trips over Express' handler typings
            'promise/avoid-new': 'off',
            // keep the style of the former eslint-config-standard-with-typescript
            '@stylistic/space-before-function-paren': ['error', 'always'],
            '@stylistic/member-delimiter-style': ['error', { multiline: { delimiter: 'none' }, singleline: { delimiter: 'comma', requireLast: false } }],
            '@stylistic/max-statements-per-line': 'off',
            '@stylistic/arrow-parens': 'off'
        }
    },
    {
        // supertest bodies and mocks are untyped; test data includes javascript: URLs on purpose
        files: ['test/**/*.ts'],
        rules: {
            '@typescript-eslint/no-unsafe-member-access': 'off',
            '@typescript-eslint/no-unsafe-assignment': 'off',
            '@typescript-eslint/no-unsafe-argument': 'off',
            '@typescript-eslint/no-explicit-any': 'off',
            '@typescript-eslint/no-empty-function': 'off',
            'no-script-url': 'off'
        }
    }
];
