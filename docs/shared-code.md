# Shared code

`src/shared/` contains general code that is not about Wi-Fi or FRITZ!. Most of it comes from [ha-zigbee-tree-card](https://github.com/tooltonix/ha-zigbee-tree-card), commit `c5a2e1a` (version 0.5.2, MIT licence, same owner). See [ADR 5](adr/0005-shared-code.md) for the reasons.

| File | From | Changes |
|---|---|---|
| `localizer.ts` | `src/i18n/index.ts` | The tables of texts are an argument, the keys with a plural follow from them. Without percent and relative times. Numbers with a limit of digits |
| `search.ts` | `src/model/search.ts` | Works with items of any kind. The filters stayed out |
| `config.ts` | `src/config.ts` | Only the checks for single values, with a function for the error |
