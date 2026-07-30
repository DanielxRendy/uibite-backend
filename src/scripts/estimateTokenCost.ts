/**
 * Token Cost Estimator
 *
 * Jalankan 1 sample Analyze + 1 sample OCR call ke Gemini API,
 * ukur token usage nyata, lalu estimasi biaya total semua screen pending.
 *
 * Cara jalankan:
 *   npx ts-node src/scripts/estimateTokenCost.ts
 *
 * ⚠️  Cek harga terbaru model kamu di: https://ai.google.dev/gemini-api/docs/pricing
 *
 * Optional env vars untuk override harga ($ per 1 JUTA token):
 *   PRICE_INPUT=0.075     (default: 0.075)
 *   PRICE_OUTPUT=0.30     (default: 0.30)
 */

import mongoose from "mongoose";
import { GoogleGenerativeAI } from "@google/generative-ai";
import fs from "fs";
import path from "path";
import config from "../config";
import Screen from "../models/screen";
import App from "../models/app";
import Modul from "../models/modul";
import ScreenCategory from "../models/screenCategory";
import {
  SCREEN_TYPE_CANONICAL,
  UI_ELEMENTS_CANONICAL,
  VISUAL_STYLE_CANONICAL,
} from "../lib/geminiScreen";

// ─── Harga per 1 Juta Token ─────────────────────────────────────────────────
// Model: gemini-3.1-flash-lite (cek harga terkini di Google AI Studio)
const PRICE_INPUT_PER_M = parseFloat(process.env.PRICE_INPUT ?? "0.25");
const PRICE_OUTPUT_PER_M = parseFloat(process.env.PRICE_OUTPUT ?? "1.50");

const MODEL_NAME = "gemini-3.1-flash-lite";

// ─── Helper ─────────────────────────────────────────────────────────────────

function usd(amount: number) {
  return `$${amount.toFixed(4)}`;
}

function formatNumber(n: number) {
  return n.toLocaleString("id-ID");
}

function calcCost(inputTokens: number, outputTokens: number) {
  const inputCost = (inputTokens / 1_000_000) * PRICE_INPUT_PER_M;
  const outputCost = (outputTokens / 1_000_000) * PRICE_OUTPUT_PER_M;
  return { inputCost, outputCost, totalCost: inputCost + outputCost };
}

function loadImageAsBase64(imagePath: string): { base64: string; mimeType: string } | null {
  const absolutePath = path.join(process.cwd(), imagePath);
  if (!fs.existsSync(absolutePath)) return null;
  const buffer = fs.readFileSync(absolutePath);
  const mimeType = imagePath.endsWith(".webp")
    ? "image/webp"
    : imagePath.endsWith(".png")
    ? "image/png"
    : "image/jpeg";
  return { base64: buffer.toString("base64"), mimeType };
}

function buildAnalyzePrompt(screen: any, appName: string, modulName: string, categoryName: string) {
  return `You are a senior UX Researcher and conversion rate optimization expert.

Analyze this UI screenshot and return a structured JSON response. Be specific, actionable, and concise. Write in English only.

Context:
- Screen name: ${screen.name || "Unknown"}
- App: ${appName || "Unknown"}
- Flow/Module: ${modulName || "Unknown"}
- Screen category: ${categoryName || "Unknown"}
- Tags: ${screen.tags?.length ? (screen.tags as string[]).join(", ") : "none"}
- Description: ${screen.description || "none"}

Analyze the screenshot carefully and return ONLY valid JSON with this exact structure:
{
  "ux_goal": "Primary UX goal this screen serves (1-2 sentences)",
  "funnel_stage": "one of exactly: awareness | activation | retention | referral | revenue",
  "design_patterns": ["design pattern 1", "design pattern 2", "design pattern 3"],
  "weaknesses": ["specific UX weakness 1", "specific UX weakness 2"],
  "psychology_principles": ["principle applied 1", "principle applied 2"],
  "conversion_risk": "one of exactly: low | medium | high",
  "accessibility_issues": ["issue 1 if any, else empty array"],
  "screen_type": "one of exactly: ${SCREEN_TYPE_CANONICAL.join(" | ")} — pick the single best match",
  "ui_elements": ["pick from: ${UI_ELEMENTS_CANONICAL.join(", ")} — list only elements clearly visible"],
  "visual_style": "one of exactly: ${VISUAL_STYLE_CANONICAL.join(" | ")} — pick the single best match"
}`;
}

