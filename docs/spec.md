# Specification

Status: 2026-12-30. Requirements marked **Planned** are not built yet. The order of the work is in the [roadmap](roadmap.md). Requirement IDs are stable; tests refer to them. The IDs A11Y-*, USE-*, THEME-*, I18N-* mean the same as in [ha-zigbee-tree-card](https://github.com/tooltonix/ha-zigbee-tree-card), the sister project of this card.

## 1. Problem

A FRITZ!Box knows which device is connected to which repeater, by cable or by Wi-Fi, and how well. Its own mesh view is a drawing in the user interface of the box. On a dashboard, a drawing gets hard to read on a phone. An indented list with one row per device stays readable at any size.

## 2. Goals and non-goals

**Goals**

- One readable row per device at 320 px width, without horizontal scrolling.
- Shows at a glance what hangs on which repeater, and how that repeater is connected.
- Finds problems of the mesh for the user instead of only drawing it, with a likely cause and a next step.
- Works for every Home Assistant user, not only administrators.
- Honest about missing or outdated data.
- Looks and works like Zigbee Tree Card.

**Non-goals for 1.0**

- Controlling anything: no restarting, blocking, renaming or waking of devices.
- An own integration. The data comes from existing ones ([ADR 2](adr/0002-topology-sensor-as-first-source.md)).
- A drawn graph or floor plan.
- Long-term history, statistics and notifications.
- Mesh systems of other manufacturers.
- Looking up the manufacturer of a device by its MAC address, because that needs a request to a third party.

## 3. Requirements

### Layout

| ID | Requirement |
|---|---|
| LAY-1 | An indented list with one row per device. Names use up to two lines. After four levels the indent stops. The details then show how deep a device is (DET-1), and screen readers hear the level in its row. |

### Data sources

| ID | Requirement |
|---|---|
| SRC-1 | The card reads the topology sensor of the integration [FRITZ! Mesh](https://github.com/werthdavid/homeassistant-fritzmesh) (developed for version 1.3.8). It finds the sensor by its content, so a renamed sensor works too. With several, `entity` chooses one. |
| SRC-2 | It works for all users, including read-only ones. |
| SRC-3 | Only `src/sources/` knows field names of an integration. A further source can be added without changing the model or the interface. |
| SRC-4 | Unknown, missing or damaged fields never cause an error card. A value that cannot be read counts as missing. |
| SRC-5 | If the sensor becomes unavailable, for example because the FRITZ!Box does not answer, the card keeps the last known mesh, says so and names the time. With nothing known yet, it says what is missing. |
| SRC-6 | **Planned.** The action `fritz.get_mesh_info` of the built-in integration FRITZ!Box Tools as a second source, which makes FRITZ! Mesh optional. Steps: [roadmap.md](roadmap.md#second-source). |

### Tree structure

| ID | Requirement |
|---|---|
| TREE-1 | The FRITZ!Box is the root. Repeaters and switches are nested below what they are connected to, devices below theirs. A repeater behind a repeater is nested too. |
| TREE-2 | Within a level, repeaters come first, then switches, then devices. Each group is sorted by name using the user's locale, or by IP address with `sort_by: ip` (TREE-8). The order does not depend on live values such as signal or data rate, so rows do not jump. With grouping (TREE-7), a device moves to another group when its connection changes. |
| TREE-3 | A node with children can be collapsed and expanded. Everything is expanded initially. The state lasts while the card is on screen. |
| TREE-4 | Devices without a known connection appear under **No connection reported**, never silently dropped. A short text explains it. |
| TREE-5 | Loops and references to unknown nodes never cause an endless loop or an error card. |
| TREE-6 | A device that the source lists several times, for example with a stale connection to another repeater, appears once. A connected entry wins, then a cable, then the faster one. The same goes for a repeater or switch, which keeps the devices of all its entries. |
| TREE-7 | Option `group_by_connection`. Below each repeater, switch or box, devices are grouped under a line with their kind of connection. The order of the groups is: LAN, Wi-Fi 2.4 GHz, Wi-Fi 5 GHz, Wi-Fi 6 GHz, Wi-Fi with unknown band, Not reported, Offline. Repeaters and switches stay first, without a group. Only groups that occur are shown. The name of the group replaces the connection in the rows of its devices, but screen readers still get it there. Devices under **No connection reported** are not grouped. A device moves to another group when its connection changes. Search and "next match" follow the same order. |
| TREE-8 | Option `sort_by`: `name` (default) or `ip`. It sorts within each level and within each group. By IP is numeric, so .9 comes before .10. A device without an address comes last. With `ip`, the row also shows the IP address, also for the box and for devices that are offline. |

### Device row

| ID | Requirement |
|---|---|
| ROW-1 | A device shows a symbol, its name, **LAN** or **Wi-Fi** with the band, its data rate, and for Wi-Fi the signal strength in dBm plus bars. Symbol and text both tell LAN from Wi-Fi. |
| ROW-2 | A repeater in the mesh has a symbol of its own, and its details call it **Mesh repeater**. A repeater that the FRITZ!Box does not count as part of the mesh arrives as a device and looks like one. A repeater or switch shows how it is connected (LAN or Wi-Fi with the band), the data rate of that connection and the number of devices that are connected to it right now. |
| ROW-3 | A missing value is shown as "–", never as 0. Values that do not exist, such as the signal of a cable or of a repeater, are left out. |
| ROW-4 | An offline device is dimmed and says **Offline**. This is no warning, because phones leave the house. An offline repeater carries a warning icon with text for screen readers. |
| ROW-5 | Tapping a device selects it and opens its details (DET-1). |
| ROW-6 | Connector lines use the colour of the connection below them. Colour is never the only signal. |
| ROW-7 | The data rate is the most the connection can do, in the slower direction. The current speed often drops to 1 Mbit/s on idle Wi-Fi and would look like a problem. |
| ROW-8 | Option `show_wifi_standard`, default `false`. A device on Wi-Fi shows "up to" with its Wi-Fi standard, for example "up to Wi-Fi 6". Repeaters do not show it, because the sensor does not contain it. |
| ROW-9 | A device connected to the Wi-Fi guest network always shows a suitcase icon and the text "Guest" in its row. Its details show "Network: Guest network". The mark uses the interface name of the access point, which contains GUEST. A device connected by cable to a guest LAN port cannot be recognised. **Not yet checked with a real guest network.** |

### Find and follow

| ID | Requirement |
|---|---|
| FIND-1 | Search by name (also the one in Home Assistant), IP address, MAC address, area and model, ignoring case and accents. A MAC address is found with colons, with hyphens and without. It marks the matches and scrolls to the first. Enter or **Show** in the panel closes it and leads to the match. The bar at the bottom of the card then shows the position among the matches, and a button moves to the next. |
| FIND-2 | Selecting a device fades everything but the device and its path to the FRITZ!Box, and shows its name in bold. The background of a row never changes. The text of faded rows stays readable. |
| FIND-3 | Filters: LAN, Wi-Fi, each band that occurs, weak signal, not connected (offline, or without a known connection). The filters for the connection only look at devices that are connected right now. They apply at once and can be combined. Each number says what a tap leaves. With none left, the filter is disabled. Filters that exclude each other, such as two bands, replace each other. Matching devices stay visible together with their path. |
| FIND-4 | A visible **Clear** button in the panel and in the bar at the bottom of the card resets selection, search and filters. Esc does the same while no panel or dialog is open. Closing the panel resets nothing. |
| FIND-5 | Two dropdowns filter by area and by what a device is connected to. They offer only what occurs, with the number of devices that the other filters leave, and combine with them. |
| FIND-6 | The header has up to three round buttons with an icon only: problems (only if there are any), view (VIEW-1) and filter. Numbers show how many problems and how many active filters there are; a search counts as one. The buttons each open a panel that slides in from the right, on phones too. A panel closes with Esc, its close button or a tap next to it, and the focus returns to its button. |
| FIND-7 | Each panel says how many devices are left. Its button **Show** closes the panel and moves the focus to the current match, or to the first device that is left. |
| FIND-8 | An open problem and the search with its filters replace each other: choosing one resets the other, and the panel says so beforehand. |

### View

| ID | Requirement |
|---|---|
| VIEW-1 | A panel of its own (FIND-6) changes the look of the list: group by connection (TREE-7), sort by IP address (TREE-8) and show the Wi-Fi standard (ROW-8). It applies at once and is no filter, so **Clear** does not change it. The configuration is the starting point. The browser remembers only what differs from it, for all cards of this type, and the panel says so. A choice shows at once in other cards and tabs that are open. **Reset the view** goes back to the configuration. While the dashboard is edited, the card shows the configuration and has no button for the view. |

### Device details

| ID | Requirement |
|---|---|
| DET-1 | Details show the status, the way to the FRITZ!Box as a small tree with one stop per line, from the box at the top down to the device (after four steps the indent stops; left out if it is not known up to the box), connection, the network if it is the guest network (ROW-9), data rate in both directions (without saying which is which, because the source does not know it for every connection), the current speed (DET-5), signal strength, IP and MAC address, area and model, with buttons for more-info, the device page (administrators) and collapsing the branch. On phones they open as a bottom sheet. |
| DET-2 | A repeater shows all its active connections if it has more than one, and its firmware. |
| DET-3 | The Wi-Fi standard is shown as "up to", because the source knows what both ends support, not what they use. With `show_wifi_standard`, the row shows it too (ROW-8). |
| DET-4 | The IP address of a connected device links to its web page (`http://`), in a new tab. Only a plain IPv4 address becomes a link, and the page learns nothing about Home Assistant (no referrer). Without a connection it stays text. |
| DET-5 | "Current speed" is the speed a connection runs at right now, in both directions without saying which is which. It is not traffic, and no text may call it that: a cable always reports its full speed, and Wi-Fi moves between fixed steps. Speeds of several devices are never added up, because the sum means nothing. |

### Problems

| ID | Requirement |
|---|---|
| INS-1 | A panel (FIND-6) lists the problems: offline repeaters, slow connections of repeaters, poor signal, repeaters on Wi-Fi. Each device counts once, with its most urgent problem. A repeater or switch without any reported connection counts as offline. Tapping an entry lists its devices and filters the tree to them, and tapping a device closes the panel and leads to its row. With no problems, there is no button for them. |
| INS-2 | Each device in an entry has at least one likely cause and a next step. |
| INS-3 | If a repeater is offline behind another offline repeater, the card names the first one as the likely cause. |
| INS-4 | No problem on their own: the 2.4 GHz band, an offline device, a weak but usable signal, an unknown data rate or signal. |
| INS-5 | A repeater on Wi-Fi is a hint, not a fault. `report_wifi_repeaters: false` turns this entry off. |

Rules: every rule is a pure function with its own tests, without AI and without a network request. Wording states likelihood ("probably"), never certainty.

### Safety and privacy

| ID | Requirement |
|---|---|
| SAFE-1 | The card only reads. It calls no Home Assistant action and changes nothing in Home Assistant or the FRITZ!Box. |
| SAFE-2 | Device names are rendered as text, never as HTML. |
| SAFE-3 | The card makes no requests to third parties and has no telemetry. In the browser it stores only the choices of VIEW-1, nothing about devices, and nothing at all as long as the view is not changed. |

### Accessibility

The target is [WCAG 2.2](https://www.w3.org/TR/WCAG22/) level AA for the whole card, in every view and state, and for the visual editor as far as the card controls it. This is also the bar that [Home Assistant sets for itself](https://contributors.home-assistant.io/design/foundations/accessibility/). Level AAA applies only where a requirement says so.

**Open** means: not implemented or not proven yet. [accessibility.md](accessibility.md) lists the result for each WCAG criterion. Numbers in brackets are WCAG success criteria. Requirements marked *own rule* go beyond WCAG and Home Assistant's guidelines.

| ID | Status | Requirement |
|---|---|---|
| A11Y-1 | done | All functions work by keyboard with a visible focus. Expand buttons expose `aria-expanded` and name the device. |
| A11Y-2 | done | Touch targets are at least 44 × 44 px (2.5.5, AAA). Automated checks find no WCAG 2.2 AA violations in light and dark themes. |
| A11Y-3 | done | Animations, such as the sliding panel, respect `prefers-reduced-motion`. |
| A11Y-4 | done | Dialogs are native modal dialogs with a name. The page behind them cannot be reached by keyboard and does not scroll. A dialog never opens again by itself, and closes if the card leaves the page. |
| A11Y-5 | done | Every WCAG 2.2 criterion of level A and AA is met, or accessibility.md names the gap and its reason. "The automated check finds nothing" is not proof on its own. The automated check covers every state of the card, not only the list. |
| A11Y-6 | done | The focus follows the visual order, top to bottom (2.4.3), and Tab leaves the card again (2.1.2). If a focused control disappears, the focus moves to a control that is still there, never to the start of the page. |
| A11Y-7 | done | The focused control is never covered by other content, such as the bar at the bottom of the card (2.4.11). *Own rule:* it is fully visible, not only in part. |
| A11Y-8 | done | The focus indicator is at least 2 px thick and has a contrast of at least 3:1 to what is next to it (1.4.11). |
| A11Y-9 | done | Every dialog and panel has a role, a name and a visible close button (4.1.2). The focus moves into it when it opens and back to the control that opened it when it closes, unless the user chose to go elsewhere. Esc, the close button and a tap next to it close it. Closing never discards input. |
| A11Y-10 | done | Text has a contrast of at least 4.5:1, large text 3:1 (1.4.3). This includes faded and dimmed rows. |
| A11Y-11 | done | Icons with a meaning, the bars, borders of input fields and the look of states such as "on" have a contrast of at least 3:1 (1.4.11), including in faded and dimmed rows. Disabled controls are exempt. |
| A11Y-12 | done | Colour is never the only signal (1.4.1): a number, a text or a shape says the same. |
| A11Y-13 | done | With text at 200 %, by zoom or by larger text alone, nothing overlaps or gets cut off, and all functions stay usable (1.4.4). A name may end with "…" if the details show it in full. |
| A11Y-14 | done | At a width of 320 px, and at 320 × 256 px (400 % zoom on a small desktop screen), nothing scrolls sideways and all functions stay usable (1.4.10). This includes panels and dialogs. |
| A11Y-15 | done | With the text spacing of 1.4.12, nothing overlaps or gets cut off. The exception for names in A11Y-13 applies. |
| A11Y-16 | done | Screen readers learn about results without a change of focus (4.1.3): the sensor becomes unavailable or comes back, number of devices left by search and filters, no match, and the position among the matches. |
| A11Y-17 | done | Changes of live values, such as signal strength or data rate, are never announced. |
| A11Y-18 | done | The structure is available without seeing it (1.3.1, 1.3.2): the title and groups are headings, devices are nested lists whose depth matches the tree, and reading order matches the visual order. With grouping (TREE-7), each group is a nested list below its name. |
| A11Y-19 | done | Every control has a role and a name that contains its visible text (2.5.3, 4.1.2). States that are visible are also exposed: expanded, selected, search match, filter on, warning. |
| A11Y-20 | done | Every input field has a visible label that does not disappear while typing (3.3.2). A placeholder is not a label. |
| A11Y-21 | done | With forced colours, such as the Windows contrast themes, bars, connector lines, states, focus and the edges of buttons and dialogs stay visible. *Own rule.* |
| A11Y-22 | done | If the card uses another language than the page, its content carries the right `lang` (3.1.2). All words of the card are then in that language. |

### Usability

These are our own rules. Where Home Assistant has a guideline, the rule links to it.

| ID | Status | Requirement |
|---|---|---|
| USE-1 | done | The card looks and behaves like Home Assistant: `ha-card`, Material Design Icons through `ha-icon`, sentence case, and [theme variables](https://contributors.home-assistant.io/design/foundations/color/) for every colour. Fixed colours are only fallbacks and the shade behind dialogs. |
| USE-2 | done | The card works with any theme, see [Themes](#themes). |
| USE-3 | done | The phone comes first: every function works at 320 px with one finger. Nothing is reachable by hover only, so whatever a tooltip says is also available by tapping or as text. |
| USE-4 | done | Without any option the card shows the mesh, or says what is missing. |
| USE-5 | done | [Empty](https://contributors.home-assistant.io/design/patterns/empty-states/), [loading](https://contributors.home-assistant.io/design/patterns/loading/) and [error](https://contributors.home-assistant.io/design/patterns/errors/) states say what is going on and, if the user can do something, what. The card never says that there is no mesh while the sensor is only unavailable. |
| USE-6 | done | Active search, filters, problem and selection are visible without opening a panel, and one control resets all of them. |
| USE-7 | done | Texts are short: a button label has at most 30 characters without inserted names and numbers, a sentence at most 20 words. Both languages. |
| USE-8 | done | The layout does not jump: new live values, opening a panel, selecting a device or collapsing a branch never move the control that was just used. |
| USE-9 | done | What an icon warns about can also be read as text in the details of the device. |

### Themes

Every theme for Home Assistant sets the same variables. The card supports themes through these variables only, never through the name of a theme. [themes.md](themes.md) lists them.

| ID | Status | Requirement |
|---|---|---|
| THEME-1 | done | Every colour comes from a theme variable or is mixed from them. Fixed colours are only fallbacks and the shade behind dialogs. |
| THEME-2 | done | If the colours of a theme have enough contrast to each other, so have those of the card: 4.5:1 for text, 3:1 for graphics. Checked in the default light and dark theme, in a theme with its own colours and in one with translucent cards. |
| THEME-3 | done | With translucent cards, as in "glass" themes, nothing shines through panels, dialogs, the selection bar and badges. The card itself stays translucent, as the theme intends. This also holds if the page colour is transparent. |
| THEME-4 | done | Panels and dialogs use `--ha-dialog-surface-background` if the theme sets it, otherwise the card colour, like the dialogs of Home Assistant. |
| THEME-5 | done | All text uses the font of the theme. Text sizes, and the round corners of buttons, panels and dialogs, are fixed on purpose: they belong to the layout that A11Y-13 to A11Y-15 check. |

### Language

| ID | Requirement |
|---|---|
| I18N-1 | English and German are included, with all visible texts and accessible names. This includes configuration errors, the card picker and the visual editor. Other languages fall back to English. |
| I18N-2 | Dates, relative times and numbers use the platform's `Intl` functions. |

### Performance

| ID | Requirement |
|---|---|
| PERF-1 | The tree is recalculated only when the source or the language changes. Unrelated state changes cause no re-render. |
| PERF-2 | The tree for 200 devices is built in under 100 ms on the CI runner. |
| PERF-3 | The bundle is at most 60 kB gzipped, including Lit. |
| PERF-4 | An update with new data loses neither the focus nor the scroll position. |

## 4. Configuration

```yaml
type: custom:wifi-tree-card
```

No option is required.

| Option | Type | Default | Description |
|---|---|---|---|
| `entity` | string | detected | Topology sensor of FRITZ! Mesh |
| `title` | string | "Wi-Fi mesh" (translated) | Card title |
| `language` | string | from Home Assistant | Override the language |
| `show_offline` | boolean | `true` | Show devices that are offline or have no known connection |
| `show_wifi_standard` | boolean | `false` | Show "up to" with the Wi-Fi standard in the row of each Wi-Fi device (ROW-8) |
| `group_by_connection` | boolean | `false` | Group devices under a line with their kind of connection (TREE-7) |
| `sort_by` | string | `name` | `name` or `ip`: order within each level and group (TREE-8). `ip` also shows the IP address in the row |
| `report_wifi_repeaters` | boolean | `true` | List repeaters that are connected by Wi-Fi as a problem |
| `thresholds.good` | number | `-65` | Signal strength in dBm from which a signal is good |
| `thresholds.weak` | number | `-75` | Signal strength in dBm from which a signal is weak; below is poor |
| `thresholds.slow_uplink` | number | `150` | Data rate in Mbit/s below which the connection of a repeater is slow |

- All options are editable in the dashboard's visual editor.
- `show_wifi_standard`, `group_by_connection` and `sort_by` are the starting point. Everyone can change them for their own browser in the card (VIEW-1).
- Invalid values (for example `weak` above `good`) raise a clear configuration error.
- Offline repeaters are always shown, because they are a problem.

## 5. Signal strength

| Level | Default range | Bars |
|---|---|---|
| Good | −65 dBm or more | 3, or 4 from −55 |
| Weak | −75 to −66 dBm | 2 |
| Poor | below −75 dBm | 1 |
| Unknown | no value | 0 |

These limits are common rules of thumb, not values from FRITZ!. The repeater or the box measures the signal it gets from the device. The device itself may show another value.

A repeater has no signal strength here, because the topology sensor does not contain it.

## 6. Acceptance for 1.0

- Every requirement above has at least one automated test or check in CI that names its ID, or accessibility.md says why it cannot be tested.
- No accessibility or usability requirement is open without a reason in accessibility.md.
- A new user gets from installation to a visible tree using only the README.
- Feedback from at least three installations with a real FRITZ! mesh.
