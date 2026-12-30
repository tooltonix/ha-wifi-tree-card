# Changelog

## [0.6.2](https://github.com/tooltonix/ha-wifi-tree-card/compare/v0.6.1...v0.6.2) (2026-12-30)

Corrections from a review of the whole card. A choice under **View** no longer gets lost with several cards or tabs. Sorted by IP address, offline devices and the box show their address too. Devices of a repeater that the source lists twice stay visible, and closing the details leads back to the row in more browsers.


### Bug Fixes

* keep the chosen view in step between cards, and four smaller corrections ([#26](https://github.com/tooltonix/ha-wifi-tree-card/issues/26)) ([4feb0c2](https://github.com/tooltonix/ha-wifi-tree-card/commit/4feb0c27591875a3fca6662117f3440b631ef0c3))

## [0.6.1](https://github.com/tooltonix/ha-wifi-tree-card/compare/v0.6.0...v0.6.1) (2026-12-30)

Correction: the value called "In use right now" is the speed a connection runs at, not its traffic. It is called "Current speed" now. The sum for all devices of a repeater is gone, because adding up speeds says nothing about traffic.


### Bug Fixes

* call the current speed of a connection what it is, and drop the sum for repeaters ([#23](https://github.com/tooltonix/ha-wifi-tree-card/issues/23)) ([18d3b42](https://github.com/tooltonix/ha-wifi-tree-card/commit/18d3b4214738776e820061a6c859a81e89f55ec6))

## [0.6.0](https://github.com/tooltonix/ha-wifi-tree-card/compare/v0.5.0...v0.6.0) (2026-12-30)

Repeaters that belong to the mesh have a symbol of their own now, and the details call them mesh repeater. The button for search and filters shows a funnel, so it is easier to tell from the button for the view.


### Features

* show repeaters in the mesh with a symbol of their own, and a funnel for the filter ([#21](https://github.com/tooltonix/ha-wifi-tree-card/issues/21)) ([deff786](https://github.com/tooltonix/ha-wifi-tree-card/commit/deff786d2859f63f9e6192ba750d7d5de2576513))

## [0.5.0](https://github.com/tooltonix/ha-wifi-tree-card/compare/v0.4.0...v0.5.0) (2026-12-30)

A new round button opens the panel View. There you group the devices by connection, sort them by IP address and show the Wi-Fi standard, without the editor. The browser remembers your choice, so a phone can look different from a computer. The options of the card stay the starting point.


### Features

* change the look of the list in a panel of its own ([#19](https://github.com/tooltonix/ha-wifi-tree-card/issues/19)) ([7de5740](https://github.com/tooltonix/ha-wifi-tree-card/commit/7de57405a7d40dc2b21f5da4f0fc60dc59c3fe78))

## [0.4.0](https://github.com/tooltonix/ha-wifi-tree-card/compare/v0.3.0...v0.4.0) (2026-12-30)

The details show the way to the FRITZ!Box as a small tree now, with the box at the top and the device at the bottom. The small number on the symbol of devices far down in the tree is gone, because it looked like a warning.


### Features

* show the way to the FRITZ!Box as a tree, from the box down to the device ([#17](https://github.com/tooltonix/ha-wifi-tree-card/issues/17)) ([9e34c91](https://github.com/tooltonix/ha-wifi-tree-card/commit/9e34c911cc1bc1a2dd4ad3805cceacb952cdafd4))

## [0.3.0](https://github.com/tooltonix/ha-wifi-tree-card/compare/v0.2.1...v0.3.0) (2026-12-30)

Devices can now be grouped by connection (LAN, 2.4, 5 or 6 GHz), sorted by IP address, and shown with their Wi-Fi standard. Three new options turn this on, also in the visual editor: `group_by_connection`, `sort_by` and `show_wifi_standard`. Devices in the Wi-Fi guest network carry a mark, which was not yet checked with a real guest network. The details of a repeater show what its devices use together right now. The number of a deep level is easier to read in offline and faded rows.


### Features

* group and sort devices, mark guests, show the Wi-Fi standard and the traffic of repeaters ([#15](https://github.com/tooltonix/ha-wifi-tree-card/issues/15)) ([99ffb28](https://github.com/tooltonix/ha-wifi-tree-card/commit/99ffb28f58b55ebace00b8c7db3f5f49ca3ce355))

## [0.2.1](https://github.com/tooltonix/ha-wifi-tree-card/compare/v0.2.0...v0.2.1) (2026-12-30)

Corrections: the way to the FRITZ!Box is only shown if it is known, a hint about a poor signal never contains an empty name, and rates just below 1 Gbit/s are written as 1 Gbit/s.


### Bug Fixes

* show the way to the FRITZ!Box only if it is known, and never an empty name in a hint ([#13](https://github.com/tooltonix/ha-wifi-tree-card/issues/13)) ([96bb03a](https://github.com/tooltonix/ha-wifi-tree-card/commit/96bb03a14143b1b33f60feebae12601dfd5733f0))

## [0.2.0](https://github.com/tooltonix/ha-wifi-tree-card/compare/v0.1.1...v0.2.0) (2026-12-30)

New: tap the IP address in the details to open the web page of a device. The way to the FRITZ!Box is now a list that is easy to read on a phone, and the page behind an open dialog no longer scrolls.


### Features

* open the web page of a device from its IP address ([#12](https://github.com/tooltonix/ha-wifi-tree-card/issues/12)) ([a6b29da](https://github.com/tooltonix/ha-wifi-tree-card/commit/a6b29dabf04d00952e403a729d0179d83271b3b5))


### Bug Fixes

* keep the page behind a dialog from scrolling ([a6b29da](https://github.com/tooltonix/ha-wifi-tree-card/commit/a6b29dabf04d00952e403a729d0179d83271b3b5))
* list the way to the FRITZ!Box with one stop per line ([#10](https://github.com/tooltonix/ha-wifi-tree-card/issues/10)) ([98e5b3c](https://github.com/tooltonix/ha-wifi-tree-card/commit/98e5b3c7c081ce4b8d569c388cde8d7cf0bad0c6))

## [0.1.1](https://github.com/tooltonix/ha-wifi-tree-card/compare/v0.1.0...v0.1.1) (2026-12-30)

The card is the same as in 0.1.0. This release follows the first complete check for the default catalog.


### Documentation

* record the check of the installation ([#8](https://github.com/tooltonix/ha-wifi-tree-card/issues/8)) ([08cf92a](https://github.com/tooltonix/ha-wifi-tree-card/commit/08cf92ac47a153e0b27a9cadbf47ac964f253da5))

## 0.1.0 (2026-12-30)

First release. The card needs the integration [FRITZ! Mesh](https://github.com/werthdavid/homeassistant-fritzmesh). It was tested in Home Assistant with invented data, not yet with a real FRITZ!Box.


### Features

* show the FRITZ!Box, repeaters, switches and devices as an indented list with connection, data rate and signal strength ([#2](https://github.com/tooltonix/ha-wifi-tree-card/issues/2), [#3](https://github.com/tooltonix/ha-wifi-tree-card/issues/3))
* list problems with a likely cause and a next step ([#3](https://github.com/tooltonix/ha-wifi-tree-card/issues/3))
* search by name, IP or MAC address, and filter by repeater, area, connection, band and state ([#3](https://github.com/tooltonix/ha-wifi-tree-card/issues/3))
* show details of a device with its way to the FRITZ!Box ([#3](https://github.com/tooltonix/ha-wifi-tree-card/issues/3))
* English and German, visual editor ([#3](https://github.com/tooltonix/ha-wifi-tree-card/issues/3))
