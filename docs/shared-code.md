# Shared code

`src/shared/` contains general code that is not about Wi-Fi or FRITZ!. Most of it comes from [ha-zigbee-tree-card](https://github.com/tooltonix/ha-zigbee-tree-card), commit `c5a2e1a` (version 0.5.2, MIT licence, same owner), `scroll-lock.ts` from version 0.5.4. See [ADR 5](adr/0005-shared-code.md) for the reasons.

| File | From | Changes |
|---|---|---|
| `localizer.ts` | `src/i18n/index.ts` | The tables of texts are an argument, the keys with a plural follow from them. Without percent and relative times. Numbers with a limit of digits |
| `search.ts` | `src/model/search.ts` | Works with items of any kind. The filters stayed out |
| `config.ts` | `src/config.ts` | Only the checks for single values, with a function for the error |
| `announcer.ts` | `src/zigbee-tree-card.ts` | The status messages for screen readers as a class of their own |
| `focus.ts` | `src/zigbee-tree-card.ts` | Remembering and restoring the focus as a class of its own |
| `toolbar.ts` | `src/zigbee-tree-card.ts` | One round button, with its number and description as arguments |
| `panel.ts` | `src/panel.ts` | All texts are arguments. The frame can be used without the number of entries. A disabled button keeps its focus outline, there since 0.5.3 too |
| `fields.ts` | `src/filter-panel.ts` | Dropdowns and check boxes for any choice. A disabled check box keeps its focus outline, there since 0.5.3 too |
| `sheet.ts` | `src/details.ts` | Title, warnings, facts and buttons are arguments |
| `scroll-lock.ts` | `src/scroll-lock.ts` | None |
| `tree-styles.ts` | `src/list.ts` | Styles of rows, branches and bars, without those for batteries and for the number of a deep level |
| `card-styles.ts` | `src/zigbee-tree-card.ts` | Styles of the header, messages and the bar at the bottom, without those for the scan |

The prefix of the internal style variables is `--tc-` instead of `--ztc-`.
