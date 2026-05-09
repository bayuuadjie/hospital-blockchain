import * as crypto from "crypto";

// ─── Types ────────────────────────────────────────────────────────────────────

export type BloodType = "A+" | "A-" | "B+" | "B-" | "AB+" | "AB-" | "O+" | "O-";
export type Gender = "Laki-laki" | "Perempuan";
export type InsuranceType = "BPJS Kesehatan" | "Asuransi Swasta" | "Mandiri" | "Jamkesda";

export interface PatientData {
  id: string;
  name: string;
  age: number;
  gender: Gender;
  bloodType: BloodType;
  diseases: string[];
  insurance: InsuranceType;
  medBalance: number;
  address: string;
  phone: string;
  registeredAt: number;
  doctorId: string;
  notes?: string;
}

export interface Transaction {
  txId: string;
  from: string;       // wallet address or "COINBASE"
  to: string;         // wallet address
  amount: number;
  fee: number;
  timestamp: number;
  type: "COINBASE" | "TRANSFER" | "PAYMENT" | "CONTRACT";
  memo?: string;
  contractId?: string;
  signature?: string;
}

export interface BlockData {
  transactions: Transaction[];
  patients?: PatientData[];
  contractExecutions?: ContractExecution[];
}

export interface Block {
  index: number;
  timestamp: number;
  data: BlockData;
  previousHash: string;
  hash: string;
  nonce: number;
  miner: string;
  reward: number;
  difficulty: number;
  merkleRoot: string;
}

export interface Wallet {
  address: string;
  publicKey: string;
  privateKey: string;
  name: string;
  role: "hospital" | "patient" | "doctor" | "insurer" | "miner";
  balance: number;
  createdAt: number;
}

export interface SmartContract {
  id: string;
  name: string;
  type: "INSURANCE_CLAIM" | "PAYMENT_RELEASE" | "REFERRAL" | "PRESCRIPTION";
  creator: string;
  parties: string[];
  conditions: ContractCondition[];
  state: "PENDING" | "ACTIVE" | "COMPLETED" | "CANCELLED";
  createdAt: number;
  executedAt?: number;
  value: number;
  description: string;
}

export interface ContractCondition {
  field: string;
  operator: "eq" | "gt" | "lt" | "gte" | "lte";
  value: string | number;
  met?: boolean;
}

export interface ContractExecution {
  contractId: string;
  executedBy: string;
  timestamp: number;
  result: "SUCCESS" | "FAILED";
  output: string;
}

// ─── Crypto Utilities ─────────────────────────────────────────────────────────

export function sha256(data: string): string {
  return crypto.createHash("sha256").update(data).digest("hex");
}

export function generateKeyPair(): { publicKey: string; privateKey: string } {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });
  return { publicKey, privateKey };
}

export function deriveAddress(publicKey: string): string {
  return "MED" + sha256(publicKey).slice(0, 32).toUpperCase();
}

export function signData(data: string, privateKey: string): string {
  const sign = crypto.createSign("SHA256");
  sign.update(data);
  return sign.sign(privateKey, "hex");
}

export function verifySignature(data: string, signature: string, publicKey: string): boolean {
  try {
    const verify = crypto.createVerify("SHA256");
    verify.update(data);
    return verify.verify(publicKey, signature, "hex");
  } catch {
    return false;
  }
}

export function encryptPatientData(data: PatientData, key: string): string {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(
    "aes-256-cbc",
    crypto.createHash("sha256").update(key).digest(),
    iv
  );
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(data), "utf8"),
    cipher.final(),
  ]);
  return iv.toString("hex") + ":" + encrypted.toString("hex");
}

export function decryptPatientData(encryptedData: string, key: string): PatientData {
  const [ivHex, dataHex] = encryptedData.split(":");
  const iv = Buffer.from(ivHex, "hex");
  const decipher = crypto.createDecipheriv(
    "aes-256-cbc",
    crypto.createHash("sha256").update(key).digest(),
    iv
  );
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, "hex")),
    decipher.final(),
  ]);
  return JSON.parse(decrypted.toString("utf8"));
}

export function buildMerkleRoot(txIds: string[]): string {
  if (txIds.length === 0) return sha256("empty");
  if (txIds.length === 1) return sha256(txIds[0]);
  const pairs: string[] = [];
  for (let i = 0; i < txIds.length; i += 2) {
    const left = txIds[i];
    const right = i + 1 < txIds.length ? txIds[i + 1] : txIds[i];
    pairs.push(sha256(left + right));
  }
  return buildMerkleRoot(pairs);
}

