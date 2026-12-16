// Chụp ảnh nền và poster từ mô hình trong game vào marketing/mvp1/. Chạy `pnpm studio`, mở địa chỉ in ra rồi đợi trang báo
// xong.
import { Buffer } from 'node:buffer';
import console from 'node:console';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath, URL } from 'node:url';
import { createServer } from 'vite';

const FILES = ['caravan-chaos-background-1920x1080.png', 'caravan-chaos-poster-art-1080x1920.png', 'caravan-chaos-poster-ad-1080x1920.png'];
const out = new URL('../../marketing/mvp1/', import.meta.url);

const server = await createServer({
  root: fileURLToPath(new URL('..', import.meta.url)),
  server: { port: 5184, strictPort: true },
  plugins: [{
    name: 'studio',
    configureServer({ middlewares }) {
      middlewares.use('/save/', (request, response) => {
        const name = FILES.find((file) => request.url === `/${file}`);
        if (name === undefined || request.method !== 'POST') return void response.writeHead(404).end();
        const parts = [];
        request.on('data', (part) => parts.push(part));
        request.on('end', async () => {
          await writeFile(new URL(name, out), Buffer.concat(parts));
          console.log(`đã ghi marketing/mvp1/${name}`);
          response.writeHead(204).end();
        });
      });
    },
  }],
});
await server.listen();
console.log('Mở http://localhost:5184/tools/studio.html');
