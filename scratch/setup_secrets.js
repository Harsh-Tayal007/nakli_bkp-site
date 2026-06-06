import { spawn } from "child_process";
import crypto from "crypto";
import fs from "fs";
import path from "path";

const workerDir = path.join(process.cwd(), "workers", "unizuya-push");
const envPath = path.join(process.cwd(), ".env");

async function setWranglerSecret(name, value) {
  return new Promise((resolve, reject) => {
    console.log(`Setting Cloudflare secret "${name}"...`);
    const child = spawn("npx", ["wrangler", "secret", "put", name], {
      cwd: workerDir,
      shell: true
    });

    child.stdin.write(value + "\n");
    child.stdin.end();

    let stdout = "";
    let stderr = "";
    child.stdout.on("data", data => stdout += data.toString());
    child.stderr.on("data", data => stderr += data.toString());

    child.on("close", code => {
      if (code === 0) {
        console.log(`Successfully set secret "${name}".`);
        resolve(stdout);
      } else {
        reject(new Error(`Wrangler failed to set secret "${name}" (exit code ${code}): ${stderr || stdout}`));
      }
    });
  });
}

function updateEnvPublicKey(publicKey) {
  console.log("Updating VITE_VAPID_PUBLIC_KEY in .env...");
  let envContent = "";
  if (fs.existsSync(envPath)) {
    envContent = fs.readFileSync(envPath, "utf-8");
  }

  const lines = envContent.split("\n");
  let found = false;
  const newLines = lines.map(line => {
    if (line.trim().startsWith("VITE_VAPID_PUBLIC_KEY=")) {
      found = true;
      return `VITE_VAPID_PUBLIC_KEY="${publicKey}"`;
    }
    return line;
  });

  if (!found) {
    newLines.push(`VITE_VAPID_PUBLIC_KEY="${publicKey}"`);
  }

  fs.writeFileSync(envPath, newLines.join("\n"), "utf-8");
  console.log("Updated .env file with public VAPID key.");
}

async function run() {
  console.log("=== VAPID Key Generation & Wrangler Secret Setup ===");

  // 1. Generate VAPID Keys using Node native crypto
  console.log("Generating fresh VAPID key pair (P-256) via native crypto...");
  const prime256v1 = crypto.generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  
  const pub = prime256v1.publicKey.export({ type: "spki", format: "der" });
  const priv = prime256v1.privateKey.export({ type: "pkcs8", format: "der" });

  const publicKey = pub.subarray(26).toString("base64url");
  const privateKey = priv.subarray(36, 36 + 32).toString("base64url");

  console.log(`Generated Public Key: ${publicKey}`);

  // 2. Set wrangler secrets
  try {
    await setWranglerSecret("VAPID_PUBLIC_KEY", publicKey);
    await setWranglerSecret("VAPID_PRIVATE_KEY", privateKey);

    // 3. Update VITE_VAPID_PUBLIC_KEY in .env
    updateEnvPublicKey(publicKey);

    // Check if user provided FCM file path as command line argument
    const args = process.argv.slice(2);
    const fcmPathIdx = args.indexOf("--fcm");
    if (fcmPathIdx !== -1 && args[fcmPathIdx + 1]) {
      const fcmFilePath = args[fcmPathIdx + 1];
      if (fs.existsSync(fcmFilePath)) {
        console.log(`Reading FCM Service Account from "${fcmFilePath}"...`);
        const fcmContent = fs.readFileSync(fcmFilePath, "utf-8");
        // Verify it is valid JSON
        JSON.parse(fcmContent);
        await setWranglerSecret("FCM_SERVICE_ACCOUNT_JSON", fcmContent);
        console.log("FCM Service Account secret successfully set on Cloudflare.");
      } else {
        console.error(`Error: File not found at "${fcmFilePath}"`);
      }
    } else {
      console.log("\nNote: Firebase FCM credentials (FCM_SERVICE_ACCOUNT_JSON) were not provided.");
      console.log("To add your FCM key automatically, run:");
      console.log("  node scratch/setup_secrets.js --fcm <path_to_firebase_service_account_json>");
    }

    console.log("\n=== Secrets Configured Successfully ===");
  } catch (err) {
    console.error("\nSetup failed:", err.message);
    process.exit(1);
  }
}

run().catch(console.error);
