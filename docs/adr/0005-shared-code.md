# 5. Shared code is copied, not published as a package

**Status:** accepted, 2026-12-30

**Context.** Panels, focus handling, formatting, search and styles are the same in Zigbee Tree Card and in this card. A package or a third repository would need its own releases, tests and care, for two users.

**Decision.** General code without any relation to Wi-Fi or FRITZ! lives in `src/shared/`. It imports nothing from outside that folder except Lit, which a test checks. [shared-code.md](../shared-code.md) names the origin and the changes of each file.

**Consequences.** A fix has to be carried over by hand. The folder can become a package later without changes to its files. The question comes up again with a third card.
