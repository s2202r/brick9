import next from 'eslint-config-next/core-web-vitals'
import ts from 'eslint-config-next/typescript'

const config = [
  ...next,
  ...ts,
  { ignores: ['.next/**', 'next-env.d.ts', 'lib/server/database.types.ts', 'playwright-report/**', 'test-results/**'] },
  // Photos already arrive in the right sizes, from /media or as signed links.
  { rules: { '@next/next/no-img-element': 'off' } },
  {
    files: ['lib/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: ['react', 'react-*', 'next', 'next/*', '@supabase/*', '@/lib/server/*', 'server-only'] }],
    },
  },
]
export default config
