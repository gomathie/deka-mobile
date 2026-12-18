module.exports = {
  preset: 'jest-expo',
  testMatch: ['<rootDir>/**/*.test.ts', '<rootDir>/**/*.test.tsx'],
  testPathIgnorePatterns: ['/node_modules/'],
  // The first screen render loads React Native cold; slow laptops and CI need more than 5 s.
  testTimeout: 30000,
  // CSS first: the web-only font file means nothing to native tests.
  moduleNameMapper: { '\\.css$': '<rootDir>/tests/style-stub.js', '^@/(.*)$': '<rootDir>/src/$1' },
};
