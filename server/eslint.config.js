import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {ignores: ['dist', 'node_modules']},
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.ts'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: {...globals.node, ...globals.es2021, ...globals.jest}
    },
    rules: {
      semi: [2, 'always'],
      eqeqeq: 2,
      quotes: [2, 'single'],
      curly: [2, 'all'],
      'prefer-const': 2,
      'no-var': 2,
      'no-use-before-define': 0,
      'no-console': 0
    }
  }
);