// ─── Blockchain ───────────────────────────────────────────────────────────────

export class MedBlockchain {
  chain: Block[] = [];
  difficulty = 3;
  miningReward = 50; // MED coins
  pendingTransactions: Transaction[] = [];
  wallets: Map<string, Wallet> = new Map();
  smartContracts: Map<string, SmartContract> = new Map();
  encryptionKey = "MEDCHAIN_SECRET_KEY_2024";
  encryptedPatients: Map<string, string> = new Map(); // patientId -> encrypted

  constructor() {
    this.chain.push(this.createGenesisBlock());
  }

  private createGenesisBlock(): Block {
    const coinbaseTx: Transaction = {
      txId: sha256("GENESIS_COINBASE_" + Date.now()),
      from: "COINBASE",
      to: "GENESIS_WALLET",
      amount: 1_000_000,
      fee: 0,
      timestamp: new Date("2024-01-01").getTime(),
      type: "COINBASE",
      memo: "MED Coin Genesis — RS MedChain Indonesia",
    };

    const genesisData: BlockData = { transactions: [coinbaseTx] };
    const merkleRoot = buildMerkleRoot([coinbaseTx.txId]);

    const block: Block = {
      index: 0,
      timestamp: new Date("2024-01-01").getTime(),
      data: genesisData,
      previousHash: "0000000000000000000000000000000000000000000000000000000000000000",
      hash: "",
      nonce: 0,
      miner: "GENESIS",
      reward: 1_000_000,
      difficulty: 1,
      merkleRoot,
    };

    block.hash = this.calculateHash(block);
    return block;
  }

  calculateHash(block: Omit<Block, "hash">): string {
    return sha256(
      block.index +
        block.timestamp +
        JSON.stringify(block.data) +
        block.previousHash +
        block.nonce +
        block.miner +
        block.merkleRoot
    );
  }

  getLatestBlock(): Block {
    return this.chain[this.chain.length - 1];
  }

  mineBlock(minerAddress: string): Block {
    const coinbaseTx: Transaction = {
      txId: sha256("COINBASE_" + minerAddress + "_" + Date.now()),
      from: "COINBASE",
      to: minerAddress,
      amount: this.miningReward,
      fee: 0,
      timestamp: Date.now(),
      type: "COINBASE",
      memo: "Block mining reward — MED",
    };

    const allTx = [coinbaseTx, ...this.pendingTransactions];
    const merkleRoot = buildMerkleRoot(allTx.map((t) => t.txId));

    const newBlock: Block = {
      index: this.chain.length,
      timestamp: Date.now(),
      data: { transactions: allTx },
      previousHash: this.getLatestBlock().hash,
      hash: "",
      nonce: 0,
      miner: minerAddress,
      reward: this.miningReward,
      difficulty: this.difficulty,
      merkleRoot,
    };

    // Proof of Work
    const prefix = "0".repeat(this.difficulty);
    while (!newBlock.hash.startsWith(prefix)) {
      newBlock.nonce++;
      newBlock.hash = this.calculateHash(newBlock);
    }

    this.chain.push(newBlock);
    this.pendingTransactions = [];

    // Credit miner
    const wallet = this.wallets.get(minerAddress);
    if (wallet) wallet.balance += this.miningReward;

    return newBlock;
  }

  addPatientBlock(patient: PatientData, doctorAddress: string): Block {
    const encrypted = encryptPatientData(patient, this.encryptionKey);
    this.encryptedPatients.set(patient.id, encrypted);

    const patientTx: Transaction = {
      txId: sha256("PATIENT_" + patient.id + "_" + Date.now()),
      from: doctorAddress,
      to: "PATIENT_REGISTRY",
      amount: 0,
      fee: 1,
      timestamp: Date.now(),
      type: "CONTRACT",
      memo: `Patient registered: ${patient.name} [ENCRYPTED]`,
    };

    const merkleRoot = buildMerkleRoot([patientTx.txId]);

    const newBlock: Block = {
      index: this.chain.length,
      timestamp: Date.now(),
      data: {
        transactions: [patientTx],
        patients: [{ ...patient, notes: "[DATA ENCRYPTED ON CHAIN]" }],
      },
      previousHash: this.getLatestBlock().hash,
      hash: "",
      nonce: 0,
      miner: "HOSPITAL_NODE",
      reward: 0,
      difficulty: this.difficulty,
      merkleRoot,
    };

    const prefix = "0".repeat(this.difficulty);
    while (!newBlock.hash.startsWith(prefix)) {
      newBlock.nonce++;
      newBlock.hash = this.calculateHash(newBlock);
    }

    this.chain.push(newBlock);
    return newBlock;
  }

