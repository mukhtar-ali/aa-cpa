import globals from 'globals'
import js from '@eslint/js'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig } from 'eslint/config'
import tseslint from 'typescript-eslint'

export default defineConfig(
    {
        ignores: [
            'dist',
            'build',
            'coverage',
            'node_modules',
            'src/components/ui',
            '*.config.js',
            'routeTree.gen.ts',
        ],
    },
    {
        extends: [js.configs.recommended, ...tseslint.configs.recommended],
        files: ['**/*.{ts,tsx}'],
        languageOptions: {
            ecmaVersion: 2020,
            globals: globals.browser,
        },
        plugins: {
            'react-hooks': reactHooks,
            'react-refresh': reactRefresh,
        },
        rules: {
            ...reactHooks.configs.recommended.rules,
            'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
            'no-unused-vars': 'off',
            '@typescript-eslint/no-unused-vars': [
                'error',
                {
                    args: 'all',
                    argsIgnorePattern: '^_',
                    caughtErrors: 'all',
                    caughtErrorsIgnorePattern: '^_',
                    destructuredArrayIgnorePattern: '^_',
                    varsIgnorePattern: '^_',
                    ignoreRestSiblings: true,
                },
            ],
            '@typescript-eslint/consistent-type-imports': [
                'error',
                { prefer: 'type-imports', fixStyle: 'inline-type-imports', disallowTypeAnnotations: false },
            ],
            'no-duplicate-imports': 'error',
        },
    },
    // Feature 005 (constitution III, FR-041): every screen takes its words from src/i18n — `tr()` for a sentence, `t()` for
    // a named entry. Text written straight into JSX (or into placeholder/title/aria-label/alt) is an error;
    // punctuation and symbols are allowed. components/ui holds the vendored shadcn primitives.
    {
        files: ['src/**/*.tsx'],
        ignores: ['**/__tests__/**', '**/*.spec.tsx', '**/*.test.tsx', 'src/components/ui/**', 'src/assets/**'],
        rules: {
            'no-restricted-syntax': [
                'error',
                {
                    selector: 'JSXText[value=/[A-Za-z\\u0600-\\u06FF]/]',
                    message: 'Interface text comes from the admin dictionaries: use tr() from @/i18n/tr.',
                },
                {
                    selector:
                        'JSXAttribute[name.name=/^(placeholder|title|alt|aria-label|aria-description|label|desc|description|confirmText|addLabel|searchPlaceholder|noun_)$/] > Literal[value=/[A-Za-z\\u0600-\\u06FF]/]',
                    message: 'Interface text comes from the admin dictionaries: use tr() from @/i18n/tr.',
                },
            ],
        },
    },
)
