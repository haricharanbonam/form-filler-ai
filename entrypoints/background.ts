import { initBackgroundWorker } from '../src/background/index';

export default defineBackground(() => {
  initBackgroundWorker();
});
