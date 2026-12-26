// RAB Cepat: semua perhitungan dan penyimpanan di perangkat (IndexedDB).
(() => {
  const DB_NAME = 'rab-cepat';
  const STORE = 'proyek';
  const KEY = 'aktif';
  const rupiah = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });
  const angka = (n) => Number(n).toLocaleString('id-ID', { maximumFractionDigits: 4 });

  const kosongProyek = () => ({ versi: 1, nama: '', lokasi: '', overhead: 10, ppn: 11, items: [] });
  let proyek = kosongProyek();

  const $ = (id) => document.getElementById(id);
  const el = {
    nama: $('nama'), lokasi: $('lokasi'), overhead: $('overhead'), ppn: $('ppn'),
    baris: $('baris'), kosong: $('kosong'), status: $('status'),
    rSub: $('r-sub'), rOh: $('r-oh'), rDpp: $('r-dpp'), rPpn: $('r-ppn'), rTotal: $('r-total'),
  };

  // ---------- IndexedDB ----------
  function buka() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  async function simpanDb(data) {
    const db = await buka();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(data, KEY);
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    });
  }
  async function bacaDb() {
    const db = await buka();
    return new Promise((resolve, reject) => {
      const req = db.transaction(STORE).objectStore(STORE).get(KEY);
      req.onsuccess = () => { db.close(); resolve(req.result || null); };
      req.onerror = () => reject(req.error);
    });
  }

  let timerSimpan = null;
  function catatSimpan(pesan = 'Tersimpan di perangkat') {
    el.status.textContent = 'Menyimpan…';
    clearTimeout(timerSimpan);
    timerSimpan = setTimeout(async () => {
      try {
        await simpanDb(proyek);
        el.status.textContent = pesan + ' · ' + new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
      } catch (e) {
        el.status.textContent = 'Gagal menyimpan: ' + e.message;
      }
    }, 250);
  }

  // ---------- Perhitungan ----------
  function hitung() {
    const sub = proyek.items.reduce((s, it) => s + (Number(it.volume) || 0) * (Number(it.harga) || 0), 0);
    const oh = sub * (Number(proyek.overhead) || 0) / 100;
    const dpp = sub + oh;
    const ppn = dpp * (Number(proyek.ppn) || 0) / 100;
    return { sub, oh, dpp, ppn, total: dpp + ppn };
  }

  function renderRekap() {
    const r = hitung();
    el.rSub.textContent = rupiah.format(r.sub);
    el.rOh.textContent = rupiah.format(r.oh);
    el.rDpp.textContent = rupiah.format(r.dpp);
    el.rPpn.textContent = rupiah.format(r.ppn);
    el.rTotal.textContent = rupiah.format(r.total);
  }

  // ---------- Tampilan ----------
  function buatInput(type, value, label, onInput, extra = {}) {
    const input = document.createElement('input');
    input.type = type;
    input.value = value ?? '';
    input.setAttribute('aria-label', label);
    if (type === 'number') { input.min = '0'; input.step = 'any'; input.inputMode = 'decimal'; }
    Object.assign(input, extra);
    input.addEventListener('input', () => onInput(input.value));
    return input;
  }

  function renderBaris() {
    el.baris.textContent = '';
    el.kosong.hidden = proyek.items.length > 0;
    proyek.items.forEach((it, i) => {
      const tr = document.createElement('tr');
      const td = (cls) => { const c = document.createElement('td'); if (cls) c.className = cls; return c; };

      const tdUraian = td();
      tdUraian.append(buatInput('text', it.uraian, `Uraian baris ${i + 1}`, (v) => { it.uraian = v; catatSimpan(); }));

      const tdSat = td('sat');
      tdSat.append(buatInput('text', it.satuan, `Satuan baris ${i + 1}`, (v) => { it.satuan = v; catatSimpan(); }));

      const tdVol = td('num');
      const inVol = buatInput('number', it.volume, `Volume baris ${i + 1}`, (v) => {
        it.volume = v === '' ? '' : Number(v); tdJml.textContent = rupiah.format((Number(it.volume) || 0) * (Number(it.harga) || 0)); renderRekap(); catatSimpan();
      });
      tdVol.append(inVol);

      const tdHarga = td('num');
      const inHarga = buatInput('number', it.harga, `Harga satuan baris ${i + 1}`, (v) => {
        it.harga = v === '' ? '' : Number(v); tdJml.textContent = rupiah.format((Number(it.volume) || 0) * (Number(it.harga) || 0)); renderRekap(); catatSimpan();
      });
      tdHarga.append(inHarga);

      const tdJml = td('jml');
      tdJml.textContent = rupiah.format((Number(it.volume) || 0) * (Number(it.harga) || 0));

      const tdHapus = td();
      const hapus = document.createElement('button');
      hapus.type = 'button';
      hapus.className = 'btn hapus';
      hapus.textContent = 'Hapus';
      hapus.setAttribute('aria-label', `Hapus baris ${i + 1}`);
      hapus.addEventListener('click', () => {
        proyek.items.splice(i, 1);
        renderBaris(); renderRekap(); catatSimpan('Baris dihapus');
      });
      tdHapus.append(hapus);

      tr.append(tdUraian, tdSat, tdVol, tdHarga, tdJml, tdHapus);
      el.baris.append(tr);
    });
  }

  function isiFormProyek() {
    el.nama.value = proyek.nama;
    el.lokasi.value = proyek.lokasi;
    el.overhead.value = proyek.overhead;
    el.ppn.value = proyek.ppn;
  }

  function tampilkanSemua() {
    isiFormProyek();
    renderBaris();
    renderRekap();
  }

  // ---------- Kejadian ----------
  el.nama.addEventListener('input', () => { proyek.nama = el.nama.value; catatSimpan(); });
  el.lokasi.addEventListener('input', () => { proyek.lokasi = el.lokasi.value; catatSimpan(); });
  el.overhead.addEventListener('input', () => { proyek.overhead = el.overhead.value; renderRekap(); catatSimpan(); });
  el.ppn.addEventListener('input', () => { proyek.ppn = el.ppn.value; renderRekap(); catatSimpan(); });

  $('tambah').addEventListener('click', () => {
    proyek.items.push({ uraian: '', satuan: '', volume: '', harga: '' });
    renderBaris(); renderRekap(); catatSimpan();
    el.baris.lastElementChild?.querySelector('input')?.focus();
  });

  $('ekspor-json').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(proyek, null, 2)], { type: 'application/json' });
    unduh(blob, `rab-${slug(proyek.nama) || 'proyek'}-${tanggal()}.json`);
    el.status.textContent = 'Cadangan JSON diunduh';
  });

  $('impor-json').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!data || !Array.isArray(data.items)) throw new Error('format tidak dikenali');
      proyek = { ...kosongProyek(), ...data, items: data.items.map((it) => ({ uraian: it.uraian ?? '', satuan: it.satuan ?? '', volume: it.volume ?? '', harga: it.harga ?? '' })) };
      tampilkanSemua();
      catatSimpan('Cadangan diimpor');
    } catch (err) {
      el.status.textContent = 'Impor gagal: ' + err.message;
    }
  });

  $('ekspor-csv').addEventListener('click', () => {
    // Pemisah titik koma dan koma desimal, supaya Excel versi Indonesia membacanya dengan benar.
    const kolom = ['No', 'Uraian pekerjaan', 'Satuan', 'Volume', 'Harga satuan (Rp)', 'Jumlah (Rp)'];
    const kutip = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;
    const desimal = (n) => String(Number(n) || 0).replace('.', ',');
    const baris = proyek.items.map((it, i) => [
      i + 1, kutip(it.uraian), kutip(it.satuan), desimal(it.volume), desimal(it.harga),
      desimal((Number(it.volume) || 0) * (Number(it.harga) || 0)),
    ].join(';'));
    const r = hitung();
    baris.push(['', kutip('Jumlah pekerjaan'), '', '', '', desimal(r.sub)].join(';'));
    baris.push(['', kutip(`Overhead & profit ${proyek.overhead}%`), '', '', '', desimal(r.oh)].join(';'));
    baris.push(['', kutip(`PPN ${proyek.ppn}%`), '', '', '', desimal(r.ppn)].join(';'));
    baris.push(['', kutip('Total RAB'), '', '', '', desimal(r.total)].join(';'));
    const isi = '﻿' + [kolom.join(';'), ...baris].join('\r\n');
    unduh(new Blob([isi], { type: 'text/csv;charset=utf-8' }), `rab-${slug(proyek.nama) || 'proyek'}-${tanggal()}.csv`);
    el.status.textContent = 'CSV diunduh';
  });

  $('hapus-semua').addEventListener('click', () => {
    if (!confirm('Kosongkan seluruh proyek di perangkat ini? Ekspor JSON dulu bila ingin menyimpan.')) return;
    proyek = kosongProyek();
    tampilkanSemua();
    catatSimpan('Proyek dikosongkan');
  });

  function unduh(blob, nama) {
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: nama });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const slug = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const tanggal = () => new Date().toISOString().slice(0, 10);

  // ---------- Mulai ----------
  (async () => {
    try {
      const tersimpan = await bacaDb();
      if (tersimpan) proyek = { ...kosongProyek(), ...tersimpan };
      tampilkanSemua();
      el.status.textContent = 'Siap · data di perangkat ini';
    } catch (e) {
      tampilkanSemua();
      el.status.textContent = 'Penyimpanan tidak tersedia: ' + e.message;
    }
  })();

  document.addEventListener('touchstart', () => {}, { passive: true }); // iOS: menghidupkan :active
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => { /* aplikasi tetap jalan tanpa offline */ });
  }
})();
