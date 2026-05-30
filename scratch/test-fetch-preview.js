const fileId = "6a1a9e0300227160a673";
const bucketId = "hailbantai_assets";
const projectId = "6a0d8efd00094beac929";
const endpoint = "https://sfo.cloud.appwrite.io/v1";

const url = `${endpoint}/storage/buckets/${bucketId}/files/${fileId}/preview?width=420&quality=80&project=${projectId}`;

console.log("Fetching URL:", url);

fetch(url)
  .then(res => {
    console.log("Status:", res.status);
    console.log("Headers:");
    for (const [key, value] of res.headers.entries()) {
      console.log(`  ${key}: ${value}`);
    }
    return res.text();
  })
  .then(text => {
    if (text.length < 500) {
      console.log("Body:", text);
    } else {
      console.log("Body length:", text.length, "(too long to print, probably raw binary image data)");
    }
  })
  .catch(err => {
    console.error("Error:", err.message);
  });
