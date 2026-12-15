# TrackTheChain

Cari blok, telusuri transaksi, dan periksa alamat publik di jaringan blockchain pilihanmu.

**[Buka TrackTheChain](https://trackthechain.app/)** · [Pratinjau statis](https://dansus021.github.io/trackthechain-explorer/) · [Laporkan masalah](https://github.com/dansus021/trackthechain-explorer/issues/new) · [English](#english)

## Coba satu pencarian

1. Buka aplikasi dan pilih **Bitcoin** di menu **Jaringan**.
2. Masukkan `980226` di kolom pencarian, lalu tekan **Enter**.
3. Cocokkan nama jaringan dan tinggi blok di dialog. Kamu juga bisa melihat hash, waktu, dan jumlah transaksi jika datanya tersedia.

Nomor blok hanya bermakna di jaringan yang dipilih. Jika pencarian di Base tidak menemukan transaksi, periksa jaringan asalnya sebelum mencoba lagi. Ethereum dan Base memakai format alamat yang sama.

## Apa yang bisa dicari?

| Masukan | Detail yang bisa ditampilkan |
| --- | --- |
| Nomor blok | Tinggi, hash, waktu, dan jumlah transaksi |
| Hash transaksi | Status, blok, nilai atau total output, dan biaya |
| Alamat publik | Saldo aset asli dan statistik alamat sesuai dukungan jaringan |

Untuk menjelajah tanpa mengetik, pilih salah satu entri di **Blok terbaru** atau **Transaksi terbaru**. Antarmuka tersedia dalam bahasa Indonesia dan Inggris, dengan tema terang dan gelap.

### Aplikasi live dan pratinjau

[trackthechain.app](https://trackthechain.app/) menggunakan API server untuk mengambil data jaringan. [GitHub Pages](https://dansus021.github.io/trackthechain-explorer/) menampilkan pratinjau statis dari `index.html` di root repo. Gunakan aplikasi live untuk mencari data blockchain.

Pada pengujian rilis 15 Desember 2026, pencarian nomor blok dan hash transaksi berhasil di **Ethereum, Bitcoin, dan Base**. Pengujian itu belum mencakup seluruh jaringan atau semua detail alamat. Ketersediaan data bergantung pada jaringan, akses provider, dan kuota. Jika pembaruan gagal, ringkasan bisa tetap menampilkan data terakhir yang berhasil dimuat.

## Build dan tes lokal

Gunakan Node.js 22 atau lebih baru dan npm. Jalankan dari root repo. Build dan tes berikut tidak memerlukan instalasi paket tambahan atau API key.

```sh
npm --prefix origin test
```

Perintah ini membangun empat modul di `origin/dist/`, mencetak checksum SHA-256, lalu menjalankan tes offline dengan respons provider simulasi. Tes mencakup pencarian blok, input tidak valid, provider yang membatasi permintaan, dan penghitung kuota setelah proses dimulai ulang.

Untuk membangun satu target saja, pilih perintah yang sesuai.

| Perintah | Hasil |
| --- | --- |
| `npm --prefix origin run build` | Modul layanan Node di `origin/dist/` |
| `npm run build` | Bundle Worker di `dist/server/index.js` |

## Cara kerja

Browser mengirim permintaan ke `/api/` pada domain aplikasi. Adapter HTTP di [origin/server.mjs](origin/server.mjs) meneruskan permintaan ke [Worker](worker.mjs). Worker memvalidasi jenis pencarian dan memilih Alchemy atau Blockchair sesuai jaringan. [Guard](origin/guard.mjs) membatasi panggilan keluar, termasuk percobaan ulang.

### Konfigurasi server

Contoh berikut menunjukkan nama variabel dan port bawaan. Nilai key sengaja dikosongkan.

```dotenv
PORT=8091
ALCHEMY_API_KEY=
BLOCKCHAIR_API_KEY=
```

Pasok key melalui pengelola secret layanan di server. Jangan menaruh nilainya di aset browser, Git, atau laporan masalah. Key kosong membuat provider terkait tidak tersedia. Pemeriksaan kesiapan hanya mengecek keberadaan kedua key.

Layanan Node mendengarkan di loopback dan membutuhkan direktori penyimpanan penghitung yang dapat ditulis. Lihat [panduan origin](origin/README.md) untuk titik masuk, izin direktori, dan checksum rilis.

## Melaporkan masalah

[Cek issue yang sudah ada](https://github.com/dansus021/trackthechain-explorer/issues) atau [buka issue baru](https://github.com/dansus021/trackthechain-explorer/issues/new). Sertakan jaringan, jenis pencarian, langkah untuk mengulang masalah, hasil yang diharapkan, hasil aktual, serta browser yang digunakan. Gunakan contoh publik yang aman dibagikan. Hapus informasi pribadi dari tangkapan layar.

## Kontribusi lewat pull request

Punya ide fitur, perbaikan bug, atau tes baru? Kamu boleh langsung mengajukan **pull request (PR)** sebagai individu untuk kontribusi nonkomersial.

1. Buat *fork* repo ini di GitHub, lalu buat branch untuk perubahanmu.
2. Ubah dan uji kode secara lokal. Untuk perubahan pada layanan Node, jalankan `npm --prefix origin test` dari root repo.
3. Push branch ke *fork* milikmu, lalu buka PR ke `main` di `dansus021/trackthechain-explorer`. Jelaskan apa yang berubah dan cara mengujinya.

Kirim hanya kode yang berhak kamu bagikan. Jangan sertakan API key atau data pribadi. Kamu tetap memiliki hak atas kontribusimu. Dengan mengirim PR, kamu mengizinkan pengelola meninjau, menguji, mengubah, menggabungkan, dan menerbitkan kontribusimu di repo ini sesuai [lisensi](LICENSE), serta memakainya untuk menjalankan layanan TrackTheChain tanpa biaya.

## Lisensi

**Gratis untuk belajar secara pribadi.** [TrackTheChain Personal Learning License](LICENSE) adalah lisensi *source-available* untuk kode asli TrackTheChain. Sebagai individu yang bertindak atas nama sendiri, kamu boleh melihat, mengkloning atau mengunduh kode, menjalankannya secara lokal, dan memodifikasinya secara privat untuk belajar dan bereksperimen secara nonkomersial.

| Contoh penggunaan | Izin yang diperlukan |
| --- | --- |
| Mencoba tampilan baru di komputer sendiri untuk belajar | Termasuk dalam izin gratis |
| Mengunggah perubahan ke *fork* GitHub untuk mengajukan dan merevisi PR pribadi nonkomersial | Termasuk dalam izin kontribusi gratis |
| Menggunakan kode untuk organisasi, termasuk organisasi nirlaba | Izin tertulis terpisah |
| Mendistribusikan ulang kode di luar izin kontribusi atau menjalankan versi asli maupun modifikasi sebagai layanan publik, sekalipun gratis | Izin tertulis terpisah |
| Memakai kode untuk bisnis internal, menjualnya, atau menyediakan layanan berbayar | Perjanjian lisensi tertulis terpisah yang dapat dikenai biaya |

Untuk bertanya tentang lisensi, [buka issue umum](https://github.com/dansus021/trackthechain-explorer/issues/new) tanpa mencantumkan rincian bisnis privat. Mengajukan pertanyaan tidak memberikan izin atau menjamin persetujuan.

Hak berdasarkan hukum, izin yang sudah diberikan, serta fitur melihat dan melakukan *fork* sesuai [Ketentuan Layanan GitHub](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service) tetap berlaku. Lisensi ini tidak mencakup layanan live atau data. Dependensi, aset pihak ketiga, data provider, dan merek dagang mengikuti ketentuan masing-masing. Hak lainnya tetap pada pemegang hak. Kode disediakan tanpa jaminan sejauh diizinkan hukum.

## English

[Open the live explorer](https://trackthechain.app/) and choose a network before entering a block number, transaction hash, or public address. Try Bitcoin block `980226`. The GitHub Pages preview is static. Live block and transaction searches were verified on Ethereum, Bitcoin, and Base. Other networks and address details depend on provider support and availability.

With Node.js 22+ and npm, run `npm --prefix origin test` from the repository root to build the Node service and run offline tests without credentials. See the [origin guide](origin/README.md) for server configuration. When [reporting a bug](https://github.com/dansus021/trackthechain-explorer/issues/new), include the network and steps to reproduce it. Keep secrets and personal data out of public issues.

**Contributions are welcome.** Individuals acting on their own behalf may share changes through a GitHub fork to submit and revise noncommercial pull requests to this repository. Target `main`, describe your changes and include test results. See [LICENSE](LICENSE) for contributor rights and permissions.

**Personal learning is free.** Under the [source-available license](LICENSE), individuals acting on their own behalf may view, clone or download the original code, run it locally and modify it privately for personal, noncommercial learning and experimentation. Organizational use, redistribution outside the contribution permission and public hosting require separate written permission, subject to the rights preserved in the license. Business or commercial use requires a separate written license agreement, which may involve a fee.
