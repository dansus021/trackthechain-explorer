# TrackTheChain Explorer

Explorer untuk Ethereum, Bitcoin, Bitcoin Cash, Litecoin, Dogecoin, Dash, Groestlcoin, Zcash, dan eCash. Tampilannya tersedia dalam bahasa Indonesia dan Inggris.

GitHub Pages menyajikan pratinjau statis dari `index.html`. Data Blockchair, nilai fiat, dan ENS tersedia melalui Worker.

## Menjalankan Worker

1. Salin `.dev.vars.example` menjadi `.dev.vars` dan isi `BLOCKCHAIR_API_KEY` di file lokal itu.
2. Jalankan `npm run build`, lalu `npx wrangler dev dist/server/index.js --compatibility-date 2026-12-02`.
3. Buka alamat lokal yang ditampilkan Wrangler. Pada hosting, atur `BLOCKCHAIR_API_KEY` sebagai secret di server.

API key disediakan melalui konfigurasi server. `.dev.vars` diabaikan oleh Git.
