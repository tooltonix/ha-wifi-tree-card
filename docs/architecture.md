# Architecture

## Data flow

```mermaid
flowchart LR
  Box[FRITZ!Box] -- TR-064 --> Integration[FRITZ! Mesh]
  Integration -- "topology sensor, all users" --> Source
  Tools[FRITZ!Box Tools] -. "planned: fritz.get_mesh_info" .-> Source
  Source[Source adapter] -- Mesh --> Model[Tree, problems, search]
  Registry[Device and entity registry] --> Model
  Model --> List[List, details, panels]
```

The card has no backend and never talks to the FRITZ!Box. Dashed parts are planned, see the [roadmap](roadmap.md) and [ADR 2](adr/0002-topology-sensor-as-first-source.md).

## Modules

```text
src/
  wifi-tree-card.ts     Lit element: state, events, header
  list.ts               Indented list, with the groups by connection
  details.ts            Device details
  filter-panel.ts       Panel with search and filters
  problem-panel.ts      Panel with problems and likely causes
  view-panel.ts         Panel for the look of the list
  view.ts               What the user chose for the look, kept in the browser
  editor.ts             Form schema for the visual editor
  config.ts             Defaults and validation
  model/                Pure functions, no Lit, no Home Assistant
    types.ts            Mesh, MeshNode, Link, TreeNode
    build-tree.ts       Nodes with parents → tree
    quality.ts          Levels of signal and rate, bars
    filters.ts          Search texts, filters, numbers on them
    problems.ts         Problems and likely causes
  sources/
    source.ts           Interface of all sources, choice of the source
    fritzmesh.ts        Topology sensor of FRITZ! Mesh → Mesh
  ha/                   Registry data, the few Home Assistant types we need
  i18n/                 en.json, de.json, texts for values
  shared/               General code, see shared-code.md
demo/                   Static demo with invented devices
a11y/                   Accessibility checks on the demo, see testing.md
e2e/                    Tests in a real Home Assistant
```

Rules:

- `model/` is pure: it imports neither Lit nor Home Assistant code.
- Only `sources/` knows field names of an integration.
- `shared/` knows nothing about Wi-Fi or FRITZ! and imports nothing from outside its folder except Lit ([ADR 5](adr/0005-shared-code.md)).
- Lit is the only runtime dependency.

## Sources

A source says which entity it reads and turns its state into a `Mesh`: a flat list of nodes, each with its connection to its parent. The model builds the tree. A source that has to ask for its data, such as an action, gets a callback when it is created and calls it when new data has arrived. Adding one means a new file and a choice in `createSource`.

### Topology sensor

State: number of mesh nodes. The attributes matter: `mesh_nodes` with `clients`, and `unassigned_clients`. The structure was read from the source of FRITZ! Mesh 1.3.8. The invented home in `test/fixtures/home.json` was compared with what version 1.3.8 makes of the same home as raw mesh data, in a real Home Assistant.

| Value | Field | Notes |
|---|---|---|
| Kind | `role` | `master` is the box, `switch` a switch, `slave` and everything unknown a repeater. A second box in the mesh is a `slave` too |
| Parent of a node | `parent_uid` | Refers to `uid`, not to the MAC address |
| Connection of a node | `uplinks`, else `parent_*` | `uplinks` lists all active connections, best first |
| Online | `parent_link_state`, `connection_state` | `CONNECTED`, `DISCONNECTED`, or `unknown` for unassigned devices |
| Band | `wifi_band`, else the name of the interface | For example `AP:5G:0` |
| Data rate | `max_*_kbps` | The most the connection can do. 0 means not reported |
| Current speed | `cur_*_kbps` | Speed of the connection, not traffic, although FRITZ! Mesh calls it throughput: with a real FRITZ!Box, every cable reported exactly 1 Gbit/s and Wi-Fi only the fixed steps of its standards. Details only |
| Signal | `signal_strength` | dBm, connected Wi-Fi devices only |
| Guest network | `interface_name` | Wi-Fi only. True if the name contains `GUEST`. Cable devices on a guest port are not marked |
| Not used | `clients_cur_*_kbps_total` | The sum of these speeds, which says nothing about traffic (DET-5) |
| Wi-Fi standard | `wifi_standard` | Wi-Fi only. Shown as "up to" in the details and, with `show_wifi_standard`, in the row. Not in repeaters |

A node or device is identified by its MAC address. Without one, by `uid`, else by name and IP address.

The attributes with the topology are not written to the database: the integration excludes them from the recorder.

## Tree algorithm

1. The first node with the role of the box is the root.
2. Every node goes below its parent. Devices listed several times are merged first (TREE-6).
   Within a level the order is: repeaters, switches, devices. Then comes the sort key: the name in the user's locale, or the IP address with `sort_by: ip`. An IP address is compared number by number, so .9 comes before .10, and a device without one comes last. With `group_by_connection`, devices are sorted by their group first. The list draws the groups from this order, so search and "next match" follow it too.
3. What cannot be reached from the root goes under **No connection reported**: nodes without a parent, with an unknown parent, or in a loop. A repeater there keeps its own devices.

Nothing is estimated. The FRITZ!Box knows the real connections.

## Matching devices to Home Assistant

A device in the registry belongs to a node if it has the MAC address as a connection (`mac`), or as an identifier of FRITZ! Mesh. The connection also finds devices of other integrations, so area and device page work even if FRITZ! Mesh creates no entities. The frontend has the device and the entity registry ready for every user, so the card sends no request for them.

More-info opens the connectivity sensor of FRITZ! Mesh, else another entity of the same device.

## Tooling and packaging

As in Zigbee Tree Card ([ADR 3](adr/0003-typescript-lit-vite.md)). `dist/` is not committed. The release workflow builds `wifi-tree-card.js` and attaches it to the GitHub release. Minimum version: Home Assistant 2026.11, the first one with the built-in Marketplace.
