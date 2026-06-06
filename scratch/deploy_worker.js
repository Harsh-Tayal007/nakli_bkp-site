import { execSync } from "child_process";
import path from "path";

const workerDir = path.join(process.cwd(), "workers", "unizuya-push");

console.log("=== Cloudflare Worker Deployment Started ===");
try {
  console.log("Running npm install in worker directory...");
  execSync("npm install", { cwd: workerDir, stdio: "inherit" });
  
  console.log("Deploying worker via wrangler...");
  execSync("npx wrangler deploy", { cwd: workerDir, stdio: "inherit" });
  console.log("=== Cloudflare Worker Deployed Successfully ===");
} catch (err) {
  console.error("Worker deployment failed:", err.message);
  process.exit(1);
}
