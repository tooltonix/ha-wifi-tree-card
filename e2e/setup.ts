// Prepares a fresh Home Assistant: users, the card as a dashboard resource and dashboards.
import { expect, test } from '@playwright/test';
import { HomeAssistant, saveLogin } from './home-assistant';

// Only for the throwaway test instance.
const WORD = 'test-only-1234';

test('prepare Home Assistant', async ({ baseURL }) => {
  const url = baseURL as string;
  const ha = new HomeAssistant(url);

  await test.step('create the administrator', async () => {
    await expect
      .poll(
        () =>
          fetch(`${url}/api/onboarding`).then(
            (r) => r.status,
            () => 0,
          ),
        {
          timeout: 240_000,
          intervals: [2000],
        },
      )
      .toBe(200);
    const { auth_code } = await ha.request<{ auth_code: string }>('/api/onboarding/users', {
      client_id: `${url}/`,
      name: 'Admin',
      username: 'admin',
      password: WORD,
      language: 'en',
    });
    saveLogin('admin', await ha.exchange(auth_code));
    await ha.request('/api/onboarding/core_config', {});
    await ha.request('/api/onboarding/analytics', {});
    await ha.request('/api/onboarding/integration', {
      client_id: `${url}/`,
      redirect_uri: `${url}/`,
    });
  });

  await test.step('create a user and a read-only user', async () => {
    for (const [role, group] of [
      ['user', 'system-users'],
      ['viewer', 'system-read-only'],
    ] as const) {
      const { user } = await ha.command<{ user: { id: string } }>({
        type: 'config/auth/create',
        name: role,
        group_ids: [group],
        local_only: false,
      });
      await ha.command({
        type: 'config/auth_provider/homeassistant/create',
        user_id: user.id,
        username: role,
        password: WORD,
      });
      saveLogin(role, await ha.login(role, WORD));
    }
  });

  await test.step('add the stand-in for FRITZ! Mesh', async () => {
    const step = await ha.request<{ type: string }>('/api/config/config_entries/flow', {
      handler: 'fritzmesh',
    });
    expect(step.type).toBe('create_entry');
    await expect
      .poll(
        async () => (await ha.command<unknown[]>({ type: 'config/device_registry/list' })).length,
      )
      .toBeGreaterThanOrEqual(20);
  });

  await test.step('add the card and the dashboards', async () => {
    await ha.command({
      type: 'lovelace/resources/create',
      res_type: 'module',
      url: '/local/card/wifi-tree-card.js',
    });
    const card = { type: 'custom:wifi-tree-card' };
    for (const [url_path, cards] of [
      ['wifi-mesh', [card]],
      ['mesh-editor', []],
    ] as const) {
      await ha.command({
        type: 'lovelace/dashboards/create',
        url_path,
        title: url_path,
        mode: 'storage',
      });
      await ha.command({
        type: 'lovelace/config/save',
        url_path,
        config: { views: [{ title: 'Mesh', type: 'masonry', cards }] },
      });
    }
  });
});
