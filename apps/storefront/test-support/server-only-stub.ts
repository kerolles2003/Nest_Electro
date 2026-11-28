// Test stand-in for the `server-only` package, which throws on import
// outside a React Server Component render. The modules under test import it
// only as a guard; the stub makes the guard a no-op so the logic can run
// in Jest. It must never be imported by production code.
export {};
