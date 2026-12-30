# Comparison with the card of FRITZ! Mesh

Reference: the card that comes with [FRITZ! Mesh](https://github.com/werthdavid/homeassistant-fritzmesh) 1.3.8, source and README as read on 2026-12-30 (commit `b01c351`). The tables come from reading it. It has also been running with one real FRITZ!Box since 2026-12-30, but its features were not checked there one by one.

This card needs that integration and would not exist without it. The integration does the difficult part: reading the FRITZ!Box and turning its answer into a clear structure. This comparison is only about the card. We take ideas from described behaviour, never code. FRITZ! Mesh has the Apache-2.0 licence, this card the MIT licence.

## Both can do

| Feature | FRITZ! Mesh card | Here |
|---|---|---|
| Which device is connected where, repeaters behind repeaters, switches | yes | TREE-1 |
| LAN or Wi-Fi, band | yes, optional | ROW-1 |
| Wi-Fi standard | yes, optional | ROW-8, optional, and DET-3 in the details |
| Data rate | yes: on Wi-Fi the current speed, else the highest; on LAN the other way round | ROW-7: the highest, the current speed in the details |
| Colours for the speed of a connection | yes, optional | ROW-6 |
| Hide offline devices | yes | `show_offline` |
| Device opens more-info | yes | DET-1 |
| Visual editor | yes | yes |
| No loss of the list on an update | yes, since 1.3.2 | PERF-4 |
| Grouping by connection | yes | TREE-7, `group_by_connection` |
| Sorting | yes | TREE-8, `sort_by`, by name or IP address |
| Mark for the guest network | yes | ROW-9 |

## Only the FRITZ! Mesh card

| Feature | Here |
|---|---|
| Comes with the integration, nothing else to install | no, a second installation |
| Works from Home Assistant 2024.12 | from 2026.11 |
| Sorting by MAC address | not planned |
| Data rates of the devices of a repeater added up, in several ways | no, they are speeds of connections, not traffic (DET-5) |
| Own colours and font size as options | no, the card follows the theme (THEME-1) |

## Only here

| Addition | Here |
|---|---|
| Lists problems with a likely cause and a next step | INS-1, INS-2 |
| Search by name, IP and MAC address | FIND-1 |
| Filters for repeater, area, LAN or Wi-Fi, band, weak signal, offline | FIND-3, FIND-5 |
| Signal strength in the list | ROW-1. In FRITZ! Mesh, the sensor has it, the card does not show it |
| Highlights the way to the FRITZ!Box | FIND-2 |
| Details of each device, with area and device page | DET-1 |
| Opens the web page of a device from its IP address | DET-4 |
| Changing grouping, sorting and the Wi-Fi standard in the card, without the editor | VIEW-1 |
| Collapsing branches | TREE-3 |
| One entry for a device with a stale second connection | TREE-6, compare [issue 26](https://github.com/werthdavid/homeassistant-fritzmesh/issues/26) |
| German texts in the card | I18N-1 |
| Documented accessibility target | [accessibility.md](accessibility.md) |

## Known limits of the data

They concern both cards, because both read the same sensor:

- A repeater in LAN bridge mode with its own network name appears as a device, and what is connected to it is missing ([issue 27](https://github.com/werthdavid/homeassistant-fritzmesh/issues/27)).
- The signal strength of repeaters is not in the sensor.
- Values are as old as the last poll, 60 seconds by default.

## Other cards

[Lamarqe/fritzmesh-card](https://github.com/Lamarqe/fritzmesh-card) says that 90 % of it comes from the FRITZ! Mesh card. [Mesh Atlas](https://github.com/Speedafix/Fritz_mesh_atlas) is an integration with a card of its own, which according to its README has an interactive map, search, filters and signal strength. Neither was tested.
