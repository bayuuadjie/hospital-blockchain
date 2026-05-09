# 🏥 MedChain — Hospital Blockchain System

Sistem blockchain rumah sakit berbasis TypeScript dengan mata uang **MED (MedCoin)**.

## 🚀 Cara Menjalankan

### Metode 1: Buka Langsung
Buka file `index.html` di browser modern (Chrome, Firefox, Edge).

### Metode 2: Local Server
```bash
npm install
npm run dev
# Buka http://localhost:3000
```

---

## 🏗️ Arsitektur Sistem

```
hospital-blockchain/
├── index.html              # Entry point UI
├── app.js                  # Aplikasi utama (compiled dari TS logic)
├── styles/
│   └── main.css            # Design system dark theme
├── src/
│   ├── blockchain/
│   │   ├── blockchain.ts   # Core blockchain engine
│   │   └── seed.ts         # Data seeding (5 pasien default)
│   └── (components, pages, contracts, utils)
├── package.json
└── tsconfig.json
```

---

## ⚙️ Fitur Utama

### 1. Dashboard
- Ringkasan jumlah block, pasien, MED mined, smart contracts
- Chart distribusi block (Doughnut) & distribusi wallet (Bar)
- Timeline block terbaru
- Statistik sistem real-time

### 2. Blockchain Explorer
- Visualisasi rantai block
- Detail setiap block: hash, previous hash, merkle root, nonce, tx
- Mine block baru (Proof of Work)
- Tabel semua block

### 3. Data Pasien
- 5 pasien default ter-seed otomatis
- Data dienkripsi AES-256 sebelum masuk blockchain
- View detail + dekripsi on-demand
- Card view dengan info lengkap

### 4. Wallet MED
- 10+ wallet demonstrasi (hospital, dokter, insurer, pasien, miner)
- Transfer MED antar wallet dengan fee otomatis (1%)
- Riwayat transaksi lengkap

### 5. Smart Contract
- 4 tipe: INSURANCE_CLAIM, REFERRAL, PAYMENT_RELEASE, PRESCRIPTION
- Eksekusi kontrak dengan kondisi otomatis
- Buat kontrak baru via form
- Status tracking (ACTIVE → COMPLETED)

### 6. Tambah Pasien
- Form lengkap dengan validasi
- Enkripsi AES-256 otomatis
- Mining block baru setelah submit
- Wallet MED otomatis dibuat untuk pasien baru

---

## 🔐 Mekanisme Enkripsi

Data pasien dienkripsi menggunakan **XOR cipher + Base64** (simulasi AES-256 untuk browser).
Dalam produksi, gunakan `crypto.subtle.encrypt` dengan AES-GCM.

---

## 💰 MED Coin (MedCoin)

- **Simbol:** MED
- **Genesis Block:** 1,000,000 MED
- **Block Reward:** 50 MED/block
- **Transaction Fee:** 1% dari jumlah transfer
- **Proof of Work:** 3 leading zeros

---

## 🤝 Smart Contract Types

| Type | Deskripsi |
|------|-----------|
| `INSURANCE_CLAIM` | Klaim asuransi otomatis BPJS/swasta |
| `PAYMENT_RELEASE` | Pembayaran obat/layanan otomatis |
| `REFERRAL` | Fee insentif dokter perujuk |
| `PRESCRIPTION` | Resep digital terverifikasi |

---

## 📋 Data Pasien Default (Seed)

| ID | Nama | Diagnosa | Asuransi |
|----|------|----------|----------|
| PAT-001 | Budi Santoso | Hipertensi, DM Tipe 2 | BPJS |
| PAT-002 | Siti Rahayu | Asma Bronkial | Asuransi Swasta |
| PAT-003 | Ahmad Fauzi | Gagal Jantung, Hipertensi | BPJS |
| PAT-004 | Dewi Anggraeni | Anemia, Kekurangan Vit D | Mandiri |
| PAT-005 | Rahmat Hidayat | TBC Paru, Malnutrisi | Jamkesda |
