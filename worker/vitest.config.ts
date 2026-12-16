import { defineConfig } from 'vitest/config';

// Mỗi file test chạy một `wrangler dev` riêng nên cần thời gian khởi động.
export default defineConfig({ test: { testTimeout: 15_000 } });
