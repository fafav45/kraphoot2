const js = require('@eslint/js');
const globals = require('globals');

module.exports = [
    { ignores: ['node_modules/**', 'public/**', 'db/**', 'tmp/**', 'sql/**'] },
    js.configs.recommended,
    {
        files: ['**/*.js'],
        languageOptions: {
            ecmaVersion: 2022,
            sourceType: 'commonjs',
            globals: { ...globals.node }
        },
        rules: {
            // old code base: unused arguments (express/socket callbacks) are common and harmless
            'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none' }]
        }
    },
    {
        // control characters are what cleanForLog() strips on purpose
        files: ['server/validation.js'],
        rules: { 'no-control-regex': 'off' }
    }
];
