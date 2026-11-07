import { defineConfig } from 'wxt';

// See https://wxt.dev/api/reference/wxt/interfaces/inlineconfig.html
export default defineConfig({
  manifestVersion: 3,
  manifest: {
    name: 'formfill',
    description: 'Personal autofill extension for web forms',
    version: '0.1.0',
    permissions: ['storage', 'activeTab'],
    browser_specific_settings: {
      gecko: {
        id: 'formfill@local',
        strict_min_version: '109.0',
      },
    },
  },
});
