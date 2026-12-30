// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'src/generated/*', 'scripts/*-entry.{ts,tsx}'],
  },
  {
    // Loading data when a screen opens sets state inside an effect; that is the normal pattern here, so these React Compiler hints are warnings, not errors.
    rules: { 'react-hooks/set-state-in-effect': 'warn', 'react-hooks/refs': 'warn', 'react-hooks/preserve-manual-memoization': 'warn' },
  },
]);
