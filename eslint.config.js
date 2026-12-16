import js from '@eslint/js';
import tseslint from 'typescript-eslint';

// Engine phải thuần và tất định (AGENTS.md): không đồng hồ, không random ngoài RNG trong state, không I/O.
const nonDeterministicGlobals = [
  'Date',
  'performance',
  'process',
  'console',
  'setTimeout',
  'setInterval',
  'setImmediate',
  'queueMicrotask',
  'fetch',
  'crypto',
  'require',
  'globalThis',
  'window',
  'document',
  'localStorage',
].map((name) => ({ name, message: 'Engine phải thuần và tất định: không đồng hồ, không I/O, không global của runtime.' }));

const noMathRandom = {
  object: 'Math',
  property: 'random',
  message: 'Dùng RNG có seed nằm trong state (rules-engine/src/rng.ts).',
};

export default tseslint.config(
  {
    ignores: [
      '**/dist/**', '**/node_modules/**', 'reports/**', '.claude/worktrees/**', '.pnpm-store/**', '**/.wrangler/**',
      'client/android/**/build/**',
      'client/android/app/src/main/assets/public/**',
      'client/ios/App/App/public/**',
      'client/ios/DerivedData/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  // `const { rng, ...view } = state` là cách bỏ một trường.
  { rules: { '@typescript-eslint/no-unused-vars': ['error', { ignoreRestSiblings: true }] } },
  {
    files: ['rules-engine/src/**/*.ts'],
    rules: {
      'no-restricted-globals': ['error', ...nonDeterministicGlobals],
      'no-restricted-properties': ['error', noMathRandom],
      'no-restricted-imports': [
        'error',
        { patterns: [{ regex: '^(node:|[^.])', message: 'rules-engine không được phụ thuộc gói ngoài hay module của Node.' }] },
      ],
    },
  },
  {
    // Bot nhận RNG qua tham số; không tự lấy ngẫu nhiên hay thời gian.
    files: ['bots/src/**/*.ts'],
    rules: {
      'no-restricted-globals': ['error', ...nonDeterministicGlobals.filter((g) => ['Date', 'performance'].includes(g.name))],
      'no-restricted-properties': ['error', noMathRandom],
    },
  },
);
