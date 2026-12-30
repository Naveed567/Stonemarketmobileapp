// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    // src/shared is generated from the web repo (scripts/sync-shared.mjs) — never linted or edited here.
    ignores: ['dist/*', 'android/*', 'ios/*', '.expo/*', 'src/shared/*', 'node_modules/*'],
  },
  {
    rules: {
      // House rule: the API base URL and tokens live in one place.
      'no-restricted-imports': [
        'error',
        {
          paths: [{ name: 'react-native', importNames: ['Text'], message: 'Use Text from @/ui so type styles stay consistent.' }],
        },
      ],
    },
  },
  {
    // Node tools, not app code.
    files: ['scripts/**/*.cjs'],
    languageOptions: { globals: { __dirname: 'readonly', process: 'readonly', require: 'readonly', module: 'readonly', console: 'readonly' } },
  },
  {
    files: ['src/ui/Text.tsx', 'src/ui/Icon.tsx'],
    rules: { 'no-restricted-imports': 'off' },
  },
]);
