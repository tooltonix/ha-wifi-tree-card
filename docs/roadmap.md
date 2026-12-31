# Roadmap

Each version is usable on its own.

## 0.1 – List, problems, filters

- [x] Project setup, CI, demo
- [x] Specification, decisions, comparison
- [x] Topology sensor of FRITZ! Mesh as the first source
- [x] Tree of the box, repeaters, switches and devices
- [x] Rows with connection, data rate and signal strength
- [x] Details, search, filters, problems
- [x] English and German, visual editor
- [x] End-to-end tests in Home Assistant
- [x] Accessibility: every criterion of WCAG 2.2 A and AA checked
- [x] README checked by following it in a fresh Home Assistant

## 0.2 – Details

- [x] Way to the FRITZ!Box as a list
- [x] Link to the web page of a device
- [x] The page behind a dialog does not scroll

## 0.3 – Grouping, sorting, guest network

- [x] Devices grouped by kind of connection (TREE-7)
- [x] Sorting by name or IP address (TREE-8)
- [x] Wi-Fi standard in the row, optional (ROW-8)
- [x] Mark for devices in the guest network (ROW-9)
- [x] Rate in use by the devices of a box, repeater or switch, in the details (removed in 0.6.1)

## 0.4 – Way as a tree

- [x] Way to the FRITZ!Box as a tree, from the box down to the device
- [x] No number for deep levels in the list any more

## 0.5 – View

- [x] Change grouping, sorting and the Wi-Fi standard in the card, in a panel of its own

## 0.6 – Mesh symbol

- [x] Repeaters in the mesh have a symbol of their own and are called mesh repeater
- [x] A funnel for the filter button, because its lines looked like sorting next to the button for the view

## 0.6.1 – Current speed

- [x] The current speed of a connection is no longer called usage, and the sum for the devices of a repeater is gone (DET-5)

## 0.6.2 – Review

- [x] Review of the whole card before it goes to the default catalog, with corrections only

## Default catalog

- [x] First release, checked with `hacs/action` without exceptions
- [x] Apply for the default catalog, accepted on 2026-12-31 ([hacs/default#17712](https://github.com/hacs/default/pull/17712))
- [x] Shorten the installation in the README: searching in the Marketplace is enough

The next milestones have no version number yet.

## Second source

The action `fritz.get_mesh_info` of the built-in FRITZ!Box Tools (SRC-6) returns the raw mesh data and the list of hosts. It was merged into the development branch of Home Assistant on 2026-12-07 ([core#172798](https://github.com/home-assistant/core/pull/172798)) and is not in 2026.12.4. We expect it in 2027.1, which is not confirmed. With it, FRITZ! Mesh becomes optional: it stays as the source for older versions of Home Assistant.

- [ ] Check that a stable release contains the action, and test it with a real FRITZ!Box
- [ ] Build the tree from the raw data: repeaters behind repeaters, switches, stale connections
- [ ] Ask again regularly while the card is visible, because an action does not report changes by itself
- [ ] Say what to do if the user may not read the data: only administrators may, unless an option of FRITZ!Box Tools allows it for everyone (compare SRC-2)
- [ ] Choose the source automatically, with an option to set it
- [ ] README: FRITZ!Box Tools is enough, FRITZ! Mesh only for older versions

Values that only the raw data has:

- [ ] Signal strength of repeaters, also for the problems
- [ ] Channel, how busy it is, and the distance between signal and noise
- [ ] When a device was last connected
- [ ] A reliable mark for the guest network, also for devices by cable (ROW-9)
- [ ] Blocked internet access and available updates

## Later

- Several FRITZ!Box meshes in one card
- Changes since yesterday: new devices, devices that moved to another repeater
- Suggestions where a repeater would help

## 1.0

- [ ] No open accessibility or usability requirement without a documented reason
- [ ] Feedback from at least three installations with a real FRITZ! mesh
- [ ] Check the guest mark (ROW-9) with a real guest network

## Definition of done

A change is done when its tests name the requirement, CI is green, the documentation is updated and both languages are complete. A change to the interface also passes the accessibility checks, was looked at in a browser in the states it touches, and leaves [accessibility.md](accessibility.md) correct.
