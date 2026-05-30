import { Client, Storage } from "appwrite";

const client = new Client();
client
  .setEndpoint("https://sfo.cloud.appwrite.io/v1")
  .setProject("6a0d8efd00094beac929");

const storage = new Storage(client);

try {
  const urlObj = storage.getFilePreview(
    "hailbantai_assets",
    "some-file-id",
    420,
    undefined,
    undefined,
    80
  );
  console.log("Generated URL:", urlObj ? urlObj.toString() : "null");
} catch (e) {
  console.error("Error generating URL:", e.message);
}
