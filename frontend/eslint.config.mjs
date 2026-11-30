import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';
import eslintConfigPrettier from 'eslint-config-prettier';
import simpleImportSort from 'eslint-plugin-simple-import-sort';
import unusedImports from 'eslint-plugin-unused-imports';
import tseslint from 'typescript-eslint';

// NOTE on the typescript-eslint plugin: eslint-config-next resolves `typescript-eslint`
// from the hoisted top-level install (no nested copy), so spreading
// tseslint.configs.strictTypeChecked here reuses the SAME plugin instance Next registers —
// no "Cannot redefine plugin @typescript-eslint" collision. Keep frontend's
// `typescript-eslint` dependency aligned with eslint-config-next's version so they dedupe.
export default tseslint.config(
  {
    linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: 'error' },
  },
  {
    ignores: [
      '.next/**',
      'out/**',
      'coverage/**',
      'next-env.d.ts',
      'src/**/data-contracts/**',
      '*.config.js',
      '*.config.mjs',
      'middleware-envs-generator.mjs',
      'next-i18next.config.js',
      'src/swagger-typescript-api.ts',
    ],
  },
  // Next.js (React + react-hooks + @next/next + core-web-vitals + @typescript-eslint base).
  ...nextCoreWebVitals,
  // Maximal, type-aware strictness — stronger than the reference repo (which allows `any`).
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.json'],
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: {
      'simple-import-sort': simpleImportSort,
      'unused-imports': unusedImports,
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': 'off',
      'unused-imports/no-unused-imports': 'error',
      'unused-imports/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
      ],
      'simple-import-sort/imports': 'error',
      'simple-import-sort/exports': 'error',
      // Mirrors the pre-commit guard: console.log is forbidden, warn/error are allowed.
      'no-console': ['error', { allow: ['warn', 'error'] }],
      // Allow primitives in template literals; objects/`unknown` are still flagged.
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true, allowBoolean: true }],
      // Off: fights legitimate defensive checks against external/`any` data and
      // noUncheckedIndexedAccess. The rest of the type-aware rules stay on.
      '@typescript-eslint/no-unnecessary-condition': 'off',
      // Off: these React-pattern rules (not type-safety) fire on the intentional
      // "fetch in effect → setState" data-loading pattern used by the hooks here.
      'react-hooks/set-state-in-effect': 'off',
      'react-hooks/exhaustive-deps': 'off',
    },
  },
  // Intentional full-page navigations (inline disables are off via noInlineConfig):
  // - logout: SAML logout lives on the API origin, not a Next route; the rule can't
  //   resolve NEXT_PUBLIC_API_URL and wrongly treats it as relative. router.push breaks the SAML flow.
  // - api-service: 401 handler runs outside React (no useRouter); a full reload also drops stale client state.
  {
    files: ['src/components/auth/logout-content.component.tsx', 'src/services/api-service.ts'],
    rules: {
      '@next/next/no-location-assign-relative-destination': 'off',
    },
  },
  // Must be last: turns off stylistic rules that conflict with Prettier.
  eslintConfigPrettier,
);
