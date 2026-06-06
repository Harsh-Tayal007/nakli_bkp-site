import crypto from "crypto";
const prime256v1 = crypto.generateKeyPairSync("ec", { namedCurve: "prime256v1" });
const pub = prime256v1.publicKey.export({ type: "spki", format: "der" });
const priv = prime256v1.privateKey.export({ type: "pkcs8", format: "der" });

console.log("pub length:", pub.length);
console.log("priv length:", priv.length);
console.log("raw pub length:", pub.subarray(26).length);
// Find the EC private key inside PKCS8 DER
// The private key bytes in PKCS8 DER are wrapped inside an Octet String. We can find it by searching for the 32-byte sequence.
// For P-256, the private key is exactly 32 bytes.
console.log("raw priv length (offset 36):", priv.subarray(36, 36 + 32).length);
console.log("raw pub base64url:", pub.subarray(26).toString("base64url"));
console.log("raw priv base64url:", priv.subarray(36, 36 + 32).toString("base64url"));
