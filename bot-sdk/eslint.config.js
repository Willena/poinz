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
      globals: {...globals.node}
    },
    rules: {
      semi: [2, 'always'],
      eqeqeq: 2,
      quotes: [2, 'single', {allowTemplateLiterals: true}],
      '@typescript-eslint/no-unused-vars': [2, {argsIgnorePattern: '^_'}],
      curly: [2, 'all'],
      'prefer-const': 2,
      'no-var': 2
    }
  }
);
