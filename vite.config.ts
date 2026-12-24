import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    target: 'es2022',
    rolldownOptions: {
      input: {
        main: 'index.html',
        'uring-policy': 'work/uring-policy/index.html',
        'yld-analysis': 'work/yld-analysis/index.html',
        driftsafe: 'work/driftsafe/index.html',
      },
    },
  },
});
