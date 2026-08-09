/**
 * Enrich App Countries via DeepSeek AI
 *
 * Kirim data setiap app ke DeepSeek, AI menentukan negara asal/target app tersebut.
 * Hasil disimpan ke file JSON tanpa update database.
 *
 * Cara jalankan:
 *   DEEPSEEK_API_KEY=sk-xxx npx ts-node src/scripts/enrichAppCountries.ts
 *
 * Optional env vars:
 *   BATCH_SIZE=5          (default: 5 app per batch)
 *   BATCH_DELAY_MS=1500   (default: 1500ms delay antar batch)
 *   DRY_RUN=true          (skip panggilan AI, pakai dummy data untuk test alur)
 */

import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import OpenAI from "openai";
import config from "../config";
import App from "../models/app";
import "../models/category"; // register Category schema untuk populate

const BATCH_SIZE = parseInt(process.env.BATCH_SIZE ?? "5", 10);
const BATCH_DELAY_MS = parseInt(process.env.BATCH_DELAY_MS ?? "1500", 10);
const DRY_RUN = process.env.DRY_RUN === "true";

// Semua nama negara valid — harus persis sama dengan field `name` di WebApp/src/utils/country.ts
const VALID_COUNTRY_NAMES: string[] = [
  "Multi Country",
  "Afghanistan", "Åland Islands", "Albania", "Algeria", "American Samoa",
  "Andorra", "Angola", "Anguilla", "Antarctica", "Antigua and Barbuda",
  "Argentina", "Armenia", "Aruba", "Australia", "Austria", "Azerbaijan",
  "Bahamas", "Bahrain", "Bangladesh", "Barbados", "Belarus", "Belgium",
  "Belize", "Benin", "Bermuda", "Bhutan",
  "Bolivia, Plurinational State of bolivia",
  "Bosnia and Herzegovina", "Botswana", "Bouvet Island", "Brazil",
  "British Indian Ocean Territory", "Brunei Darussalam", "Bulgaria",
  "Burkina Faso", "Burundi", "Cambodia", "Cameroon", "Canada", "Cape Verde",
  "Cayman Islands", "Central African Republic", "Chad", "Chile", "China",
  "Christmas Island", "Cocos (Keeling) Islands", "Colombia", "Comoros",
  "Congo", "Congo, The Democratic Republic of the Congo", "Cook Islands",
  "Costa Rica", "Cote d'Ivoire", "Croatia", "Cuba", "Cyprus",
  "Czech Republic", "Denmark", "Djibouti", "Dominica", "Dominican Republic",
  "Ecuador", "Egypt", "El Salvador", "Equatorial Guinea", "Eritrea",
  "Estonia", "Ethiopia", "Falkland Islands (Malvinas)", "Faroe Islands",
  "Fiji", "Finland", "France", "French Guiana", "French Polynesia",
  "French Southern Territories", "Gabon", "Gambia", "Georgia", "Germany",
  "Ghana", "Gibraltar", "Greece", "Greenland", "Grenada", "Guadeloupe",
  "Guam", "Guatemala", "Guernsey", "Guinea", "Guinea-Bissau", "Guyana",
  "Haiti", "Heard Island and Mcdonald Islands",
  "Holy See (Vatican City State)", "Honduras", "Hong Kong", "Hungary",
  "Iceland", "India", "Indonesia", "Iran, Islamic Republic of Persian Gulf",
  "Iraq", "Ireland", "Isle of Man", "Israel", "Italy", "Jamaica", "Japan",
  "Jersey", "Jordan", "Kazakhstan", "Kenya", "Kiribati",
  "Korea, Democratic People's Republic of Korea",
  "Korea, Republic of South Korea", "Kosovo", "Kuwait", "Kyrgyzstan",
  "Laos", "Latvia", "Lebanon", "Lesotho", "Liberia",
  "Libyan Arab Jamahiriya", "Liechtenstein", "Lithuania", "Luxembourg",
  "Macao", "Macedonia", "Madagascar", "Malawi", "Malaysia", "Maldives",
  "Mali", "Malta", "Marshall Islands", "Martinique", "Mauritania",
  "Mauritius", "Mayotte", "Mexico",
  "Micronesia, Federated States of Micronesia", "Moldova", "Monaco",
  "Mongolia", "Montenegro", "Montserrat", "Morocco", "Mozambique",
  "Myanmar", "Namibia", "Nauru", "Nepal", "Netherlands",
  "Netherlands Antilles", "New Caledonia", "New Zealand", "Nicaragua",
  "Niger", "Nigeria", "Niue", "Norfolk Island",
  "Northern Mariana Islands", "Norway", "Oman", "Pakistan", "Palau",
  "Palestinian Territory, Occupied", "Panama", "Papua New Guinea",
  "Paraguay", "Peru", "Philippines", "Pitcairn", "Poland", "Portugal",
  "Puerto Rico", "Qatar", "Romania", "Russia", "Rwanda", "Reunion",
  "Saint Barthelemy",
  "Saint Helena, Ascension and Tristan Da Cunha",
  "Saint Kitts and Nevis", "Saint Lucia", "Saint Martin",
  "Saint Pierre and Miquelon",
  "Saint Vincent and the Grenadines", "Samoa", "San Marino",
  "Sao Tome and Principe", "Saudi Arabia", "Senegal", "Serbia",
  "Seychelles", "Sierra Leone", "Singapore", "Slovakia", "Slovenia",
  "Solomon Islands", "Somalia", "South Africa", "South Sudan",
  "South Georgia and the South Sandwich Islands", "Spain", "Sri Lanka",
  "Sudan", "Suriname", "Svalbard and Jan Mayen", "Eswatini", "Sweden",
  "Switzerland", "Syrian Arab Republic", "Taiwan", "Tajikistan",
  "Tanzania, United Republic of Tanzania", "Thailand", "Timor-Leste",
  "Togo", "Tokelau", "Tonga", "Trinidad and Tobago", "Tunisia", "Turkey",
  "Turkmenistan", "Turks and Caicos Islands", "Tuvalu", "Uganda",
  "Ukraine", "United Arab Emirates", "United Kingdom", "United States",
  "Uruguay", "Uzbekistan", "Vanuatu",
  "Venezuela, Bolivarian Republic of Venezuela", "Vietnam",
  "Virgin Islands, British", "Virgin Islands, U.S.", "Wallis and Futuna",
  "Yemen", "Zambia", "Zimbabwe",
];

