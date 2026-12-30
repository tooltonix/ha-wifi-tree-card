# 2. The topology sensor of FRITZ! Mesh as the first source

**Status:** accepted, 2026-12-30

**Context.** The card needs the whole mesh: nodes, their connections and their devices. What exists, checked on 2026-12-30:

| Source | For | Against |
|---|---|---|
| Topology sensor of [FRITZ! Mesh](https://github.com/werthdavid/homeassistant-fritzmesh) 1.3.8 | Works today with Home Assistant 2026.11 and 2026.12. All users can read it. The frontend gets every change by itself. Bands, rates and signal are prepared | Custom integration. Its attributes are not a documented interface and can change |
| Action `fritz.get_mesh_info` of the built-in FRITZ!Box Tools | Built in. Raw data of the box | Merged on 2026-12-07 ([core#172798](https://github.com/home-assistant/core/pull/172798)), not in 2026.12.4. Administrators only, unless an option allows all users. The card would have to ask again and again |
| Entities of FRITZ!Box Tools | Built in, works today | Device trackers and sensors do not contain the structure of the mesh |

**Decision.** Start with the topology sensor. Put everything that knows its field names into `src/sources/`, behind the interface `MeshSource`. A source delivers a `Mesh`, which has no trace of its origin, and may deliver it later or repeatedly, so that an action with a response fits as well.

**Consequences.**

- The card is useful today, with every supported version of Home Assistant.
- `fritz.get_mesh_info` is the natural second source (SRC-6), because it makes the custom integration optional. The review found nothing that speaks against starting with the sensor.
- The parser treats every field as untrusted (SRC-4). The tests contain a copy of the structure of version 1.3.8 with invented values.
- An own integration is not planned.