  createTransaction(from: string, to: string, amount: number, memo?: string): Transaction | null {
    const fromWallet = this.wallets.get(from);
    if (!fromWallet) return null;
    const fee = Math.max(1, Math.floor(amount * 0.01));
    if (fromWallet.balance < amount + fee) return null;

    const tx: Transaction = {
      txId: sha256(from + to + amount + Date.now()),
      from,
      to,
      amount,
      fee,
      timestamp: Date.now(),
      type: "TRANSFER",
      memo,
    };

    fromWallet.balance -= amount + fee;
    const toWallet = this.wallets.get(to);
    if (toWallet) toWallet.balance += amount;

    this.pendingTransactions.push(tx);
    return tx;
  }

  createWallet(name: string, role: Wallet["role"], initialBalance = 0): Wallet {
    const { publicKey, privateKey } = generateKeyPair();
    const address = deriveAddress(publicKey);
    const wallet: Wallet = {
      address,
      publicKey,
      privateKey,
      name,
      role,
      balance: initialBalance,
      createdAt: Date.now(),
    };
    this.wallets.set(address, wallet);
    return wallet;
  }

  createSmartContract(contract: Omit<SmartContract, "id" | "createdAt" | "state">): SmartContract {
    const id = sha256("CONTRACT_" + Date.now() + Math.random());
    const sc: SmartContract = {
      ...contract,
      id,
      createdAt: Date.now(),
      state: "ACTIVE",
    };
    this.smartContracts.set(id, sc);
    return sc;
  }

  executeSmartContract(contractId: string, executor: string): ContractExecution {
    const contract = this.smartContracts.get(contractId);
    if (!contract) {
      return { contractId, executedBy: executor, timestamp: Date.now(), result: "FAILED", output: "Contract not found" };
    }

    // Check conditions (simulate evaluation)
    const allMet = contract.conditions.every((c) => {
      c.met = true; // simulation: all pass
      return true;
    });

    const execution: ContractExecution = {
      contractId,
      executedBy: executor,
      timestamp: Date.now(),
      result: allMet ? "SUCCESS" : "FAILED",
      output: allMet
        ? `Contract ${contract.name} executed successfully. Value: ${contract.value} MED transferred.`
        : "Conditions not met.",
    };

    if (allMet) {
      contract.state = "COMPLETED";
      contract.executedAt = Date.now();
      // Execute payment
      const fromWallet = this.wallets.get(contract.creator);
      const toWallet = this.wallets.get(contract.parties[0]);
      if (fromWallet && fromWallet.balance >= contract.value) {
        fromWallet.balance -= contract.value;
        if (toWallet) toWallet.balance += contract.value;
      }
    }

    // Mine a block with this execution
    const execTx: Transaction = {
      txId: sha256("EXEC_" + contractId + Date.now()),
      from: executor,
      to: contract.parties[0] || "CONTRACT",
      amount: contract.value,
      fee: 2,
      timestamp: Date.now(),
      type: "CONTRACT",
      contractId,
      memo: execution.output,
    };
    this.pendingTransactions.push(execTx);

    return execution;
  }

  isChainValid(): boolean {
    for (let i = 1; i < this.chain.length; i++) {
      const current = this.chain[i];
      const previous = this.chain[i - 1];
      if (current.previousHash !== previous.hash) return false;
      const { hash, ...rest } = current;
      if (this.calculateHash(rest) !== hash) return false;
    }
    return true;
  }

  getStats() {
    const totalBlocks = this.chain.length;
    const patientBlocks = this.chain.filter(
      (b) => b.data.patients && b.data.patients.length > 0
    ).length;
    const totalTx = this.chain.reduce((s, b) => s + b.data.transactions.length, 0);
    const totalMined = this.chain.reduce((s, b) => s + b.reward, 0);
    const totalWallets = this.wallets.size;
    const totalContracts = this.smartContracts.size;
    const activeContracts = [...this.smartContracts.values()].filter(
      (c) => c.state === "ACTIVE"
    ).length;

    return {
      totalBlocks,
      patientBlocks,
      coinBlocks: totalBlocks - patientBlocks,
      totalTransactions: totalTx,
      totalMedMined: totalMined,
      totalWallets,
      totalContracts,
      activeContracts,
      isValid: this.isChainValid(),
      difficulty: this.difficulty,
      pendingTx: this.pendingTransactions.length,
    };
  }
}