const VALID_SET = new Set(VALID_COUNTRY_NAMES);

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function buildPrompt(app: { name: string; company: string; description: string; platform: string; category: string }): string {
  return `You are a mobile app market analyst.

Given the following app information, determine which countries this app primarily targets or originates from.

App Name: ${app.name}
Company: ${app.company || "Unknown"}
Category: ${app.category || "Unknown"}
Platform: ${app.platform}
Description: ${app.description || "No description available"}

Rules:
- If the app is available/targeted globally (e.g. Instagram, Spotify, WhatsApp), return ["Multi Country"]
- Otherwise, return only the specific countries this app primarily targets or is from
- You MUST only use country names from the following exact list (copy the name exactly as written):
${VALID_COUNTRY_NAMES.join(", ")}

Return ONLY valid JSON in this exact format, no explanation:
{
  "countries": ["Country Name 1", "Country Name 2"]
}`;
}

async function callDeepSeek(client: OpenAI, prompt: string): Promise<string[]> {
  const response = await client.chat.completions.create({
    model: "deepseek-chat",
    messages: [{ role: "user", content: prompt }],
    temperature: 0,
    response_format: { type: "json_object" },
  });

  const content = response.choices[0]?.message?.content ?? "{}";
  const parsed = JSON.parse(content);
  const countries: string[] = Array.isArray(parsed.countries) ? parsed.countries : [];

  // Filter hanya yang ada di valid list
  return countries.filter((c) => VALID_SET.has(c));
}

async function run() {
  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey && !DRY_RUN) {
    console.error("[Error] DEEPSEEK_API_KEY tidak ditemukan. Set env var atau gunakan DRY_RUN=true");
    process.exit(1);
  }

  const client = DRY_RUN
    ? null
    : new OpenAI({ apiKey, baseURL: "https://api.deepseek.com" });

  await mongoose.connect(config.MONGO_URI);
  console.log("[DB] Connected to MongoDB");

  const apps = await App.find({ deletedAt: { $eq: null } })
    .select("_id name company description platform category")
    .populate("category", "name")
    .lean();

  console.log(`[Info] Total app: ${apps.length}`);
  if (DRY_RUN) console.log("[Info] DRY_RUN aktif — tidak memanggil AI");

  const results: { _id: string; app_name: string; countries: string[] }[] = [];
  let processed = 0;
  let failed = 0;

  for (let i = 0; i < apps.length; i += BATCH_SIZE) {
    const batch = apps.slice(i, i + BATCH_SIZE);

    await Promise.all(
      batch.map(async (app) => {
        const appData = {
          name: app.name,
          company: app.company ?? "",
          description: app.description ?? "",
          platform: app.platform,
          category: (app.category as any)?.name ?? "",
        };

        try {
          let countries: string[];

          if (DRY_RUN) {
            countries = ["United States"]; // dummy
          } else {
            const prompt = buildPrompt(appData);
            countries = await callDeepSeek(client!, prompt);
          }

          results.push({
            _id: app._id.toString(),
            app_name: app.name,
            countries,
          });

          processed++;
          console.log(`[${processed}/${apps.length}] ${app.name} → ${countries.join(", ") || "(kosong)"}`);
        } catch (err: any) {
          failed++;
          console.error(`[Error] ${app.name}: ${err?.message}`);
          results.push({ _id: app._id.toString(), app_name: app.name, countries: [] });
        }
      })
    );

    if (i + BATCH_SIZE < apps.length) {
      await sleep(BATCH_DELAY_MS);
    }
  }

  // Tulis ke file JSON
  const outputDir = path.join(__dirname, "output");
  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

  const date = new Date().toISOString().slice(0, 10);
  const outputPath = path.join(outputDir, `enrichCountries-${date}.json`);
  fs.writeFileSync(outputPath, JSON.stringify(results, null, 2), "utf-8");

  console.log(`\n[Done] Berhasil: ${processed - failed} | Gagal: ${failed}`);
  console.log(`[Output] ${outputPath}`);

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error("[Fatal]", err);
  process.exit(1);
});
