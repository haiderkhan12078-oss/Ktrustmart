import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ command, mode }) => ({
  base: command === 'build' && mode !== 'demo' ? '/static/app/' : '/',
  plugins: [
    react(),
    mode === 'demo' && {
      name: 'public-design-demo',
      transformIndexHtml(html) {
        return html.replace('<html lang="en">', '<html lang="en" class="design-demo">')
          .replace(/<title>.*?<\/title>/, '<title>KTrustmart.shop | Design demo</title>')
          .replace(/<meta name="description"[^>]+>/,
            '<meta name="description" content="Explore a home essentials design demo. Sample products only. Orders and payments are disabled." />');
      },
    },
  ],
  server: { host: '127.0.0.1', port: 5173, proxy: { '/api': 'http://127.0.0.1:8000', '/admin': 'http://127.0.0.1:8000', '/static': 'http://127.0.0.1:8000' } },
}));
