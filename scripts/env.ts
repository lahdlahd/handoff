// Loads .env for scripts (Next.js loads it by itself). Imported first, before config is read.
try {
  process.loadEnvFile(".env");
} catch {
  // no .env: defaults apply (mock mode)
}
