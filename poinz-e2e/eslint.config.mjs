import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {ignores: ['node_modules', 'videos', 'screenshots', 'downloads']},
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.ts'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: {...globals.browser, ...globals.mocha, ...globals.node}
    },
    rules: {
      // Cypress custom commands are typed by augmenting the global "Cypress" namespace
      '@typescript-eslint/no-namespace': ['error', {allowDeclarations: true}]
    }
  }
);
