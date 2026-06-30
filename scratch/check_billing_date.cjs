const { Client, Databases, Query } = require('node-appwrite');

const client = new Client()
    .setEndpoint('https://sfo.cloud.appwrite.io/v1')
    .setProject('6a0d8efd00094beac929')
    .setKey('standard_61789d8f1dc25dadf414cae2cd959ff04fb8a445b0d0c46e915d897df730fe7b2d411adc9e0582f1911cd6cdfa7923769620dc2e1e527dc59686dc5706d0fca96783fab17752f384eeb47afc47dfa1bba6c1bcd4bab62d31c378686f945b101e006991b63beb9628c485deb930e758a6ede1ff2c45bf923a68d9600669ed99d9');

const databases = new Databases(client);

async function run() {
    try {
        console.log("Querying database...");
        // Let's try listing documents from chatroom_reactions
        const res = await databases.listDocuments('nakli_bkp_db', 'chatroom_reactions', [
            Query.orderAsc('$createdAt'),
            Query.limit(5)
        ]);
        console.log("Success! Oldest reactions:");
        for (const doc of res.documents) {
            console.log(`ID: ${doc.$id}, Emoji: ${doc.emoji}, CreatedAt: ${doc.$createdAt}, reacted_at: ${doc.reacted_at}`);
        }
    } catch (err) {
        console.error("Error querying database:", err.message, err.code);
    }
}

run();
