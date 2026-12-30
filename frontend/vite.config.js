import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import sharp from 'sharp';

function responsiveImages() {
  return {
    name: 'store-image-sizes',
    apply: 'build',
    enforce: 'post',
    async generateBundle(_, bundle) {
      const images = Object.values(bundle).filter(asset =>
        asset.type === 'asset' && /\.(webp|jpg)$/.test(asset.fileName));
      for (const asset of images) {
        const banner = asset.fileName.includes('/photo-');
        const small = await sharp(asset.source)
          .resize({width: banner ? 760 : 416, withoutEnlargement: true})
          .webp({quality: 76}).toBuffer();
        this.emitFile({type:'asset', fileName: asset.fileName + '.compact.webp', source: small});
      }
    },
    transformIndexHtml(html, {bundle}) {
      const hero = Object.keys(bundle || {}).find(f => f.includes('photo-1600607687939-') && f.endsWith('.webp'));
      if (!hero) return html;
      const base = html.includes('/static/app/assets/') ? '/static/app/' : '/';
      const preload = (path, media) =>
        '<link rel="preload" as="image" fetchpriority="high" media="' + media + '" href="' + base + path + '">';
      return html.replace('</head>', preload(hero + '.compact.webp', '(max-width: 760px)') +
        preload(hero, '(min-width: 761px)') + '</head>');
    }
  };
}

export default defineConfig(({ command, mode }) => ({
  base: command === 'build' && mode !== 'demo' ? '/static/app/' : '/',
  plugins: [
    react(),
    responsiveImages(),
    mode === 'demo' && {
      name: 'public-design-demo',
      transformIndexHtml(html) {
        return html.replace('<html lang="en">', '<html lang="en" class="design-demo">')
          .replace(/<meta name="description"[^>]+>/,
            '<meta name="description" content="Explore a home essentials design demo. Sample products only. Orders and payments are disabled." />');
      },
    },
  ],
  server: { host: '127.0.0.1', port: 5173, proxy: { '/api': 'http://127.0.0.1:8000', '/admin': 'http://127.0.0.1:8000', '/static': 'http://127.0.0.1:8000' } },
}));
