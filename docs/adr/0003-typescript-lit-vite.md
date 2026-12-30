# 3. TypeScript, Lit and Vite

**Status:** accepted, 2026-12-30

**Context.** The sister project Zigbee Tree Card uses TypeScript in strict mode, Lit, Vite, Vitest, Playwright and Biome. Both cards are meant to look and work the same.

**Decision.** Use the same tools with the same settings. Lit stays the only runtime dependency. It is bundled, never loaded from a CDN, so the card works offline.

**Consequences.** Code, tests and experience can move between the projects. Lit updates only what changed and escapes text by default, so an update keeps focus and scroll position, and a device name cannot run code. In return, a build step is needed.
