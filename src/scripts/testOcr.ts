/**
 * OCR Test Script — Local
 *
 * Testing OCR (Gemini atau OpenAI) dari local machine.
 * Bisa test pakai image file langsung ATAU ambil sample dari DB lokal.
 *
 * Mode 1 — Test image file langsung (tanpa DB):
 *   npx ts-node src/scripts/testOcr.ts --image ./path/ke/gambar.webp
 *
 * Mode 2 — Ambil N sample screen dari DB lokal:
 *   npx ts-node src/scripts/testOcr.ts
 *   npx ts-node src/scripts/testOcr.ts --sample 5
 *
 * Ganti provider:
 *   OCR_PROVIDER=openai npx ts-node src/scripts/testOcr.ts --image ./foo.webp
 *   OCR_PROVIDER=gemini npx ts-node src/scripts/testOcr.ts --sample 3
 *
 * Override MongoDB (default: ambil dari config.env):
 *   MONGO_URI=mongodb://localhost:27017/screenboard npx ts-node src/scripts/testOcr.ts
 */

import path from "path";
import fs from "fs";
import dotenv from "dotenv";

// Load config.env tapi jangan strict — test script tidak butuh semua field
dotenv.config({ path: path.resolve(__dirname, "../../config.env") });

import { extractOcrText as extractOcrTextGemini } from "../lib/ocrScreen";
import { extractOcrText as extractOcrTextOpenAI } from "../lib/ocrScreenOpenAI";

// ─── Config ──────────────────────────────────────────────────────────────────

const OCR_PROVIDER = (process.env.OCR_PROVIDER ?? "gemini").toLowerCase();
const extractOcrText = OCR_PROVIDER === "openai" ? extractOcrTextOpenAI : extractOcrTextGemini;

const PRICE_INPUT_PER_M = parseFloat(
  process.env.PRICE_INPUT ?? (OCR_PROVIDER === "openai" ? "0.15" : "0.075")
);
const PRICE_OUTPUT_PER_M = parseFloat(
  process.env.PRICE_OUTPUT ?? (OCR_PROVIDER === "openai" ? "0.60" : "0.30")
);

// ─── CLI args ─────────────────────────────────────────────────────────────────

const args = process.argv.slice(2);
const imageArgIdx = args.indexOf("--image");
const sampleArgIdx = args.indexOf("--sample");

const imageArg: string | null = imageArgIdx !== -1 ? args[imageArgIdx + 1] : null;
const sampleCount: number = sampleArgIdx !== -1 ? parseInt(args[sampleArgIdx + 1] ?? "3", 10) : 3;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatCost(inputTokens: number, outputTokens: number): string {
  const cost =
    (inputTokens / 1_000_000) * PRICE_INPUT_PER_M +
    (outputTokens / 1_000_000) * PRICE_OUTPUT_PER_M;
  return `$${cost.toFixed(5)}`;
}

function printResult(label: string, ocrText: string | null, inputTokens: number, outputTokens: number) {
  console.log("\n" + "─".repeat(60));
  console.log(`📄  ${label}`);
  console.log("─".repeat(60));
  if (!ocrText) {
    console.log("  (tidak ada teks ditemukan)");
  } else {
    const words = ocrText.split(" ");
    console.log(`  Kata unik  : ${words.length}`);
    console.log(`  Preview    : ${words.slice(0, 20).join(" ")}${words.length > 20 ? " ..." : ""}`);
    console.log(`\n  Full text  :\n  ${ocrText}`);
  }
  console.log(`\n  Tokens     : input=${inputTokens.toLocaleString()} | output=${outputTokens.toLocaleString()}`);
  console.log(`  Cost       : ${formatCost(inputTokens, outputTokens)}`);
}

// ─── Mode 1: Test image langsung ─────────────────────────────────────────────

