import { defineConfig } from '@playwright/test';

// Tests run against the built site (astro build + preview), in the Chrome installed on this
// machine. SwiftShader lets headless Chrome draw WebGL without a GPU, so the 3D tests can run.
export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  timeout: 60_000,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4442',
    channel: 'chrome',
    launchOptions: { args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] },
  },
  webServer: {
    command: 'npm run build && npm run preview',
    url: 'http://localhost:4442',
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
