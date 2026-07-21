import daStyle from 'eslint-config-dicodingacademy';

export default [
  { ignores: ['dist/**', 'node_modules/**'] },
  daStyle,
  {
    files: ['**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
    },
    rules: {
      camelcase: 'off',
    },
  },
];
