import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.caravanchaos.app',
  appName: 'Caravan Chaos',
  webDir: 'dist',
  backgroundColor: '#2a1b11',
  plugins: {
    // Chữ trên thanh trạng thái màu sáng vì nền game tối.
    SystemBars: { style: 'DARK' },
  },
};

export default config;
