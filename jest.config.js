const preset = require('jest-expo/jest-preset');

// The phone runs code passed through the React Compiler (app.json), and Jest
// leaves it out by default. A sign-in fault that lived only in compiled code
// reached the owner's phone that way (2026-12-19), so tests compile it too.
const transform = Object.fromEntries(
  Object.entries(preset.transform).map(([pattern, value]) =>
    Array.isArray(value) && /babel-jest/.test(value[0])
      ? [pattern, [value[0], { ...value[1], caller: { ...value[1].caller, supportsReactCompiler: true } }]]
      : [pattern, value],
  ),
);

module.exports = {
  preset: 'jest-expo',
  transform,
  testMatch: ['<rootDir>/**/*.test.ts', '<rootDir>/**/*.test.tsx'],
  testPathIgnorePatterns: ['/node_modules/'],
  // The first screen render loads React Native cold; slow laptops and CI need more than 5 s.
  testTimeout: 30000,
  // CSS first: the web-only font file means nothing to native tests.
  moduleNameMapper: { '\\.css$': '<rootDir>/tests/style-stub.js', '^@/(.*)$': '<rootDir>/src/$1' },
};
