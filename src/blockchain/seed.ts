import { MedBlockchain, PatientData, SmartContract } from "./blockchain";

export function seedBlockchain(): MedBlockchain {
  const bc = new MedBlockchain();

  // ─── Create Wallets ──────────────────────────────────────────────────────────
  const hospitalWallet = bc.createWallet("RS MedChain Pusat", "hospital", 500_000);
  const drAndi = bc.createWallet("Dr. Andi Wijaya, Sp.JP", "doctor", 10_000);
  const drSari = bc.createWallet("Dr. Sari Dewi, Sp.PD", "doctor", 10_000);
  const bpjsWallet = bc.createWallet("BPJS Kesehatan", "insurer", 1_000_000);
  const asuransiMandiri = bc.createWallet("Asuransi Mandiri Sehat", "insurer", 750_000);
  const minerWallet = bc.createWallet("MedChain Miner #1", "miner", 0);

  // Patient wallets (linked to patient records)
  const patBudi = bc.createWallet("Budi Santoso", "patient", 2_500);
  const patSiti = bc.createWallet("Siti Rahayu", "patient", 1_800);
  const patAhmad = bc.createWallet("Ahmad Fauzi", "patient", 3_200);
  const patDewi = bc.createWallet("Dewi Anggraeni", "patient", 900);
  const patRahmat = bc.createWallet("Rahmat Hidayat", "patient", 4_100);

  // ─── Seed 5 Patients ─────────────────────────────────────────────────────────
  const patients: PatientData[] = [
    {
      id: "PAT-001",
      name: "Budi Santoso",
      age: 45,
      gender: "Laki-laki",
      bloodType: "B+",
      diseases: ["Hipertensi", "Diabetes Tipe 2"],
      insurance: "BPJS Kesehatan",
      medBalance: 2_500,
      address: "Jl. Sudirman No. 12, Jakarta Pusat",
      phone: "0812-3456-7890",
      registeredAt: Date.now() - 7 * 86400_000,
      doctorId: drAndi.address,
      notes: "Pasien rutin kontrol bulanan",
    },
    {
      id: "PAT-002",
      name: "Siti Rahayu",
      age: 32,
      gender: "Perempuan",
      bloodType: "O+",
      diseases: ["Asma Bronkial"],
      insurance: "Asuransi Swasta",
      medBalance: 1_800,
      address: "Jl. Gatot Subroto No. 88, Jakarta Selatan",
      phone: "0821-9876-5432",
      registeredAt: Date.now() - 14 * 86400_000,
      doctorId: drSari.address,
      notes: "Perlu penanganan khusus cuaca dingin",
    },
    {
      id: "PAT-003",
      name: "Ahmad Fauzi",
      age: 58,
      gender: "Laki-laki",
      bloodType: "AB+",
      diseases: ["Gagal Jantung Kongestif", "Hipertensi"],
      insurance: "BPJS Kesehatan",
      medBalance: 3_200,
      address: "Jl. Thamrin No. 5, Jakarta Pusat",
      phone: "0856-1234-5678",
      registeredAt: Date.now() - 3 * 86400_000,
      doctorId: drAndi.address,
      notes: "Prioritas tinggi — monitoring ketat",
    },
    {
      id: "PAT-004",
      name: "Dewi Anggraeni",
      age: 27,
      gender: "Perempuan",
      bloodType: "A-",
      diseases: ["Anemia", "Kekurangan Vitamin D"],
      insurance: "Mandiri",
      medBalance: 900,
      address: "Jl. Kebon Jeruk No. 34, Jakarta Barat",
      phone: "0878-8765-4321",
      registeredAt: Date.now() - 21 * 86400_000,
      doctorId: drSari.address,
      notes: "Disarankan suplemen Fe dan D3",
    },
    {
      id: "PAT-005",
      name: "Rahmat Hidayat",
      age: 40,
      gender: "Laki-laki",
      bloodType: "O-",
      diseases: ["TBC Paru", "Malnutrisi"],
      insurance: "Jamkesda",
      medBalance: 4_100,
      address: "Jl. Mangga Dua No. 7, Jakarta Utara",
      phone: "0895-5678-9012",
      registeredAt: Date.now() - 5 * 86400_000,
      doctorId: drAndi.address,
      notes: "Program pengobatan 6 bulan OAT",
    },
  ];

  // Add patients to blockchain
  patients.forEach((p) => {
    bc.addPatientBlock(p, p.doctorId);
  });

  // ─── Mine Some Blocks ────────────────────────────────────────────────────────
  bc.mineBlock(minerWallet.address);

  // ─── Transactions ────────────────────────────────────────────────────────────
  bc.createTransaction(hospitalWallet.address, patBudi.address, 500, "Subsidi pengobatan Budi");
  bc.createTransaction(bpjsWallet.address, hospitalWallet.address, 2_000, "Klaim BPJS PAT-001");
  bc.createTransaction(patAhmad.address, hospitalWallet.address, 300, "Biaya rawat jalan PAT-003");
  bc.createTransaction(asuransiMandiri.address, patDewi.address, 1_500, "Reimburse klaim PAT-004");
  bc.mineBlock(minerWallet.address);

  bc.createTransaction(drAndi.address, hospitalWallet.address, 200, "Biaya administrasi");
  bc.createTransaction(bpjsWallet.address, hospitalWallet.address, 3_500, "Klaim BPJS PAT-003");
  bc.mineBlock(minerWallet.address);

  // ─── Smart Contracts ─────────────────────────────────────────────────────────
  bc.createSmartContract({
    name: "Klaim Asuransi BPJS — PAT-001",
    type: "INSURANCE_CLAIM",
    creator: bpjsWallet.address,
    parties: [hospitalWallet.address, patBudi.address],
    conditions: [
      { field: "patientId", operator: "eq", value: "PAT-001" },
      { field: "insuranceType", operator: "eq", value: "BPJS Kesehatan" },
      { field: "claimAmount", operator: "lte", value: 5000 },
    ],
    value: 2_500,
    description:
      "Smart contract otomatis klaim BPJS untuk Budi Santoso. Pembayaran dilepas setelah verifikasi diagnosis.",
  });

  bc.createSmartContract({
    name: "Referral Dr. Andi → RS Pusat",
    type: "REFERRAL",
    creator: drAndi.address,
    parties: [hospitalWallet.address],
    conditions: [
      { field: "doctorVerified", operator: "eq", value: "true" },
      { field: "patientConsent", operator: "eq", value: "true" },
    ],
    value: 150,
    description:
      "Smart contract referral pasien dari poli jantung ke unit ICU. Fee insentif dokter perujuk.",
  });

  bc.createSmartContract({
    name: "Pembayaran Obat TBC — PAT-005",
    type: "PAYMENT_RELEASE",
    creator: hospitalWallet.address,
    parties: [patRahmat.address],
    conditions: [
      { field: "prescriptionVerified", operator: "eq", value: "true" },
      { field: "stockAvailable", operator: "gt", value: 0 },
    ],
    value: 800,
    description:
      "Kontrak pembayaran otomatis untuk program OAT 6 bulan Rahmat Hidayat. Subsidi pemerintah.",
  });

  bc.createSmartContract({
    name: "Resep Digital — Dr. Sari",
    type: "PRESCRIPTION",
    creator: drSari.address,
    parties: [patSiti.address, hospitalWallet.address],
    conditions: [
      { field: "diagnosisCode", operator: "eq", value: "J45" },
      { field: "patientAge", operator: "lte", value: 60 },
    ],
    value: 300,
    description:
      "Smart contract resep digital untuk Siti Rahayu — obat inhaler Salbutamol dan steroid topikal.",
  });

  // Execute one contract as demo
  bc.executeSmartContract(
    [...bc.smartContracts.keys()][0],
    hospitalWallet.address
  );

  bc.mineBlock(minerWallet.address);

  return bc;
}

export const DEMO_ENCRYPTION_KEY = "MEDCHAIN_SECRET_KEY_2024";
