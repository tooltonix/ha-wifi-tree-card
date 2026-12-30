import { type Key, localizer } from './i18n';

/** Schema for the built-in form of the visual editor. */
export function configForm(language: string) {
  const { t } = localizer(language);
  const number = (name: string, min: number, max: number) => ({
    name,
    selector: { number: { min, max, mode: 'box' } },
  });
  return {
    schema: [
      { name: 'title', selector: { text: {} } },
      {
        name: 'entity',
        selector: { entity: { filter: { integration: 'fritzmesh', domain: 'sensor' } } },
      },
      { name: 'show_offline', default: true, selector: { boolean: {} } },
      { name: 'report_wifi_repeaters', default: true, selector: { boolean: {} } },
      {
        // Not `expandable`: an open one refers to an element that does not exist (aria-controls).
        type: 'grid',
        name: 'thresholds',
        schema: [
          number('good', -120, -1),
          number('weak', -120, -1),
          number('slow_uplink', 1, 10_000),
        ],
      },
      {
        name: 'language',
        selector: {
          select: {
            mode: 'dropdown',
            options: [
              { value: 'en', label: 'English' },
              { value: 'de', label: 'Deutsch' },
            ],
          },
        },
      },
    ],
    computeLabel: (schema: { name: string }) => t(`editor_${schema.name}` as Key),
  };
}
