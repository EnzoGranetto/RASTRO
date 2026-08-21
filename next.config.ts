import type { NextConfig } from 'next';

const config: NextConfig = {
  // better-sqlite3 e um modulo nativo: precisa ser carregado pelo Node em
  // tempo de execucao, nunca empacotado pelo bundler.
  serverExternalPackages: ['better-sqlite3'],
};

export default config;
