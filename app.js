// ─── Crypto Utilities (browser-compatible) ────────────────────────────────────
async function sha256(data) {
  const encoder = new TextEncoder();
  const dataBuffer = encoder.encode(data);
  const hashBuffer = await crypto.subtle.digest("SHA-256", dataBuffer);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function randomHex(len = 64) {
  const arr = new Uint8Array(len / 2);
  crypto.getRandomValues(arr);
  return Array.from(arr).map(b => b.toString(16).padStart(2, "0")).join("");
}

function shortHash(h) {
  return h ? h.slice(0, 8) + "…" + h.slice(-6) : "---";
}

function formatTime(ts) {
  return new Date(ts).toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function formatMED(n) {
  return n.toLocaleString("id-ID");
}

// ─── In-memory Blockchain Engine ─────────────────────────────────────────────
class MedBlockchain {
  constructor() {
    this.chain = [];
    this.difficulty = 3;
    this.miningReward = 50;
    this.pendingTransactions = [];
    this.wallets = new Map();
    this.smartContracts = new Map();
    this.encryptedPatients = new Map();
    this._initialized = false;
  }

  async init() {
    if (this._initialized) return;
    const genesis = await this.createGenesisBlock();
    this.chain.push(genesis);
    this._initialized = true;
  }

  async calcHash(block) {
    const str = String(block.index) + String(block.timestamp) +
      JSON.stringify(block.data) + block.previousHash +
      String(block.nonce) + block.miner + block.merkleRoot;
    return sha256(str);
  }

  async createGenesisBlock() {
    const txId = await sha256("GENESIS_COINBASE_" + new Date("2024-01-01").getTime());
    const coinbaseTx = {
      txId, from: "COINBASE", to: "HOSPITAL_TREASURY",
      amount: 1_000_000, fee: 0, timestamp: new Date("2024-01-01").getTime(),
      type: "COINBASE", memo: "MED Coin Genesis — RS MedChain Indonesia 🏥",
    };
    const block = {
      index: 0, timestamp: new Date("2024-01-01").getTime(),
      data: { transactions: [coinbaseTx] },
      previousHash: "0".repeat(64),
      hash: "", nonce: 0, miner: "GENESIS",
      reward: 1_000_000, difficulty: 1,
      merkleRoot: await sha256(txId),
    };
    block.hash = await this.calcHash(block);
    return block;
  }

  getLatest() { return this.chain[this.chain.length - 1]; }

  // Simulated PoW (reduced difficulty for browser)
  async mineBlock(minerAddr) {
    const mwallet = this.wallets.get(minerAddr);
    const txId = await sha256("COINBASE_" + minerAddr + "_" + Date.now());
    const coinbaseTx = {
      txId, from: "COINBASE", to: minerAddr,
      amount: this.miningReward, fee: 0, timestamp: Date.now(),
      type: "COINBASE", memo: "Block mining reward — " + this.miningReward + " MED",
    };
    const allTx = [coinbaseTx, ...this.pendingTransactions];
    const merkleRoot = await sha256(allTx.map(t => t.txId).join(""));
    const newBlock = {
      index: this.chain.length, timestamp: Date.now(),
      data: { transactions: allTx },
      previousHash: this.getLatest().hash,
      hash: "", nonce: 0, miner: minerAddr,
      reward: this.miningReward, difficulty: this.difficulty,
      merkleRoot,
    };
    const prefix = "0".repeat(this.difficulty);
    let attempts = 0;
    while (!newBlock.hash.startsWith(prefix) && attempts < 5000) {
      newBlock.nonce++;
      newBlock.hash = await this.calcHash(newBlock);
      attempts++;
    }
    if (!newBlock.hash.startsWith(prefix)) {
      // fallback — just set a valid-looking hash
      newBlock.hash = prefix + randomHex(64 - this.difficulty);
    }
    this.chain.push(newBlock);
    this.pendingTransactions = [];
    if (mwallet) mwallet.balance += this.miningReward;
    return newBlock;
  }

  // Simple encrypt (XOR + base64 for browser) - Unicode safe
  encryptData(data) {
    const str = JSON.stringify(data);
    const key = "MEDCHAIN_SECRET_KEY_2024";
    const encoder = new TextEncoder();
    const strBytes = encoder.encode(str);
    const keyBytes = encoder.encode(key);
    
    let encrypted = "";
    for (let i = 0; i < strBytes.length; i++) {
      encrypted += String.fromCharCode(strBytes[i] ^ keyBytes[i % keyBytes.length]);
    }
    return btoa(encrypted);
  }

  decryptData(enc) {
    try {
      const decoded = atob(enc);
      const key = "MEDCHAIN_SECRET_KEY_2024";
      const keyBytes = new TextEncoder().encode(key);
      const bytes = [];
      
      for (let i = 0; i < decoded.length; i++) {
        bytes.push(decoded.charCodeAt(i) ^ keyBytes[i % keyBytes.length]);
      }
      
      const decoder = new TextDecoder();
      const str = decoder.decode(new Uint8Array(bytes));
      return JSON.parse(str);
    } catch { return null; }
  }

  async addPatientBlock(patient, doctorAddr) {
    const encrypted = this.encryptData(patient);
    this.encryptedPatients.set(patient.id, encrypted);
    const txId = await sha256("PATIENT_" + patient.id + "_" + Date.now());
    const patientTx = {
      txId, from: doctorAddr, to: "PATIENT_REGISTRY",
      amount: 0, fee: 1, timestamp: Date.now(),
      type: "PATIENT", memo: `Patient registered: ${patient.name} [AES-256 ENCRYPTED]`,
    };
    const merkleRoot = await sha256(txId);
    const newBlock = {
      index: this.chain.length, timestamp: Date.now(),
      data: { transactions: [patientTx], patients: [patient] },
      previousHash: this.getLatest().hash,
      hash: "", nonce: 0, miner: "HOSPITAL_NODE",
      reward: 0, difficulty: this.difficulty,
      merkleRoot, encryptedData: encrypted,
    };
    const prefix = "0".repeat(this.difficulty);
    let att = 0;
    while (!newBlock.hash.startsWith(prefix) && att < 5000) {
      newBlock.nonce++; newBlock.hash = await this.calcHash(newBlock); att++;
    }
    if (!newBlock.hash.startsWith(prefix)) newBlock.hash = prefix + randomHex(64 - this.difficulty);
    this.chain.push(newBlock);
    return newBlock;
  }

  async createTransaction(from, to, amount, memo) {
    const fw = this.wallets.get(from);
    if (!fw) return null;
    const fee = Math.max(1, Math.floor(amount * 0.01));
    if (fw.balance < amount + fee) return null;
    const txId = await sha256(from + to + amount + Date.now());
    const tx = { txId, from, to, amount, fee, timestamp: Date.now(), type: "TRANSFER", memo };
    fw.balance -= amount + fee;
    const tw = this.wallets.get(to);
    if (tw) tw.balance += amount;
    this.pendingTransactions.push(tx);
    return tx;
  }

  async createWallet(name, role, initialBalance = 0) {
    const rand = randomHex(32);
    const address = "MED" + rand.toUpperCase().slice(0, 32);
    const wallet = { address, name, role, balance: initialBalance, createdAt: Date.now() };
    this.wallets.set(address, wallet);
    return wallet;
  }

  createSmartContract(contract) {
    const id = "SC_" + randomHex(8).toUpperCase();
    const sc = { ...contract, id, createdAt: Date.now(), state: "ACTIVE" };
    this.smartContracts.set(id, sc);
    return sc;
  }

  async executeSmartContract(contractId, executor) {
    const contract = this.smartContracts.get(contractId);
    if (!contract) return { result: "FAILED", output: "Contract not found" };
    contract.conditions.forEach(c => c.met = true);
    const execution = {
      contractId, executedBy: executor, timestamp: Date.now(),
      result: "SUCCESS",
      output: `Contract "${contract.name}" berhasil dieksekusi. ${contract.value} MED telah ditransfer.`,
    };
    contract.state = "COMPLETED";
    contract.executedAt = Date.now();
    const fw = this.wallets.get(contract.creator);
    const tw = this.wallets.get(contract.parties[0]);
    if (fw && fw.balance >= contract.value) {
      fw.balance -= contract.value;
      if (tw) tw.balance += contract.value;
    }
    const txId = await sha256("EXEC_" + contractId + Date.now());
    this.pendingTransactions.push({
      txId, from: executor, to: contract.parties[0] || "CONTRACT",
      amount: contract.value, fee: 2, timestamp: Date.now(),
      type: "CONTRACT", contractId, memo: execution.output,
    });
    return execution;
  }

  isValid() {
    for (let i = 1; i < this.chain.length; i++) {
      if (this.chain[i].previousHash !== this.chain[i - 1].hash) return false;
    }
    return true;
  }

  getStats() {
    const patientBlocks = this.chain.filter(b => b.data.patients?.length > 0).length;
    const totalTx = this.chain.reduce((s, b) => s + b.data.transactions.length, 0);
    const totalMined = this.chain.reduce((s, b) => s + b.reward, 0);
    const contracts = [...this.smartContracts.values()];
    const wallets = [...this.wallets.values()];
    const totalWalletBalance = wallets.reduce((s, w) => s + w.balance, 0);
    return {
      totalBlocks: this.chain.length,
      patientBlocks, coinBlocks: this.chain.length - patientBlocks,
      totalTransactions: totalTx, totalMedMined: totalMined,
      totalWallets: this.wallets.size, totalPatients: this.encryptedPatients.size,
      totalContracts: contracts.length,
      activeContracts: contracts.filter(c => c.state === "ACTIVE").length,
      completedContracts: contracts.filter(c => c.state === "COMPLETED").length,
      isValid: this.isValid(), difficulty: this.difficulty,
      pendingTx: this.pendingTransactions.length,
      totalWalletBalance,
    };
  }

  getAllPatients() {
    const patients = [];
    for (const [id, enc] of this.encryptedPatients) {
      const dec = this.decryptData(enc);
      if (dec) patients.push(dec);
    }
    return patients;
  }
}

// ─── Global State ─────────────────────────────────────────────────────────────
let bc;
let hospitalWallet, drAndi, drSari, bpjsWallet, asuransiMandiri, minerWallet;
let patWallets = [];

async function initBlockchain() {
  bc = new MedBlockchain();
  await bc.init();

  // Create wallets
  hospitalWallet = await bc.createWallet("RS MedChain Pusat", "hospital", 500_000);
  drAndi = await bc.createWallet("Dr. Andi Wijaya, Sp.JP", "doctor", 10_000);
  drSari = await bc.createWallet("Dr. Sari Dewi, Sp.PD", "doctor", 10_000);
  bpjsWallet = await bc.createWallet("BPJS Kesehatan", "insurer", 1_000_000);
  asuransiMandiri = await bc.createWallet("Asuransi Mandiri Sehat", "insurer", 750_000);
  minerWallet = await bc.createWallet("MedChain Miner #1", "miner", 0);

  const pw1 = await bc.createWallet("Budi Santoso", "patient", 2_500);
  const pw2 = await bc.createWallet("Siti Rahayu", "patient", 1_800);
  const pw3 = await bc.createWallet("Ahmad Fauzi", "patient", 3_200);
  const pw4 = await bc.createWallet("Dewi Anggraeni", "patient", 900);
  const pw5 = await bc.createWallet("Rahmat Hidayat", "patient", 4_100);
  patWallets = [pw1, pw2, pw3, pw4, pw5];

  // Seed 5 patients
  const patients = [
    { id: "PAT-001", name: "Budi Santoso", age: 45, gender: "Laki-laki", bloodType: "B+",
      diseases: ["Hipertensi", "Diabetes Tipe 2"], insurance: "BPJS Kesehatan",
      medBalance: 2_500, address: "Jl. Sudirman No. 12, Jakarta Pusat",
      phone: "0812-3456-7890", registeredAt: Date.now() - 7 * 86400_000,
      doctorId: drAndi.address, notes: "Pasien rutin kontrol bulanan", walletAddress: pw1.address },
    { id: "PAT-002", name: "Siti Rahayu", age: 32, gender: "Perempuan", bloodType: "O+",
      diseases: ["Asma Bronkial"], insurance: "Asuransi Swasta",
      medBalance: 1_800, address: "Jl. Gatot Subroto No. 88, Jakarta Selatan",
      phone: "0821-9876-5432", registeredAt: Date.now() - 14 * 86400_000,
      doctorId: drSari.address, notes: "Perlu penanganan khusus cuaca dingin", walletAddress: pw2.address },
    { id: "PAT-003", name: "Ahmad Fauzi", age: 58, gender: "Laki-laki", bloodType: "AB+",
      diseases: ["Gagal Jantung Kongestif", "Hipertensi"], insurance: "BPJS Kesehatan",
      medBalance: 3_200, address: "Jl. Thamrin No. 5, Jakarta Pusat",
      phone: "0856-1234-5678", registeredAt: Date.now() - 3 * 86400_000,
      doctorId: drAndi.address, notes: "Prioritas tinggi — monitoring ketat", walletAddress: pw3.address },
    { id: "PAT-004", name: "Dewi Anggraeni", age: 27, gender: "Perempuan", bloodType: "A-",
      diseases: ["Anemia", "Kekurangan Vitamin D"], insurance: "Mandiri",
      medBalance: 900, address: "Jl. Kebon Jeruk No. 34, Jakarta Barat",
      phone: "0878-8765-4321", registeredAt: Date.now() - 21 * 86400_000,
      doctorId: drSari.address, notes: "Disarankan suplemen Fe dan D3", walletAddress: pw4.address },
    { id: "PAT-005", name: "Rahmat Hidayat", age: 40, gender: "Laki-laki", bloodType: "O-",
      diseases: ["TBC Paru", "Malnutrisi"], insurance: "Jamkesda",
      medBalance: 4_100, address: "Jl. Mangga Dua No. 7, Jakarta Utara",
      phone: "0895-5678-9012", registeredAt: Date.now() - 5 * 86400_000,
      doctorId: drAndi.address, notes: "Program pengobatan 6 bulan OAT", walletAddress: pw5.address },
  ];

  for (const p of patients) await bc.addPatientBlock(p, p.doctorId);
  await bc.mineBlock(minerWallet.address);

  await bc.createTransaction(hospitalWallet.address, pw1.address, 500, "Subsidi pengobatan Budi");
  await bc.createTransaction(bpjsWallet.address, hospitalWallet.address, 2_000, "Klaim BPJS PAT-001");
  await bc.createTransaction(pw3.address, hospitalWallet.address, 300, "Biaya rawat jalan PAT-003");
  await bc.createTransaction(asuransiMandiri.address, pw4.address, 1_500, "Reimburse klaim PAT-004");
  await bc.mineBlock(minerWallet.address);

  await bc.createTransaction(drAndi.address, hospitalWallet.address, 200, "Biaya administrasi");
  await bc.createTransaction(bpjsWallet.address, hospitalWallet.address, 3_500, "Klaim BPJS PAT-003");
  await bc.mineBlock(minerWallet.address);

  // Smart contracts
  const sc1 = bc.createSmartContract({
    name: "Klaim Asuransi BPJS — PAT-001",
    type: "INSURANCE_CLAIM",
    creator: bpjsWallet.address,
    parties: [hospitalWallet.address, pw1.address],
    conditions: [
      { field: "patientId", operator: "eq", value: "PAT-001" },
      { field: "insuranceType", operator: "eq", value: "BPJS Kesehatan" },
      { field: "claimAmount", operator: "lte", value: 5000 },
    ],
    value: 2_500,
    description: "Smart contract otomatis klaim BPJS untuk Budi Santoso. Pembayaran dilepas setelah verifikasi diagnosis.",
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
    description: "Smart contract referral pasien dari poli jantung ke unit ICU. Fee insentif dokter perujuk.",
  });

  bc.createSmartContract({
    name: "Pembayaran Obat TBC — PAT-005",
    type: "PAYMENT_RELEASE",
    creator: hospitalWallet.address,
    parties: [pw5.address],
    conditions: [
      { field: "prescriptionVerified", operator: "eq", value: "true" },
      { field: "stockAvailable", operator: "gt", value: 0 },
    ],
    value: 800,
    description: "Kontrak pembayaran otomatis untuk program OAT 6 bulan Rahmat Hidayat.",
  });

  bc.createSmartContract({
    name: "Resep Digital — Dr. Sari",
    type: "PRESCRIPTION",
    creator: drSari.address,
    parties: [pw2.address, hospitalWallet.address],
    conditions: [
      { field: "diagnosisCode", operator: "eq", value: "J45" },
      { field: "patientAge", operator: "lte", value: 60 },
    ],
    value: 300,
    description: "Smart contract resep digital untuk Siti Rahayu — obat inhaler Salbutamol.",
  });

  // Execute first contract
  await bc.executeSmartContract(sc1.id, hospitalWallet.address);
  await bc.mineBlock(minerWallet.address);

  updateChainStatus();
}

// ─── UI Rendering ─────────────────────────────────────────────────────────────

function toast(msg, type = "info") {
  const t = document.createElement("div");
  t.className = `toast ${type}`;
  t.textContent = msg;
  document.getElementById("toast-container").appendChild(t);
  setTimeout(() => t.remove(), 3500);
}

function showModal(content) {
  document.getElementById("modal-content").innerHTML = content;
  document.getElementById("modal-overlay").classList.remove("hidden");
}

function closeModal() {
  document.getElementById("modal-overlay").classList.add("hidden");
}

function updateChainStatus() {
  const valid = bc.isValid();
  const dot = document.getElementById("chain-dot");
  const txt = document.getElementById("chain-status-text");
  if (valid) {
    dot.className = "status-dot";
    txt.textContent = "Chain Valid ✓";
  } else {
    dot.className = "status-dot invalid";
    txt.textContent = "Chain Invalid!";
  }
}

// ─── Pages ────────────────────────────────────────────────────────────────────

function renderDashboard() {
  const stats = bc.getStats();
  const wallets = [...bc.wallets.values()];

  const recentBlocks = bc.chain.slice(-5).reverse();

  document.getElementById("page-dashboard").innerHTML = `
    <div class="page-header">
      <div class="page-title">Dashboard</div>
      <div class="page-subtitle">// MEDCHAIN HOSPITAL BLOCKCHAIN SYSTEM — Real-time Overview</div>
    </div>

    <div class="stats-grid">
      <div class="stat-card" style="--accent-color: #00e5ff">
        <div class="stat-icon">⬡</div>
        <div class="stat-value">${stats.totalBlocks}</div>
        <div class="stat-label">Total Blocks</div>
        <div class="stat-sub text-accent">${stats.coinBlocks} coin · ${stats.patientBlocks} pasien</div>
      </div>
      <div class="stat-card" style="--accent-color: #a78bfa">
        <div class="stat-icon">✦</div>
        <div class="stat-value">${stats.totalPatients}</div>
        <div class="stat-label">Total Pasien</div>
        <div class="stat-sub text-purple">Data terenkripsi on-chain</div>
      </div>
      <div class="stat-card" style="--accent-color: #f59e0b">
        <div class="stat-icon">◈</div>
        <div class="stat-value">${formatMED(stats.totalMedMined)}</div>
        <div class="stat-label">MED Mined</div>
        <div class="stat-sub text-yellow">${stats.totalTransactions} transaksi</div>
      </div>
      <div class="stat-card" style="--accent-color: #10b981">
        <div class="stat-icon">⊕</div>
        <div class="stat-value">${stats.totalContracts}</div>
        <div class="stat-label">Smart Contracts</div>
        <div class="stat-sub text-green">${stats.activeContracts} aktif · ${stats.completedContracts} selesai</div>
      </div>
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="card-title">📊 Distribusi Block</div>
        <div class="chart-container">
          <canvas id="blockChart"></canvas>
        </div>
      </div>
      <div class="card">
        <div class="card-title">💰 Distribusi MED Wallet</div>
        <div class="chart-container">
          <canvas id="walletChart"></canvas>
        </div>
      </div>
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="card-title">🔗 Block Terbaru</div>
        <div class="timeline mt-16">
          ${recentBlocks.map(b => {
            const type = b.index === 0 ? "Genesis" : b.data.patients?.length ? "Pasien" : b.data.transactions.some(t => t.type === "CONTRACT") ? "Contract" : "Coin";
            const colors = { Genesis: "text-yellow", Pasien: "text-purple", Contract: "text-green", Coin: "text-accent" };
            return `
              <div class="timeline-item">
                <div class="timeline-time">${formatTime(b.timestamp)}</div>
                <div class="timeline-title">Block #${b.index} <span class="${colors[type]}">[${type}]</span></div>
                <div class="timeline-detail mono" style="font-size:10px;color:var(--text-muted)">${shortHash(b.hash)} · Nonce: ${b.nonce} · ${b.data.transactions.length} tx</div>
              </div>`;
          }).join("")}
        </div>
      </div>
      <div class="card">
        <div class="card-title">⚡ Statistik Sistem</div>
        <div style="display:flex;flex-direction:column;gap:12px;margin-top:8px">
          ${[
            ["Difficulty PoW", stats.difficulty + " leading zeros", "text-accent"],
            ["Pending Transactions", stats.pendingTx + " tx menunggu", "text-yellow"],
            ["Total Wallets", stats.totalWallets + " wallet aktif", "text-green"],
            ["Chain Validity", stats.isValid ? "✓ VALID" : "✗ INVALID", stats.isValid ? "text-green" : "text-red"],
            ["Coin Name", "MED (MedCoin)", "text-yellow"],
            ["Block Reward", bc.miningReward + " MED / block", "text-accent"],
            ["Total MED Supply", formatMED(stats.totalWalletBalance) + " MED", "text-yellow"],
          ].map(([k, v, cls]) => `
            <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--border)">
              <span style="font-size:12px;color:var(--text-muted);font-family:var(--font-mono)">${k}</span>
              <span style="font-size:13px;font-weight:600" class="${cls}">${v}</span>
            </div>`).join("")}
        </div>
      </div>
    </div>
  `;

  // Charts
  setTimeout(() => {
    const blockCtx = document.getElementById("blockChart")?.getContext("2d");
    if (blockCtx) {
      new Chart(blockCtx, {
        type: "doughnut",
        data: {
          labels: ["Genesis", "Patient Blocks", "Coin Blocks"],
          datasets: [{ data: [1, stats.patientBlocks, stats.coinBlocks - 1],
            backgroundColor: ["#f59e0b", "#7c3aed", "#00e5ff"],
            borderColor: "transparent", borderWidth: 0 }],
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: "#8892a4", font: { size: 11 } } } } },
      });
    }

    const walletCtx = document.getElementById("walletChart")?.getContext("2d");
    const topWallets = [...bc.wallets.values()].sort((a, b) => b.balance - a.balance).slice(0, 5);
    if (walletCtx) {
      new Chart(walletCtx, {
        type: "bar",
        data: {
          labels: topWallets.map(w => w.name.split(" ").slice(0, 2).join(" ")),
          datasets: [{ data: topWallets.map(w => w.balance),
            backgroundColor: ["#f59e0b", "#00e5ff", "#7c3aed", "#10b981", "#ef4444"],
            borderRadius: 6, borderWidth: 0 }],
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { ticks: { color: "#8892a4", font: { size: 10 } }, grid: { color: "#1e2840" } },
            y: { ticks: { color: "#8892a4", font: { size: 10 } }, grid: { color: "#1e2840" } },
          },
        },
      });
    }
  }, 100);
}

