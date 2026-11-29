import {defineConfig} from 'cypress';

export default defineConfig({
  video: false,
  viewportWidth: 1500,
  viewportHeight: 900,
  e2e: {
    baseUrl: 'http://localhost:9000'
  }
});
