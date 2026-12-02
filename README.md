# TrackTheChain Explorer

TrackTheChain mendukung mainnet EVM seperti Ethereum, Base, BNB Smart Chain, Arbitrum, dan Polygon melalui Alchemy. Bitcoin, Bitcoin Cash, Litecoin, Dogecoin, Dash, Groestlcoin, Zcash, dan eCash menggunakan Blockchair. Tampilannya tersedia dalam bahasa Indonesia dan Inggris.

[GitHub Pages](https://dansus021.github.io/trackthechain-explorer/) menyajikan pratinjau statis dari `index.html`. Data live dan detail alamat tersedia melalui Worker. [Sitemap](https://dansus021.github.io/trackthechain-explorer/sitemap.xml)

## Menjalankan Worker

1. Salin `.dev.vars.example` menjadi `.dev.vars` dan isi key penyedia yang ingin digunakan.
2. Jalankan `npm run build`, lalu `npx wrangler dev dist/server/index.js --compatibility-date 2026-12-02`.
3. Buka alamat lokal yang ditampilkan Wrangler. Pada hosting, atur `ALCHEMY_API_KEY` dan `BLOCKCHAIR_API_KEY` sebagai secret di server. Aktifkan jaringan yang dibutuhkan dari menu **Endpoints** di Dashboard Alchemy.

API key disediakan melalui konfigurasi server. `.dev.vars` diabaikan oleh Git.
