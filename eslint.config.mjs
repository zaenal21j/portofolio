import tseslint from 'typescript-eslint';

export default [
  { ignores: ['.next/**', 'out/**', 'dist/**'] },
  ...tseslint.configs.recommended,
  { rules: {
    'no-debugger': 'error',
    'no-unreachable': 'error',
    '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
  } },
];
