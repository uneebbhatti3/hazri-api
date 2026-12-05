const config = {
  '*.{ts,mts,cts}': ['prettier --write', 'oxlint --type-aware --deny-warnings'],
  '*.{js,mjs,cjs,json,md,yml,yaml}': ['prettier --write'],
  'prisma/schema.prisma': ['prisma format'],
};

export default config;
