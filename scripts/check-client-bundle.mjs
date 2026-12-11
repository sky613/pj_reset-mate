import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = ".next/static";
const privateNames = [
  "SUPABASE_SERVICE_ROLE_KEY", "OPENAI_API_KEY", "TEXT_ENCRYPTION_KEY",
  "TEXT_ENCRYPTION_PREVIOUS_KEYS", "UPSTASH_REDIS_REST_TOKEN", "PORTONE_API_SECRET",
];

for (const file of [".env.production.local", ".env.local", ".env.production", ".env"]) {
  if (existsSync(file)) process.loadEnvFile(file);
}

if (!existsSync(root)) throw new Error("Build the app before checking the client bundle.");

const secrets = privateNames.flatMap((name) => {
  const value = process.env[name];
  return value && value.length >= 16 ? [value] : [];
});
const markers = [...privateNames, ...secrets];
const chunks = readdirSync(root, { recursive: true }).filter((file) => /\.(?:js|map)$/.test(file));
if (chunks.length === 0) throw new Error("No client chunks were found.");

let matches = 0;
for (const file of chunks) {
  const content = readFileSync(join(root, file), "utf8");
  if (markers.some((marker) => content.includes(marker))) matches++;
}
if (matches) {
  console.error(`Found private environment references in ${matches} client chunks.`);
  process.exitCode = 1;
} else {
  console.log(`Checked ${chunks.length} client chunks. No private environment references found.`);
}