async function testSingleImage(imagePath: string) {
  const absolutePath = path.isAbsolute(imagePath)
    ? imagePath
    : path.resolve(process.cwd(), imagePath);

  if (!fs.existsSync(absolutePath)) {
    console.error(`\n❌  File tidak ditemukan: ${absolutePath}`);
    process.exit(1);
  }

  // extractOcrText expects relative path from cwd
  const relativePath = path.relative(process.cwd(), absolutePath);

  console.log(`\n🔍  Testing OCR pada: ${absolutePath}`);

  try {
    const { text, inputTokens, outputTokens } = await extractOcrText(relativePath);
    printResult(path.basename(imagePath), text, inputTokens, outputTokens);
  } catch (err: any) {
    console.error(`\n❌  Error: ${err?.message ?? err}`);
    process.exit(1);
  }
}

// ─── Mode 2: Sample dari DB lokal ────────────────────────────────────────────

async function testFromDb() {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    console.error("\n❌  MONGO_URI tidak di-set. Tambahkan ke config.env atau jalankan:");
    console.error("   MONGO_URI=mongodb://localhost:27017/namadb npx ts-node src/scripts/testOcr.ts");
    process.exit(1);
  }

  let mongoose: typeof import("mongoose");
  let Screen: any;

  try {
    mongoose = await import("mongoose");
    const screenModule = await import("../models/screen");
    Screen = screenModule.default;
  } catch (err: any) {
    console.error("❌  Gagal import module:", err?.message ?? err);
    process.exit(1);
  }

  console.log(`\n🔌  Connecting to MongoDB...`);
  await mongoose.connect(mongoUri);
  console.log("✅  Connected\n");

  const samples = await Screen.find({
    deletedAt: null,
    image: { $ne: null },
    ocrText: { $in: [null, ""] },
  })
    .select("_id name image")
    .limit(sampleCount)
    .lean();

  if (samples.length === 0) {
    console.log("⚠️   Tidak ada screen pending OCR di DB. Coba pakai --image untuk test file langsung.");
    await mongoose.disconnect();
    return;
  }

  console.log(`📊  Mengambil ${samples.length} sample screen dari DB\n`);

  let totalInput = 0;
  let totalOutput = 0;

  for (let i = 0; i < samples.length; i++) {
    const screen = samples[i] as any;
    const label = `[${i + 1}/${samples.length}] ${screen.name || screen._id} — ${screen.image}`;

    console.log(`\n⏳  ${label}`);

    try {
      const { text, inputTokens, outputTokens } = await extractOcrText(screen.image);
      totalInput += inputTokens;
      totalOutput += outputTokens;
      printResult(label, text, inputTokens, outputTokens);
    } catch (err: any) {
      console.error(`  ❌  Error: ${err?.message ?? err}`);
    }
  }

  console.log("\n" + "═".repeat(60));
  console.log("TOTAL");
  console.log(`  Screens    : ${samples.length}`);
  console.log(`  Tokens in  : ${totalInput.toLocaleString()}`);
  console.log(`  Tokens out : ${totalOutput.toLocaleString()}`);
  console.log(`  Cost total : ${formatCost(totalInput, totalOutput)}`);
  console.log("═".repeat(60));

  await mongoose.disconnect();
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log("═".repeat(60));
  console.log("  OCR TEST SCRIPT");
  console.log(`  Provider : ${OCR_PROVIDER.toUpperCase()}`);
  console.log(`  Model    : ${OCR_PROVIDER === "openai" ? "gpt-4o-mini" : "gemini-3.1-flash-lite"}`);
  console.log(`  Harga    : $${PRICE_INPUT_PER_M}/1M input | $${PRICE_OUTPUT_PER_M}/1M output`);
  console.log("═".repeat(60));

  if (imageArg) {
    await testSingleImage(imageArg);
  } else {
    console.log(`  Mode     : DB sample (${sampleCount} screen)`);
    await testFromDb();
  }

  console.log("\n✅  Selesai.\n");
}

main().catch((err) => {
  console.error("\n❌  Fatal error:", err);
  process.exit(1);
});
