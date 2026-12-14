import { defineConfig } from 'wxt';

// See https://wxt.dev/api/reference/wxt/interfaces/inlineconfig.html
export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'JSON Toolkit',
    description: 'Local-first JSON formatter, viewer, diff and code generator. Data never leaves your browser.',
    action: { default_title: '打开 JSON Toolkit' },
  },
});
