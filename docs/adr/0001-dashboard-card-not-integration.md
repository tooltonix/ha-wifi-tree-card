# 1. Build a dashboard card, not an integration

**Status:** accepted, 2026-12-30

**Context.** Integrations run in Python inside Home Assistant, talk to devices and need a login for them. Cards run in the browser and display existing data. Two integrations already read the mesh of a FRITZ!Box: FRITZ! Mesh and, in a coming release, the built-in FRITZ!Box Tools.

**Decision.** Build a card only.

**Consequences.** The card never sees the login of the FRITZ!Box and never talks to it. Users need one of the integrations. The card can only show what the integration passes on.
