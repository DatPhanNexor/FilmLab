/** @type {import('jest').Config} */
module.exports = {
  moduleFileExtensions: ['js', 'mjs', 'json', 'ts'],
  rootDir: '.',
  testRegex: '.*\\.spec\\.ts$',
  transform: {
    '^.+\\.ts$': [
      'ts-jest',
      {
        tsconfig: '<rootDir>/tsconfig.json',
        useESM: false,
      },
    ],
  },
  transformIgnorePatterns: ['/node_modules/'],
  collectCoverageFrom: [
    'apps/**/src/**/*.ts',
    'libs/**/src/**/*.ts',
    '!**/*.spec.ts',
    '!**/main.ts',
  ],
  coverageDirectory: './coverage',
  testEnvironment: 'node',
  moduleNameMapper: {
    '^@filmlab/contracts(.*)$': '<rootDir>/libs/contracts/src$1',
    '^@filmlab/common(.*)$': '<rootDir>/libs/common/src$1',
    '^@filmlab/auth(.*)$': '<rootDir>/libs/auth/src$1',
    '^@filmlab/messaging(.*)$': '<rootDir>/libs/messaging/src$1',
    '^@filmlab/observability(.*)$': '<rootDir>/libs/observability/src$1',
    '^@filmlab/configuration(.*)$': '<rootDir>/libs/configuration/src$1',
  },
};
