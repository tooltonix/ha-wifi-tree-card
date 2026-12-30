<img src="docs/images/logo.png" width="96" alt="Logo of WiFi Tree Card: a leaf with Wi-Fi waves">

# WiFi Tree Card

> **This card needs the integration [FRITZ! Mesh](https://github.com/werthdavid/homeassistant-fritzmesh).** Install and set it up first. Without it, the card has nothing to show.

Your FRITZ!Box mesh on a Home Assistant dashboard, as a compact list for the phone: which device connects where, and how well.

It is for everyone with a FRITZ!Box and at least one repeater who wants to know which device uses which repeater, how good its connection is, and where a problem probably is.

**[Try the demo](https://tooltonix.github.io/ha-wifi-tree-card/)** (all devices in it are invented)

> **Status:** early, version 0.x. It is tested with invented data in a real Home Assistant. So far it runs with **one real FRITZ! mesh**. See the [roadmap](docs/roadmap.md).

## What it shows

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/list-dark.png">
  <img src="docs/images/list-light.png" width="560" alt="The card: an indented list with the FRITZ!Box, its repeaters, a switch and their devices. Each row has the kind of connection, the data rate and, on Wi-Fi, the signal strength with bars. Round buttons for problems, view and filters are at the top.">
</picture>

- The FRITZ!Box, its repeaters and switches, and the devices connected to them. Repeaters in the mesh have a symbol of their own. You can collapse and expand branches.
- How each device is connected: LAN, or Wi-Fi with its band.
- The negotiated data rate, and the signal strength of Wi-Fi devices as a number and as bars.
- For each repeater and switch: its own connection, how fast it is, and how many devices use it.
- Devices without a connection, under **No connection reported**.
- Devices on the guest network have a suitcase icon and the text **Guest**.
- Optional: group the devices by connection, sort them by IP address, and show the Wi-Fi standard. The round button **View** changes this in the card. The browser remembers it, so a phone can look different from a computer.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/grouped-dark.png">
  <img src="docs/images/grouped-light.png" width="560" alt="The card with devices grouped by connection: groups named LAN, Wi-Fi 2.4 GHz and Wi-Fi 5 GHz under the repeaters. The rows show the Wi-Fi standard, and one device is marked Guest.">
</picture>

A value that the FRITZ!Box does not report is shown as "–", never as 0.

### Problems and filters

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/problems-dark.png">
  <img src="docs/images/problems-light.png" width="300" alt="The panel with problems: a repeater that is offline with its likely cause and a next step, and more kinds of problems.">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/filters-dark.png">
  <img src="docs/images/filters-light.png" width="300" alt="The panel with search and filters: a search field, lists of repeaters and areas to choose from, LAN and Wi-Fi, bands, and weak signals. Weak signals are chosen, which leaves 5 of 24 devices.">
</picture>

- **Problems:** repeaters and switches that are offline, slow links of repeaters and switches, poor signals, and repeaters on Wi-Fi instead of LAN. Tap an entry to see the devices, with the likely cause and a next step. The tree then shows only these devices.
- **Search** by name, IP or MAC address, and **filters** for repeater, area, LAN or Wi-Fi, band, weak signal and devices that are not connected.

The causes are likely ones, not certain ones. 2.4 GHz alone does not count as a problem.

### Details

Tap a device to see its way to the FRITZ!Box, its connection, addresses, area and model, and the likely cause of a problem. For the box, a repeater or a switch, it also shows the rate that its devices use together at the moment. The IP address of a connected device opens its web page, if it has one. From there you can open its entity or, as an administrator, its device page. The card is available in English and German.

**The card only reads.** It restarts, blocks and changes nothing.

## Requirements

- Home Assistant 2026.11 or newer.
- The integration [FRITZ! Mesh](https://github.com/werthdavid/homeassistant-fritzmesh), set up with your FRITZ!Box. The card was developed for version 1.3.8.

For more-info, FRITZ! Mesh must create entities for the devices. That is its default. The list works without them.

The built-in integration FRITZ!Box Tools is not enough. Support for it is [planned](docs/roadmap.md).

<!-- ha-marketplace:exclude-start -->
## Installation

First install [FRITZ! Mesh](https://github.com/werthdavid/homeassistant-fritzmesh#installation) and add it under **Settings > Devices & services**. Then install this card.

### From the Marketplace

The Marketplace is built into Home Assistant since version 2026.11 and replaces HACS. You need administrator rights.

The card is not in the default catalog yet. Add it from its link, which needs a GitHub account:

[![Open your Home Assistant instance and open this repository in the Marketplace.](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=tooltonix&repository=ha-wifi-tree-card&category=plugin)

Or by hand:

1. Go to **Settings > Marketplace** and choose **Add from link**.
2. Enter `https://github.com/tooltonix/ha-wifi-tree-card` and the type **Dashboard**. Connect your GitHub account if you are asked to.

Then:

1. Open **WiFi Tree Card** in the Marketplace and choose **Install**.
2. Reload the browser page.

New versions appear under **Settings > Updates**.

### Manual

1. Download `wifi-tree-card.js` from the [latest release](https://github.com/tooltonix/ha-wifi-tree-card/releases).
2. Copy it to `/config/www/`. If you had to create the `www` folder, restart Home Assistant.
3. Go to **Settings > Dashboards**, open the menu at the top right and choose **Resources**.
4. Add `/local/wifi-tree-card.js` as a **JavaScript module**.
5. Reload the browser page.

To update, replace the file and clear the browser cache.
<!-- ha-marketplace:exclude-end -->

## Add the card

Edit a dashboard, choose **Add card** and pick **WiFi Tree Card**. Or add it as YAML:

```yaml
type: custom:wifi-tree-card
```

You need nothing else. The card finds the topology sensor of FRITZ! Mesh by itself, also after you renamed it.

## Options

No option is required. You can also set these in the visual editor. `show_wifi_standard`, `group_by_connection` and `sort_by` are the starting point: everyone can change them for their own browser under **View** in the card.

| Option | Default | Description |
|---|---|---|
| `title` | "Wi-Fi mesh" (translated) | Card title |
| `entity` | found automatically | Topology sensor of FRITZ! Mesh. Only needed if you have more than one. |
| `show_offline` | `true` | Show devices that are not connected. Repeaters and switches always stay visible. |
| `show_wifi_standard` | `false` | Show "up to" with the Wi-Fi standard in the row of each device on Wi-Fi |
| `group_by_connection` | `false` | Group the devices under the box, each repeater and each switch by their kind of connection: LAN, Wi-Fi bands, not reported, offline |
| `sort_by` | `name` | `name` or `ip`. With `ip`, the rows also show the IP address. Numbers are compared as numbers, so `.9` comes before `.10`. |
| `report_wifi_repeaters` | `true` | List repeaters on Wi-Fi under **Problems**, as a hint |
| `thresholds.good` | `-65` | Signal in dBm from which it is good |
| `thresholds.weak` | `-75` | Signal in dBm from which it is weak. Below it is poor. Must be lower than `good`. |
| `thresholds.slow_uplink` | `150` | Data rate in Mbit/s below which the link of a repeater or switch is slow |
| `language` | from Home Assistant | `en` or `de`. Other languages use English texts. |

Example:

```yaml
type: custom:wifi-tree-card
title: Home network
report_wifi_repeaters: false
thresholds:
  good: -60
  weak: -72
```

## What the values mean

- **Data rate:** the rate that both sides negotiated. The slower direction counts for problems and colours. The rate in use at the moment is only in the details, because it is low whenever a device is idle.
- **Signal:** in dBm. Closer to 0 is better, so -50 is stronger than -80. FRITZ! Mesh has no signal for repeaters.
- **Rate in use by its devices:** what all devices connected to a box, repeater or switch use together right now. The source does not say which direction is which.
- **Wi-Fi standard:** shown as "up to", because the source knows what both ends support, not what they use.
- **Guest:** a device on the Wi-Fi guest network is marked by the name of the access point. A device connected by cable to a guest port is not marked. The guest mark is not yet checked with a real guest network.
- **Age:** FRITZ! Mesh asks the FRITZ!Box every 60 seconds by default. The card shows what it reports.

## Troubleshooting

**The card is not found** ("Custom element doesn't exist"). Check that the resource is listed with the type JavaScript module. Then reload the page without the browser cache. In the Home Assistant app, reset the frontend cache in the app settings, or restart the app.

**"No mesh found."** FRITZ! Mesh is missing or not set up. Look for it under **Settings > Devices & services**.

**"FRITZ! Mesh has no data right now."** The integration is there, but its sensor is unavailable. Wait a minute after a start of Home Assistant. If it stays, check whether FRITZ! Mesh reports an error under **Settings > Devices & services**.

**"No new data since …"** The sensor became unavailable while the card was open. The card keeps the last known state until new data arrives.

**"Entity … contains no mesh."** The option `entity` points to another sensor. Remove it, or choose the topology sensor.

**Devices under "No connection reported".** The FRITZ!Box knows them but reports no connection. They are probably offline or asleep.

**A repeater appears as a device, without the devices behind it.** This happens with repeaters in LAN bridge mode with their own network name. The data is already missing in the sensor, see [issue 27](https://github.com/werthdavid/homeassistant-fritzmesh/issues/27) of FRITZ! Mesh.

**"More info" is missing in the details.** The device has no entity. Check the options of FRITZ! Mesh, it can create entities for all, selected or no devices.

## Difference from the card of FRITZ! Mesh

FRITZ! Mesh comes with a card of its own, and nothing else has to be installed for it. This card needs the integration too and shows the same data in another way.

- **This card adds** problems with a likely cause, search and filters, signal strength in the list, details for each device and branches that collapse.
- **Both cards** group devices by connection, sort them, and mark devices on the guest network. This card sorts by name or IP address.
- **The other card has** sorting by MAC address, own colours and font size, and several ways to add up the data rates of a repeater.

Full table: [docs/comparison.md](docs/comparison.md).

## Themes

The card takes its colours and font from your theme, including dark themes and themes with translucent cards. Details: [docs/themes.md](docs/themes.md).

If something is hard to read with your theme, please [open an issue](https://github.com/tooltonix/ha-wifi-tree-card/issues) with the name of the theme.

## Accessibility

The card targets WCAG 2.2 AA. It is checked with automatic tests and by keyboard in a browser, but **not with real screen readers**. The results and known gaps are listed in [docs/accessibility.md](docs/accessibility.md).

If something does not work for you, for example with a screen reader, with large text or by keyboard, please [open an issue](https://github.com/tooltonix/ha-wifi-tree-card/issues).

## Privacy

The mesh shows which devices are connected, and so which people are probably at home.

- **Every user of your Home Assistant can read the topology sensor**, with all names, IP and MAC addresses. This comes from FRITZ! Mesh and is the same without this card. A dashboard that only some users can see does not change it.
- The card makes no requests to third parties, has no telemetry and loads nothing from the internet. It does not look up manufacturers by MAC address.
- If you tap the IP address of a device, your browser opens the web page of that device. The card sends it nothing.
- The card stores nothing in Home Assistant. In the browser it stores only what you change under **View**, and nothing about devices.
- Do not post the attributes of the sensor or unedited screenshots publicly. The ID of the sensor can contain the IP address of your FRITZ!Box.

## Documentation

| Document | Content |
|---|---|
| [Specification](docs/spec.md) | Goals, behaviour, configuration, acceptance criteria |
| [Comparison](docs/comparison.md) | What the card of FRITZ! Mesh does and what this one adds |
| [Architecture](docs/architecture.md) | Data flow, modules, tree algorithm, tooling |
| [Shared code](docs/shared-code.md) | What comes from ha-zigbee-tree-card and what was changed |
| [Testing](docs/testing.md) | Test-driven workflow, test layers, end-to-end setup |
| [Themes](docs/themes.md) | What follows the theme, variables, limits |
| [Accessibility](docs/accessibility.md) | Target, result for each WCAG criterion, known gaps |
| [Roadmap](docs/roadmap.md) | Milestones and definition of done |
| [Decisions](docs/adr/README.md) | Why the main choices were made |
| [Contributing](CONTRIBUTING.md) | Workflow, commits, releases |

## License

[MIT](LICENSE). The card contains [Lit](https://lit.dev), which has the BSD 3-Clause License.

This is an unofficial project. It is not affiliated with or endorsed by FRITZ! or AVM, or by the project FRITZ! Mesh. FRITZ! and FRITZ!Box are trademarks of their owner.
