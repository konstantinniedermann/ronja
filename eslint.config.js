import js from '@eslint/js'
import prettier from 'eslint-config-prettier'
import tseslint from 'typescript-eslint'

const verboten = (name) => ({ name, message: 'Die Simulation bleibt frei von Browser und Uhr.' })

export default tseslint.config(
  {
    ignores: [
      'dist/',
      'node_modules/',
      'public/assets/',
      '.claude/',
      '.superpowers/',
      'test-results/',
      'playwright-report/',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/sim/**', 'src/shared/**', 'src/levels/**'],
    rules: {
      'no-restricted-imports': ['error', { patterns: ['phaser', '**/game/**', '**/ui/**', '**/audio/**'] }],
      'no-restricted-globals': [
        'error',
        ...['window', 'document', 'Date', 'performance', 'localStorage'].map(verboten),
      ],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Nicht wiederholbar.' },
      ],
    },
  },
  {
    files: ['tools/**', 'public/sw.js', 'tests/fixtures/*.js'],
    languageOptions: {
      globals: {
        console: 'readonly',
        process: 'readonly',
        Buffer: 'readonly',
        URL: 'readonly',
        self: 'readonly',
        caches: 'readonly',
        fetch: 'readonly',
        Response: 'readonly',
        // Läuft in der Seite (tools/schau.mjs)
        window: 'readonly',
        document: 'readonly',
        localStorage: 'readonly',
        performance: 'readonly',
        requestAnimationFrame: 'readonly',
        setTimeout: 'readonly',
        Event: 'readonly',
      },
    },
  },
  prettier,
)
