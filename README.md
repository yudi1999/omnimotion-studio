# 🎙️ Automated Podcast Clipper (Shorts / Reels / TikTok)

Sistem otomatisasi lengkap untuk mengubah rekaman video podcast menjadi klip vertikal (9:16) siap upload dengan animasi motion modern (Hormozi-style pop-up subtitles, ambient blur background, headline hook, dan neon progress bar).

---

## ⚡ Cara Pakai Paling Mudah (1 Langkah)

1. Masukkan file video podcast Anda (`.mp4`, `.mov`, atau `.mkv`) ke folder:
   👉 `input/`
2. Klik dua kali (**double-click**) file:
   👉 `run_clipper.bat`
3. Selesai! Hasil video klip vertikal siap upload akan otomatis tersimpan di folder:
   👉 `output/`

---

## 🛠️ Fitur Otomatis yang Diterapkan:
1. **AI Auto-Transcription (Faster-Whisper)**: Audio diekstrak otomatis dan ditranskripsi kata per kata dengan timestamp presisi milidetik secara lokal (tanpa perlu API key berbayar).
2. **Spring Physics Captions (Alex Hormozi Style)**: Teks subtitle pop-up dengan efek membal (*spring animation*), teks aktif menyala warna kuning neon dengan outline tebal.
3. **Smart 9:16 Vertical Layout**:
   - Video utama pembicara di tengah dengan sudut melengkung (*rounded corners*) & bayangan mewah (*drop shadow*).
   - Efek latar belakang video dinamis yang diperbesar & di-blur (*ambient backdrop blur*).
4. **Top Hook Banner**: Judul dan badge kategori di bagian atas.
5. **Bottom Progress Bar**: Indikator durasi tonton neon gradient di bagian bawah.

---

## 💻 Perintah Terminal (Opsional)
Jika ingin menjalankan lewat terminal:
```bash
# Jalankan pipeline otomatisasi
python auto_clip.py

# Buka Remotion Studio interaktif di browser untuk preview visual
npm run preview
```
