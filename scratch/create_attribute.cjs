const fs = require('fs');
const path = require('path');

// 1. Parse .env file
const envPath = path.join(__dirname, '..', '.env');
if (!fs.existsSync(envPath)) {
  console.error('Error: .env file not found at', envPath);
  process.exit(1);
}

const envContent = fs.readFileSync(envPath, 'utf8');
const env = {};
envContent.split('\n').forEach(line => {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) return;
  const parts = trimmed.split('=');
  const key = parts[0].trim();
  let val = parts.slice(1).join('=').trim();
  if (val.startsWith('"') && val.endsWith('"')) {
    val = val.substring(1, val.length - 1);
  }
  env[key] = val;
});

const endpoint = env.VITE_APPWRITE_ENDPOINT || 'https://sfo.cloud.appwrite.io/v1';
const projectId = env.VITE_APPWRITE_PROJECT_ID;
const databaseId = env.VITE_APPWRITE_DATABASE_ID || 'nakli_bkp_db';
const collectionId = env.VITE_APPWRITE_COLLECTION_OTA_RELEASES || 'ota_releases';
const apiKey = env.APPWRITE_API_KEY;

if (!projectId || !apiKey) {
  console.error('Error: VITE_APPWRITE_PROJECT_ID or APPWRITE_API_KEY missing in .env');
  process.exit(1);
}

console.log('Appwrite Configuration Loaded:');
console.log('- Endpoint:', endpoint);
console.log('- Project ID:', projectId);
console.log('- Database ID:', databaseId);
console.log('- Collection ID:', collectionId);

// 2. Make request to Appwrite REST API to create boolean attribute
const url = `${endpoint}/databases/${databaseId}/collections/${collectionId}/attributes/boolean`;
const body = JSON.stringify({
  key: 'alertUser',
  required: false,
  default: true
});

async function run() {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Appwrite-Project': projectId,
        'X-Appwrite-Key': apiKey
      },
      body: body
    });

    const data = await res.json();
    if (res.ok) {
      console.log('Success: Attribute "alertUser" created successfully!');
      console.log(data);
    } else {
      console.error('Failed to create attribute:', data.message || data);
      if (data.message?.includes('already exists')) {
        console.log('Note: The attribute "alertUser" already exists. You are good to go!');
      }
    }
  } catch (err) {
    console.error('Network or fetch error:', err);
  }
}

run();