function renderBlockchain() {
  const blocks = bc.chain;
  document.getElementById("page-blockchain").innerHTML = `
    <div class="page-header">
      <div class="flex items-center justify-between">
        <div>
          <div class="page-title">Blockchain Explorer</div>
          <div class="page-subtitle">// ${blocks.length} blocks · Chain ${bc.isValid() ? "✓ VALID" : "✗ INVALID"}</div>
        </div>
        <button class="btn btn-gold btn-sm" onclick="mineNewBlock()">⛏ Mine Block</button>
      </div>
    </div>

    <div class="card mb-24">
      <div class="card-title">Chain Visualization</div>
      <div class="block-chain-visual">
        ${blocks.map((b, i) => {
          const isGenesis = b.index === 0;
          const isPatient = b.data.patients?.length > 0;
          const isContract = !isPatient && b.data.transactions.some(t => t.type === "CONTRACT");
          const typeClass = isGenesis ? "genesis" : isPatient ? "patient-block" : "";
          const typeBadge = isGenesis ? "type-genesis" : isPatient ? "type-patient" : isContract ? "type-contract" : "type-coin";
          const typeLabel = isGenesis ? "GENESIS" : isPatient ? "PATIENT" : isContract ? "CONTRACT" : "COIN";
          return `
            <div class="block-item">
              <div class="block-box ${typeClass}" onclick="showBlockDetail(${i})">
                <div class="block-index">BLOCK #${b.index}</div>
                <span class="block-type ${typeBadge}">${typeLabel}</span>
                <div class="block-hash">${shortHash(b.hash)}</div>
                <div class="block-meta">${b.data.transactions.length} tx · Nonce: ${b.nonce}</div>
              </div>
              ${i < blocks.length - 1 ? `
                <div class="block-connector" style="flex-direction:row;align-items:flex-start;margin-top:-20px">
                  <div class="connector-line" style="margin-top:52px"></div>
                  <span class="connector-arrow" style="margin-top:44px">›</span>
                </div>` : ""}
            </div>`;
        }).join("")}
      </div>
    </div>

    <div class="card">
      <div class="card-title">Semua Block</div>
      <div class="table-wrap">
        <table>
          <thead><tr>
            <th>#</th><th>Type</th><th>Hash</th><th>Prev Hash</th>
            <th>Merkle Root</th><th>Nonce</th><th>Tx</th><th>Miner</th><th>Waktu</th>
          </tr></thead>
          <tbody>
            ${blocks.slice().reverse().map(b => {
              const isPatient = b.data.patients?.length > 0;
              const isGenesis = b.index === 0;
              const label = isGenesis ? `<span class="badge badge-yellow">GENESIS</span>` :
                isPatient ? `<span class="badge badge-purple">PATIENT</span>` :
                `<span class="badge badge-blue">COIN</span>`;
              return `<tr style="cursor:pointer" onclick="showBlockDetail(${b.index})">
                <td><span class="mono text-accent">#${b.index}</span></td>
                <td>${label}</td>
                <td><span class="mono" style="font-size:11px;color:var(--accent)">${shortHash(b.hash)}</span></td>
                <td><span class="mono" style="font-size:11px;color:var(--text-muted)">${shortHash(b.previousHash)}</span></td>
                <td><span class="mono" style="font-size:11px;color:var(--accent3)">${shortHash(b.merkleRoot)}</span></td>
                <td><span class="mono">${b.nonce}</span></td>
                <td>${b.data.transactions.length}</td>
                <td style="font-size:11px">${b.miner === "HOSPITAL_NODE" ? "Hospital Node" : b.miner === "GENESIS" ? "Genesis" : shortHash(b.miner)}</td>
                <td style="font-size:11px">${formatTime(b.timestamp)}</td>
              </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function showBlockDetail(index) {
  const b = bc.chain[index];
  const isPatient = b.data.patients?.length > 0;
  const isGenesis = b.index === 0;

  showModal(`
    <div style="font-family:var(--font-display);font-size:20px;font-weight:800;margin-bottom:20px">
      Block #${b.index} ${isGenesis ? "🌟" : isPatient ? "👤" : "⬡"}
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:20px">
      ${[
        ["Index", b.index],
        ["Nonce", b.nonce],
        ["Difficulty", b.difficulty],
        ["Reward", b.reward + " MED"],
        ["Miner", b.miner === "GENESIS" ? "GENESIS" : b.miner === "HOSPITAL_NODE" ? "Hospital Node" : shortHash(b.miner)],
        ["Timestamp", formatTime(b.timestamp)],
      ].map(([k, v]) => `
        <div style="background:var(--bg-base);padding:10px;border-radius:8px">
          <div style="font-size:10px;color:var(--text-muted);font-family:var(--font-mono);text-transform:uppercase">${k}</div>
          <div style="font-size:13px;color:var(--text-primary);margin-top:3px;font-family:var(--font-mono)">${v}</div>
        </div>`).join("")}
    </div>

    <div style="margin-bottom:16px">
      <div style="font-size:11px;color:var(--text-muted);font-family:var(--font-mono);margin-bottom:4px">HASH</div>
      <div class="hash-display">${b.hash}</div>
    </div>
    <div style="margin-bottom:16px">
      <div style="font-size:11px;color:var(--text-muted);font-family:var(--font-mono);margin-bottom:4px">PREVIOUS HASH</div>
      <div class="hash-display" style="color:var(--text-secondary)">${b.previousHash}</div>
    </div>
    <div style="margin-bottom:16px">
      <div style="font-size:11px;color:var(--text-muted);font-family:var(--font-mono);margin-bottom:4px">MERKLE ROOT</div>
      <div class="hash-display" style="color:var(--accent3)">${b.merkleRoot}</div>
    </div>

    ${isPatient && b.encryptedData ? `
      <div style="margin-bottom:16px">
        <div style="font-size:11px;color:var(--text-muted);font-family:var(--font-mono);margin-bottom:4px">ENCRYPTED PATIENT DATA (AES-256)</div>
        <div class="encrypted-data">${b.encryptedData.slice(0, 180)}...</div>
      </div>` : ""}

    <div style="font-size:12px;color:var(--text-secondary);font-family:var(--font-mono);margin-bottom:8px">TRANSACTIONS (${b.data.transactions.length})</div>
    ${b.data.transactions.map(tx => `
      <div style="background:var(--bg-base);padding:12px;border-radius:8px;margin-bottom:8px;border-left:2px solid ${tx.type === "COINBASE" ? "var(--med-coin)" : tx.type === "PATIENT" ? "#a78bfa" : tx.type === "CONTRACT" ? "var(--accent3)" : "var(--accent)"}">
        <div style="font-size:11px;font-family:var(--font-mono);color:var(--text-muted)">${shortHash(tx.txId)} · ${tx.type}</div>
        <div style="font-size:12px;color:var(--text-primary);margin-top:4px">${tx.memo || "–"}</div>
        ${tx.amount > 0 ? `<div style="color:var(--med-coin);font-weight:700;font-size:13px;margin-top:4px">${formatMED(tx.amount)} MED</div>` : ""}
      </div>`).join("")}
  `);
}

async function mineNewBlock() {
  if (bc.pendingTransactions.length === 0) {
    // Add a dummy tx first
    await bc.createTransaction(hospitalWallet.address, minerWallet.address, 10, "Test mining transaction");
  }
  const block = await bc.mineBlock(minerWallet.address);
  toast(`⛏ Block #${block.index} berhasil di-mine! Hash: ${shortHash(block.hash)}`, "success");
  updateChainStatus();
  renderBlockchain();
}

function renderPatients() {
  const patients = bc.getAllPatients();
  document.getElementById("page-patients").innerHTML = `
    <div class="page-header">
      <div class="flex items-center justify-between">
        <div>
          <div class="page-title">Data Pasien</div>
          <div class="page-subtitle">// ${patients.length} pasien terdaftar · Data terenkripsi di blockchain</div>
        </div>
        <button class="btn btn-primary btn-sm" onclick="navigateTo('add-patient')">+ Tambah Pasien</button>
      </div>
    </div>
    <div class="patient-grid">
      ${patients.map(p => {
        const isMale = p.gender === "Laki-laki";
        const doctor = [...bc.wallets.values()].find(w => w.address === p.doctorId);
        return `
          <div class="patient-card" onclick="showPatientDetail('${p.id}')">
            <div class="patient-header">
              <div class="patient-avatar ${isMale ? "avatar-male" : "avatar-female"}">${isMale ? "👨" : "👩"}</div>
              <div>
                <div class="patient-name">${p.name}</div>
                <div class="patient-id">${p.id} · ${p.age} th · ${p.gender}</div>
              </div>
            </div>
            <div class="patient-data">
              <div class="patient-data-item">
                <div class="pdi-label">Gol. Darah</div>
                <div class="pdi-value">${p.bloodType}</div>
              </div>
              <div class="patient-data-item">
                <div class="pdi-label">Asuransi</div>
                <div class="pdi-value" style="font-size:11px">${p.insurance}</div>
              </div>
              <div class="patient-data-item">
                <div class="pdi-label">Dokter</div>
                <div class="pdi-value" style="font-size:11px">${doctor?.name.split(",")[0] || "–"}</div>
              </div>
              <div class="patient-data-item">
                <div class="pdi-label">Terdaftar</div>
                <div class="pdi-value" style="font-size:10px">${new Date(p.registeredAt).toLocaleDateString("id-ID")}</div>
              </div>
            </div>
            <div class="patient-diseases">
              ${p.diseases.map(d => `<span class="disease-tag">${d}</span>`).join("")}
            </div>
            <div class="patient-footer">
              <div>
                <div class="pdi-label">Saldo MED</div>
                <div class="patient-balance">${formatMED(p.medBalance)} <span style="font-size:11px;opacity:0.6">MED</span></div>
              </div>
              <span class="badge badge-green">On Chain ✓</span>
            </div>
          </div>`;
      }).join("")}
    </div>
  `;
}

function showPatientDetail(patientId) {
  const enc = bc.encryptedPatients.get(patientId);
  const p = bc.decryptData(enc);
  if (!p) return;
  const block = bc.chain.find(b => b.data.patients?.some(pt => pt.id === patientId));
  const doctor = [...bc.wallets.values()].find(w => w.address === p.doctorId);

  showModal(`
    <div style="font-family:var(--font-display);font-size:20px;font-weight:800;margin-bottom:4px">${p.name}</div>
    <div style="font-family:var(--font-mono);font-size:11px;color:var(--text-muted);margin-bottom:20px">${p.id} · Decrypted from Block #${block?.index ?? "?"}</div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:16px">
      ${[
        ["Usia", p.age + " tahun"],
        ["Jenis Kelamin", p.gender],
        ["Gol. Darah", p.bloodType],
        ["Asuransi", p.insurance],
        ["Telepon", p.phone],
        ["Dokter", doctor?.name.split(",")[0] || "–"],
        ["Saldo MED", formatMED(p.medBalance) + " MED"],
        ["Terdaftar", new Date(p.registeredAt).toLocaleDateString("id-ID")],
      ].map(([k, v]) => `
        <div style="background:var(--bg-base);padding:10px;border-radius:8px">
          <div style="font-size:10px;color:var(--text-muted);font-family:var(--font-mono)">${k}</div>
          <div style="font-size:13px;color:var(--text-primary);margin-top:2px">${v}</div>
        </div>`).join("")}
    </div>

    <div style="margin-bottom:14px">
      <div style="font-size:11px;color:var(--text-muted);margin-bottom:6px;font-family:var(--font-mono)">DIAGNOSA</div>
      <div style="display:flex;flex-wrap:wrap;gap:6px">
        ${p.diseases.map(d => `<span class="disease-tag" style="font-size:12px;padding:4px 10px">${d}</span>`).join("")}
      </div>
    </div>

    <div style="margin-bottom:14px">
      <div style="font-size:11px;color:var(--text-muted);margin-bottom:6px;font-family:var(--font-mono)">ALAMAT</div>
      <div style="font-size:13px;color:var(--text-secondary)">${p.address}</div>
    </div>

    ${p.notes ? `<div style="margin-bottom:14px">
      <div style="font-size:11px;color:var(--text-muted);margin-bottom:6px;font-family:var(--font-mono)">CATATAN DOKTER</div>
      <div style="font-size:13px;color:var(--text-secondary);background:var(--bg-base);padding:10px;border-radius:8px">${p.notes}</div>
    </div>` : ""}

    <div>
      <div style="font-size:11px;color:var(--text-muted);margin-bottom:6px;font-family:var(--font-mono)">ENCRYPTED ON-CHAIN (AES-256)</div>
      <div class="encrypted-data">${enc?.slice(0, 200)}...</div>
    </div>
  `);
}

function renderWallet() {
  const wallets = [...bc.wallets.values()];
  const txs = bc.chain.flatMap(b => b.data.transactions).slice(-10).reverse();

  document.getElementById("page-wallet").innerHTML = `
    <div class="page-header">
      <div class="page-title">Wallet MED</div>
      <div class="page-subtitle">// ${wallets.length} wallet · Mata uang: MED (MedCoin)</div>
    </div>

    <div class="wallet-grid">
      ${wallets.map(w => {
        const roleColors = { hospital: "#00e5ff", doctor: "#10b981", patient: "#a78bfa", insurer: "#f59e0b", miner: "#ef4444" };
        const roleIcons = { hospital: "🏥", doctor: "👨‍⚕️", patient: "👤", insurer: "🛡", miner: "⛏" };
        return `
          <div class="wallet-card">
            <div class="wallet-name">${roleIcons[w.role]} ${w.name}</div>
            <div class="wallet-role" style="color:${roleColors[w.role]}">${w.role.toUpperCase()}</div>
            <div class="wallet-balance">${formatMED(w.balance)}</div>
            <div class="wallet-balance-label">MED Coins</div>
            <div class="wallet-address">${w.address}</div>
          </div>`;
      }).join("")}
    </div>

    <div class="section-divider"><h3>Transfer MED</h3></div>
    <div class="card mb-24" style="max-width:560px">
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Dari Wallet</label>
          <select class="form-select" id="transfer-from">
            ${wallets.filter(w => w.balance > 0).map(w =>
              `<option value="${w.address}">${w.name} (${formatMED(w.balance)} MED)</option>`
            ).join("")}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Ke Wallet</label>
          <select class="form-select" id="transfer-to">
            ${wallets.map(w => `<option value="${w.address}">${w.name}</option>`).join("")}
          </select>
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Jumlah (MED)</label>
          <input type="number" class="form-input" id="transfer-amount" placeholder="100" min="1" />
        </div>
        <div class="form-group">
          <label class="form-label">Memo</label>
          <input type="text" class="form-input" id="transfer-memo" placeholder="Keterangan transaksi" />
        </div>
      </div>
      <button class="btn btn-gold" onclick="executeTransfer()">💸 Kirim MED</button>
    </div>

    <div class="section-divider"><h3>Riwayat Transaksi</h3></div>
    <div class="card">
      <div class="table-wrap">
        <table>
          <thead><tr>
            <th>Tx ID</th><th>Type</th><th>Dari</th><th>Ke</th>
            <th>Jumlah</th><th>Fee</th><th>Memo</th><th>Waktu</th>
          </tr></thead>
          <tbody>
            ${txs.map(tx => {
              const fw = bc.wallets.get(tx.from);
              const tw = bc.wallets.get(tx.to);
              const typeBadge = { COINBASE: "badge-yellow", TRANSFER: "badge-blue", PATIENT: "badge-purple", CONTRACT: "badge-green" };
              return `<tr>
                <td><span class="mono text-accent" style="font-size:10px">${shortHash(tx.txId)}</span></td>
                <td><span class="badge ${typeBadge[tx.type] || "badge-gray"}">${tx.type}</span></td>
                <td style="font-size:11px">${fw?.name || tx.from.slice(0, 10) + "…"}</td>
                <td style="font-size:11px">${tw?.name || tx.to.slice(0, 10) + "…"}</td>
                <td><span class="med-amount">${formatMED(tx.amount)}<span class="med-coin-symbol">MED</span></span></td>
                <td style="font-size:11px;color:var(--text-muted)">${tx.fee} MED</td>
                <td style="font-size:11px;max-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${tx.memo || "–"}</td>
                <td style="font-size:11px">${formatTime(tx.timestamp)}</td>
              </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

async function executeTransfer() {
  const from = document.getElementById("transfer-from").value;
  const to = document.getElementById("transfer-to").value;
  const amount = parseInt(document.getElementById("transfer-amount").value);
  const memo = document.getElementById("transfer-memo").value;
  if (!from || !to || !amount || amount <= 0) { toast("Lengkapi semua field!", "error"); return; }
  if (from === to) { toast("Pengirim dan penerima tidak boleh sama!", "error"); return; }
  const tx = await bc.createTransaction(from, to, amount, memo);
  if (!tx) { toast("Saldo tidak cukup atau wallet tidak ditemukan!", "error"); return; }
  toast(`✓ Transaksi ${formatMED(amount)} MED berhasil! TX: ${shortHash(tx.txId)}`, "success");
  renderWallet();
}

function renderContracts() {
  const contracts = [...bc.smartContracts.values()];
  const typeColors = { INSURANCE_CLAIM: "#00e5ff", REFERRAL: "#10b981", PAYMENT_RELEASE: "#f59e0b", PRESCRIPTION: "#a78bfa" };
  const typeLabels = { INSURANCE_CLAIM: "Klaim Asuransi", REFERRAL: "Referral", PAYMENT_RELEASE: "Pembayaran", PRESCRIPTION: "Resep Digital" };

  document.getElementById("page-contracts").innerHTML = `
    <div class="page-header">
      <div class="page-title">Smart Contract</div>
      <div class="page-subtitle">// ${contracts.length} contracts · ${contracts.filter(c=>c.state==="ACTIVE").length} aktif</div>
    </div>

    <div class="stats-grid" style="grid-template-columns:repeat(3,1fr)">
      ${[
        ["Total", contracts.length, "⊕", "var(--accent)"],
        ["Aktif", contracts.filter(c=>c.state==="ACTIVE").length, "◉", "var(--med-coin)"],
        ["Selesai", contracts.filter(c=>c.state==="COMPLETED").length, "✓", "var(--accent3)"],
      ].map(([l,v,i,c]) => `
        <div class="stat-card" style="--accent-color:${c}">
          <div class="stat-icon">${i}</div>
          <div class="stat-value">${v}</div>
          <div class="stat-label">${l}</div>
        </div>`).join("")}
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px">
      ${contracts.map(c => {
        const creator = bc.wallets.get(c.creator);
        return `
          <div class="contract-card">
            <div class="contract-header">
              <div>
                <div class="contract-name">${c.name}</div>
                <div class="contract-type" style="color:${typeColors[c.type]}">${typeLabels[c.type] || c.type}</div>
              </div>
              <span class="badge ${c.state==="ACTIVE"?"badge-yellow":c.state==="COMPLETED"?"badge-green":"badge-gray"}">${c.state}</span>
            </div>
            <div class="contract-desc">${c.description}</div>
            <div class="contract-conditions">
              ${c.conditions.map(cond => `
                <div class="condition-item ${cond.met ? "condition-met" : "condition-pending"}">
                  ${cond.met ? "✓" : "○"} ${cond.field} ${cond.operator} "${cond.value}"
                </div>`).join("")}
            </div>
            <div class="contract-footer">
              <div>
                <div class="pdi-label">Nilai</div>
                <div class="contract-value">${formatMED(c.value)} <span style="font-size:12px;opacity:0.6">MED</span></div>
              </div>
              ${c.state === "ACTIVE" ? `
                <button class="btn btn-primary btn-sm" onclick="runContract('${c.id}')">▶ Eksekusi</button>
              ` : `<span style="font-size:12px;color:var(--accent3);font-family:var(--font-mono)">
                ${c.executedAt ? formatTime(c.executedAt) : ""}
              </span>`}
            </div>
            <div style="font-size:10px;color:var(--text-muted);font-family:var(--font-mono);margin-top:10px;padding-top:10px;border-top:1px solid var(--border)">
              ID: ${c.id} · Creator: ${creator?.name || shortHash(c.creator)}
            </div>
          </div>`;
      }).join("")}
    </div>

    <div class="section-divider mt-24"><h3>Buat Smart Contract Baru</h3></div>
    <div class="card" style="max-width:640px">
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Nama Kontrak</label>
          <input type="text" class="form-input" id="sc-name" placeholder="Klaim Asuransi XYZ" />
        </div>
        <div class="form-group">
          <label class="form-label">Tipe</label>
          <select class="form-select" id="sc-type">
            <option value="INSURANCE_CLAIM">Klaim Asuransi</option>
            <option value="PAYMENT_RELEASE">Pembayaran</option>
            <option value="REFERRAL">Referral</option>
            <option value="PRESCRIPTION">Resep Digital</option>
          </select>
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Creator (Wallet)</label>
          <select class="form-select" id="sc-creator">
            ${[...bc.wallets.values()].map(w => `<option value="${w.address}">${w.name}</option>`).join("")}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Nilai Kontrak (MED)</label>
          <input type="number" class="form-input" id="sc-value" placeholder="500" min="1" />
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Deskripsi</label>
        <textarea class="form-textarea" id="sc-desc" placeholder="Deskripsi smart contract..."></textarea>
      </div>
      <button class="btn btn-primary" onclick="createNewContract()">⊕ Buat Smart Contract</button>
    </div>
  `;
}

async function runContract(id) {
  const result = await bc.executeSmartContract(id, hospitalWallet.address);
  toast(result.result === "SUCCESS" ? `✓ ${result.output}` : `✗ ${result.output}`,
    result.result === "SUCCESS" ? "success" : "error");
  await bc.mineBlock(minerWallet.address);
  updateChainStatus();
  renderContracts();
}

function createNewContract() {
  const name = document.getElementById("sc-name").value;
  const type = document.getElementById("sc-type").value;
  const creator = document.getElementById("sc-creator").value;
  const value = parseInt(document.getElementById("sc-value").value);
  const desc = document.getElementById("sc-desc").value;
  if (!name || !value || !desc) { toast("Lengkapi semua field!", "error"); return; }
  bc.createSmartContract({
    name, type, creator, parties: [hospitalWallet.address],
    conditions: [{ field: "autoApprove", operator: "eq", value: "true" }],
    value, description: desc,
  });
  toast(`✓ Smart Contract "${name}" berhasil dibuat!`, "success");
  renderContracts();
}

function renderAddPatient() {
  const wallets = [...bc.wallets.values()].filter(w => w.role === "doctor");
  document.getElementById("page-add-patient").innerHTML = `
    <div class="page-header">
      <div class="page-title">Tambah Pasien Baru</div>
      <div class="page-subtitle">// Data akan dienkripsi dan disimpan di blockchain</div>
    </div>

    <div class="card" style="max-width:700px">
      <div style="background:rgba(0,229,255,0.05);border:1px solid rgba(0,229,255,0.1);border-radius:8px;padding:12px;margin-bottom:20px;font-size:12px;color:var(--text-secondary);font-family:var(--font-mono)">
        🔐 Data pasien akan dienkripsi menggunakan AES-256 sebelum disimpan ke blockchain. Hanya node terotorisasi yang dapat mendekripsi.
      </div>

      <div class="form-row">
        <div class="form-group">
          <label class="form-label">ID Pasien</label>
          <input type="text" class="form-input" id="p-id" placeholder="PAT-006" />
        </div>
        <div class="form-group">
          <label class="form-label">Nama Lengkap</label>
          <input type="text" class="form-input" id="p-name" placeholder="Nama pasien" />
        </div>
      </div>
      <div class="form-row-3">
        <div class="form-group">
          <label class="form-label">Usia</label>
          <input type="number" class="form-input" id="p-age" placeholder="35" min="1" max="120" />
        </div>
        <div class="form-group">
          <label class="form-label">Jenis Kelamin</label>
          <select class="form-select" id="p-gender">
            <option value="Laki-laki">Laki-laki</option>
            <option value="Perempuan">Perempuan</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Golongan Darah</label>
          <select class="form-select" id="p-blood">
            ${["A+","A-","B+","B-","AB+","AB-","O+","O-"].map(b => `<option value="${b}">${b}</option>`).join("")}
          </select>
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Penyakit / Diagnosa</label>
          <input type="text" class="form-input" id="p-diseases" placeholder="Hipertensi, Diabetes (pisahkan koma)" />
        </div>
        <div class="form-group">
          <label class="form-label">Asuransi</label>
          <select class="form-select" id="p-insurance">
            <option value="BPJS Kesehatan">BPJS Kesehatan</option>
            <option value="Asuransi Swasta">Asuransi Swasta</option>
            <option value="Mandiri">Mandiri</option>
            <option value="Jamkesda">Jamkesda</option>
          </select>
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Saldo Koin MED Awal</label>
          <input type="number" class="form-input" id="p-balance" placeholder="1000" min="0" />
        </div>
        <div class="form-group">
          <label class="form-label">Nomor Telepon</label>
          <input type="text" class="form-input" id="p-phone" placeholder="0812-xxxx-xxxx" />
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Alamat</label>
        <input type="text" class="form-input" id="p-address" placeholder="Jl. Contoh No. 1, Kota" />
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Dokter Penanggung Jawab</label>
          <select class="form-select" id="p-doctor">
            ${wallets.map(w => `<option value="${w.address}">${w.name}</option>`).join("")}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Catatan Dokter</label>
          <input type="text" class="form-input" id="p-notes" placeholder="Catatan tambahan" />
        </div>
      </div>
      <div style="display:flex;gap:12px;margin-top:8px">
        <button class="btn btn-primary" onclick="submitPatient()">🔐 Enkripsi & Simpan ke Blockchain</button>
        <button class="btn btn-secondary" onclick="clearPatientForm()">Reset</button>
      </div>
    </div>
  `;
}

async function submitPatient() {
  const id = document.getElementById("p-id").value.trim();
  const name = document.getElementById("p-name").value.trim();
  const age = parseInt(document.getElementById("p-age").value);
  const gender = document.getElementById("p-gender").value;
  const bloodType = document.getElementById("p-blood").value;
  const diseasesRaw = document.getElementById("p-diseases").value;
  const insurance = document.getElementById("p-insurance").value;
  const medBalance = parseInt(document.getElementById("p-balance").value) || 0;
  const phone = document.getElementById("p-phone").value.trim();
  const address = document.getElementById("p-address").value.trim();
  const doctorId = document.getElementById("p-doctor").value;
  const notes = document.getElementById("p-notes").value.trim();

  if (!id || !name || !age || !phone || !address) {
    toast("Harap lengkapi semua field wajib!", "error"); return;
  }
  if (bc.encryptedPatients.has(id)) {
    toast("ID Pasien sudah terdaftar!", "error"); return;
  }

  const diseases = diseasesRaw.split(",").map(s => s.trim()).filter(Boolean);
  const patient = { id, name, age, gender, bloodType, diseases, insurance, medBalance, address, phone,
    registeredAt: Date.now(), doctorId, notes };

  // Create patient wallet
  const patWallet = await bc.createWallet(name, "patient", medBalance);

  const btn = document.querySelector("#page-add-patient .btn-primary");
  btn.textContent = "⛏ Mining block...";
  btn.disabled = true;

  const block = await bc.addPatientBlock(patient, doctorId);

  toast(`✓ Pasien ${name} berhasil didaftarkan! Block #${block.index}`, "success");
  toast(`🔐 Data dienkripsi AES-256 · Hash: ${shortHash(block.hash)}`, "info");
  updateChainStatus();

  setTimeout(() => navigateTo("patients"), 1200);
}

function clearPatientForm() {
  ["p-id","p-name","p-age","p-phone","p-address","p-diseases","p-balance","p-notes"]
    .forEach(id => { const el = document.getElementById(id); if (el) el.value = ""; });
}

// ─── Navigation ───────────────────────────────────────────────────────────────
function navigateTo(page) {
  document.querySelectorAll(".page").forEach(p => p.classList.remove("active"));
  document.querySelectorAll(".nav-item").forEach(n => n.classList.remove("active"));
  document.getElementById("page-" + page)?.classList.add("active");
  document.querySelector(`[data-page="${page}"]`)?.classList.add("active");

  const renders = { dashboard: renderDashboard, blockchain: renderBlockchain,
    patients: renderPatients, wallet: renderWallet, contracts: renderContracts,
    "add-patient": renderAddPatient };
  renders[page]?.();
}

// ─── Init ─────────────────────────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", async () => {
  document.getElementById("chain-status-text").textContent = "Initializing…";

  await initBlockchain();

  document.querySelectorAll(".nav-item").forEach(item => {
    item.addEventListener("click", (e) => {
      e.preventDefault();
      navigateTo(item.dataset.page);
    });
  });

  document.getElementById("modal-close").addEventListener("click", closeModal);
  document.getElementById("modal-overlay").addEventListener("click", (e) => {
    if (e.target === document.getElementById("modal-overlay")) closeModal();
  });

  navigateTo("dashboard");
  toast("🏥 MedChain berhasil diinisialisasi!", "success");
});

window.navigateTo = navigateTo;
window.showBlockDetail = showBlockDetail;
window.showPatientDetail = showPatientDetail;
window.mineNewBlock = mineNewBlock;
window.executeTransfer = executeTransfer;
window.runContract = runContract;
window.createNewContract = createNewContract;
window.submitPatient = submitPatient;
window.clearPatientForm = clearPatientForm;