const OCR_PROMPT = `You are an OCR engine specialized in mobile and web UI screenshots.

Extract ALL visible text from this UI screenshot. Focus on text that a user would read or interact with.

SKIP these (do not include):
- System status bar (time, battery, signal icons)
- Watermarks or app store badges
- Random numbers unrelated to UI content
- Decorative symbols or icons without text

Return ONLY valid JSON with this exact structure:
{
  "visible_text": "all visible text joined into one string, space-separated",
  "interactive_labels": ["button text", "link text", "tab labels", "menu items", "CTA text"],
  "headings": ["main titles", "section headers", "screen titles"],
  "form_labels": ["input labels", "placeholder text", "error messages", "hint text"]
}

If no text is visible or extractable, return:
{ "visible_text": "", "interactive_labels": [], "headings": [], "form_labels": [] }`;

// ─── Main ────────────────────────────────────────────────────────────────────

async function run() {
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("          GEMINI TOKEN COST ESTIMATOR — UIBite Screens         ");
  console.log("═══════════════════════════════════════════════════════════════\n");

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error("❌  GEMINI_API_KEY tidak di-set. Keluar.");
    process.exit(1);
  }

  await mongoose.connect(config.MONGO_URI);
  console.log("✅  Connected to MongoDB\n");

  // ── 1. Hitung jumlah screen ────────────────────────────────────────────────
  const pendingAnalyzeQuery: Record<string, any> = {
    deletedAt: null,
    image: { $ne: null },
    $or: [
      { aiAnalysis: { $exists: false } },
      { aiAnalysis: null },
      { "aiAnalysis.generatedAt": { $exists: false } },
      { "aiAnalysis.generatedAt": null },
      { "aiAnalysis.generatedAt": "" },
    ],
  };
  const pendingOcrQuery: Record<string, any> = {
    deletedAt: null,
    image: { $ne: null },
    ocrText: { $in: [null, ""] },
  };

  const [totalScreens, pendingAnalyze, pendingOcr] = await Promise.all([
    Screen.countDocuments({ deletedAt: null }),
    Screen.countDocuments(pendingAnalyzeQuery),
    Screen.countDocuments(pendingOcrQuery),
  ]);

  console.log("┌─────────────────────────────────────────────┐");
  console.log("│              DATABASE SUMMARY               │");
  console.log("├─────────────────────────────────────────────┤");
  console.log(`│  Total screens            : ${String(formatNumber(totalScreens)).padStart(12)} │`);
  console.log(`│  Pending Analyze          : ${String(formatNumber(pendingAnalyze)).padStart(12)} │`);
  console.log(`│  Pending OCR              : ${String(formatNumber(pendingOcr)).padStart(12)} │`);
  console.log(`│  Sudah Analyze            : ${String(formatNumber(totalScreens - pendingAnalyze)).padStart(12)} │`);
  console.log(`│  Sudah OCR                : ${String(formatNumber(totalScreens - pendingOcr)).padStart(12)} │`);
  console.log("└─────────────────────────────────────────────┘\n");

  // ── 2. Ambil 1 sample screen yang punya image ──────────────────────────────
  const sampleScreen = await Screen.findOne({
    ...pendingAnalyzeQuery,
    image: { $ne: null },
  })
    .select("_id name description tags image app modul category")
    .lean();

  if (!sampleScreen) {
    console.error("❌  Tidak ada sample screen yang bisa dipakai. Keluar.");
    await mongoose.disconnect();
    process.exit(1);
  }

  const [apps, moduls, categories] = await Promise.all([
    App.find({}).select("_id name").lean(),
    Modul.find({}).select("_id name").lean(),
    ScreenCategory.find({}).select("_id name").lean(),
  ]);

  const appMap = new Map((apps as any[]).map((a) => [a._id.toString(), a.name as string]));
  const modulMap = new Map((moduls as any[]).map((m) => [m._id.toString(), m.name as string]));
  const categoryMap = new Map((categories as any[]).map((c) => [c._id.toString(), c.name as string]));

  const appName = appMap.get((sampleScreen.app as any)?.toString() ?? "") ?? "";
  const modulName = modulMap.get((sampleScreen.modul as any)?.toString() ?? "") ?? "";
  const categoryName = categoryMap.get((sampleScreen.category as any)?.toString() ?? "") ?? "";

  const imageData = loadImageAsBase64(sampleScreen.image as string);
  if (!imageData) {
    console.error(`❌  Image tidak ditemukan: ${sampleScreen.image}. Keluar.`);
    await mongoose.disconnect();
    process.exit(1);
  }

  console.log(`📸  Sample screen: "${sampleScreen.name || sampleScreen._id}" (app: ${appName || "-"})\n`);

  // ── 3. Init Gemini ─────────────────────────────────────────────────────────
  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: MODEL_NAME,
    generationConfig: {
      responseMimeType: "application/json",
      thinkingConfig: { thinkingBudget: 0 },
    },
  } as any);

  const imagePart = { inlineData: { mimeType: imageData.mimeType, data: imageData.base64 } };

  // ── 4. Call ANALYZE (1x) ───────────────────────────────────────────────────
  console.log("⏳  Menjalankan sample ANALYZE call...");
  const analyzePrompt = buildAnalyzePrompt(sampleScreen, appName, modulName, categoryName);
  const analyzeResult = await model.generateContent([imagePart, analyzePrompt]);
  const analyzeUsage = analyzeResult.response.usageMetadata as any;

  const analyzeInput = analyzeUsage?.promptTokenCount ?? 0;
  const analyzeOutput = analyzeUsage?.candidatesTokenCount ?? 0;
  const analyzeTotal = analyzeInput + analyzeOutput;
  const analyzeCost = calcCost(analyzeInput, analyzeOutput);

  console.log(`✅  Analyze done — input: ${formatNumber(analyzeInput)} tokens | output: ${formatNumber(analyzeOutput)} tokens\n`);

  // ── 5. Call OCR (1x) ───────────────────────────────────────────────────────
  console.log("⏳  Menjalankan sample OCR call...");
  const ocrResult = await model.generateContent([imagePart, OCR_PROMPT]);
  const ocrUsage = ocrResult.response.usageMetadata as any;

  const ocrInput = ocrUsage?.promptTokenCount ?? 0;
  const ocrOutput = ocrUsage?.candidatesTokenCount ?? 0;
  const ocrTotal = ocrInput + ocrOutput;
  const ocrCost = calcCost(ocrInput, ocrOutput);

  console.log(`✅  OCR done — input: ${formatNumber(ocrInput)} tokens | output: ${formatNumber(ocrOutput)} tokens\n`);

  // ── 6. Hitung estimasi biaya total ─────────────────────────────────────────
  const totalAnalyzeCost = calcCost(analyzeInput * pendingAnalyze, analyzeOutput * pendingAnalyze);
  const totalOcrCost = calcCost(ocrInput * pendingOcr, ocrOutput * pendingOcr);
  const grandTotal = totalAnalyzeCost.totalCost + totalOcrCost.totalCost;

  // IDR conversion (approx)
  const usdToIdr = 18000;
  const grandTotalIdr = grandTotal * usdToIdr;

  // ── 7. Print laporan lengkap ───────────────────────────────────────────────
  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("                   TOKEN USAGE — SAMPLE (1 SCREEN)            ");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log(`  Model        : ${MODEL_NAME}`);
  console.log(`  Harga Input  : ${usd(PRICE_INPUT_PER_M)} / 1M tokens`);
  console.log(`  Harga Output : ${usd(PRICE_OUTPUT_PER_M)} / 1M tokens`);
  console.log("");
  console.log("  ┌─────────────────┬────────────┬────────────┬────────────┐");
  console.log("  │  Script         │ Input tok  │ Output tok │ Cost/screen│");
  console.log("  ├─────────────────┼────────────┼────────────┼────────────┤");
  console.log(`  │  Analyze        │ ${String(formatNumber(analyzeInput)).padStart(10)} │ ${String(formatNumber(analyzeOutput)).padStart(10)} │ ${usd(analyzeCost.totalCost).padStart(10)} │`);
  console.log(`  │  OCR            │ ${String(formatNumber(ocrInput)).padStart(10)} │ ${String(formatNumber(ocrOutput)).padStart(10)} │ ${usd(ocrCost.totalCost).padStart(10)} │`);
  console.log(`  │  GABUNGAN       │ ${String(formatNumber(analyzeInput + ocrInput)).padStart(10)} │ ${String(formatNumber(analyzeOutput + ocrOutput)).padStart(10)} │ ${usd(analyzeCost.totalCost + ocrCost.totalCost).padStart(10)} │`);
  console.log("  └─────────────────┴────────────┴────────────┴────────────┘");

  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("                   ESTIMASI BIAYA TOTAL                       ");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("");
  console.log("  ── ANALYZE ────────────────────────────────────────────────");
  console.log(`     Pending screens      : ${formatNumber(pendingAnalyze)}`);
  console.log(`     Total input tokens   : ${formatNumber(analyzeInput * pendingAnalyze)}`);
  console.log(`     Total output tokens  : ${formatNumber(analyzeOutput * pendingAnalyze)}`);
  console.log(`     Biaya input          : ${usd(totalAnalyzeCost.inputCost)}`);
  console.log(`     Biaya output         : ${usd(totalAnalyzeCost.outputCost)}`);
  console.log(`     ✦ TOTAL Analyze      : ${usd(totalAnalyzeCost.totalCost)}`);
  console.log("");
  console.log("  ── OCR ─────────────────────────────────────────────────────");
  console.log(`     Pending screens      : ${formatNumber(pendingOcr)}`);
  console.log(`     Total input tokens   : ${formatNumber(ocrInput * pendingOcr)}`);
  console.log(`     Total output tokens  : ${formatNumber(ocrOutput * pendingOcr)}`);
  console.log(`     Biaya input          : ${usd(totalOcrCost.inputCost)}`);
  console.log(`     Biaya output         : ${usd(totalOcrCost.outputCost)}`);
  console.log(`     ✦ TOTAL OCR          : ${usd(totalOcrCost.totalCost)}`);
  console.log("");
  console.log("  ┌───────────────────────────────────────────────────────────┐");
  console.log(`  │  ✦✦ GRAND TOTAL (Analyze + OCR)  : ${usd(grandTotal).padStart(10)}              │`);
  console.log(`  │     (~Rp ${Math.round(grandTotalIdr).toLocaleString("id-ID")} dengan kurs Rp${usdToIdr.toLocaleString()}/USD)    │`);
  console.log("  └───────────────────────────────────────────────────────────┘");

  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("                   CATATAN PENTING                            ");
  console.log("═══════════════════════════════════════════════════════════════");
  console.log(`  • Estimasi berdasarkan 1 sample screen: "${sampleScreen.name || sampleScreen._id}"`);
  console.log("  • Token gambar (image) sudah termasuk di dalam input tokens");
  console.log("  • Screen berbeda bisa punya prompt text sedikit berbeda (nama,");
  console.log("    deskripsi, tags) → variasi ±5-10% dari estimasi ini.");
  console.log("  • ⚠️  Cek harga terbaru model di: https://ai.google.dev/gemini-api/docs/pricing");
  console.log("  • Gemini Flash Lite punya FREE tier: 1.500 req/hari, 1M token/menit.");
  console.log("    Jika pakai free tier, biaya bisa $0 tapi butuh lebih banyak hari.");
  console.log(`  • Kurs USD→IDR pakai asumsi Rp${usdToIdr.toLocaleString()} (sesuaikan sendiri).`);
  console.log("═══════════════════════════════════════════════════════════════\n");

  await mongoose.disconnect();
  process.exit(0);
}

run().catch((err) => {
  console.error("[Estimator] Fatal error:", err);
  process.exit(1);
});
