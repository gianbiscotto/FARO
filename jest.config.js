module.exports = {
  testEnvironment: 'node',
  globalSetup: '<rootDir>/tests/setup/globalSetup.js',
  setupFiles: ['<rootDir>/tests/setup/loadEnv.js'],
  testMatch: ['**/tests/**/*.test.js'],
  clearMocks: true,
  verbose: true,
  testTimeout: 15000,
};
