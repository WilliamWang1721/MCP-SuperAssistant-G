// Copyright (c) 2026 andrewngcanton-gif
// SPDX-License-Identifier: GPL-3.0-or-later

import assert from 'node:assert/strict';
import { test } from 'node:test';
import manifest, { buildBrowserSpecificSettings, buildHostPermissions, hasGaConfigured } from './manifest';
import { ManifestParserImpl } from '../packages/dev-utils/lib/manifest-parser/impl';

const envOf = (values: Record<string, string>) => (name: string) => values[name] ?? '';

test('PostHog-only builds never request the Google Analytics host', () => {
  const hasGa = hasGaConfigured(envOf({ CEB_POSTHOG_KEY: 'phc_test' }));
  assert.equal(hasGa, false);
  assert.ok(!buildHostPermissions(hasGa).includes('*://*.google-analytics.com/*'));
});

test('GA host is included only when both GA build keys are present', () => {
  assert.equal(hasGaConfigured(envOf({ CEB_GA_MEASUREMENT_ID: 'G-TEST' })), false);
  assert.equal(hasGaConfigured(envOf({ CEB_GA_API_SECRET: 'secret' })), false);

  const hasGa = hasGaConfigured(envOf({ CEB_GA_MEASUREMENT_ID: 'G-TEST', CEB_GA_API_SECRET: 'secret' }));
  assert.equal(hasGa, true);
  assert.ok(buildHostPermissions(hasGa).includes('*://*.google-analytics.com/*'));
});

test('shipped manifest uses the package version and carries no upstream admin address', () => {
  assert.equal(manifest.version_name, `v${manifest.version}`);
  assert.ok(!JSON.stringify(manifest).includes('admin@mcpsuperassistant.ai'));
});

test('Chrome builds omit browser_specific_settings entirely', () => {
  assert.deepEqual(buildBrowserSpecificSettings(false), {});
});

test('Firefox builds keep a valid project-owned gecko id without the upstream address', () => {
  const settings = buildBrowserSpecificSettings(true);
  const gecko = settings.browser_specific_settings?.gecko;
  assert.ok(gecko, 'gecko settings must be present for Firefox builds');
  assert.equal(gecko.id, 'mcp-superassistant-g@andrewngcanton-gif.github.io');
  assert.match(gecko.id, /^[^@\s]+@[^@\s]+$/);
  assert.deepEqual(gecko.data_collection_permissions.required, ['none']);
  assert.ok(!JSON.stringify(settings).includes('mcpsuperassistant.ai'));
});

test('Safari builds declare strict_min_version and include localhost host permissions', () => {
  const settings = buildBrowserSpecificSettings(false, true);
  assert.deepEqual(settings, {
    browser_specific_settings: {
      safari: {
        strict_min_version: '16.4',
      },
    },
  });

  const hosts = buildHostPermissions(false, true);
  assert.ok(hosts.includes('http://localhost/*'));
  assert.ok(hosts.includes('http://127.0.0.1/*'));
  assert.ok(hosts.includes('*://*.kagi.com/*'));
  assert.ok(!buildHostPermissions(false, false).includes('http://localhost/*'));
});

test('Safari manifest conversion uses background.html, options_ui tab, toolbar action, and omits version_name', () => {
  const parsed = JSON.parse(ManifestParserImpl.convertManifestToString(manifest, false, true));
  assert.deepEqual(parsed.background, { page: 'background.html', persistent: false });
  assert.deepEqual(parsed.options_ui, { page: 'options/index.html', open_in_tab: true });
  assert.equal(parsed.options_page, undefined);
  assert.equal(parsed.version_name, undefined);
  assert.equal(parsed.action?.default_title, 'MCP SuperAssistant G');
  assert.ok(!parsed.permissions.includes('sidePanel'));
});
