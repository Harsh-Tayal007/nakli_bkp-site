async function run() {
    try {
        console.log("Querying database using native fetch...");
        
        const databaseId = 'nakli_bkp_db';
        const collectionId = 'chatroom_reactions';
        const projectId = '6a0d8efd00094beac929';
        const apiKey = 'standard_61789d8f1dc25dadf414cae2cd959ff04fb8a445b0d0c46e915d897df730fe7b2d411adc9e0582f1911cd6cdfa7923769620dc2e1e527dc59686dc5706d0fca96783fab17752f384eeb47afc47dfa1bba6c1bcd4bab62d31c378686f945b101e006991b63beb9628c485deb930e758a6ede1ff2c45bf923a68d9600669ed99d9';
        
        const url = new URL(`https://sfo.cloud.appwrite.io/v1/databases/${databaseId}/collections/${collectionId}/documents`);
        url.searchParams.append('queries[]', 'orderAsc("$createdAt")');
        url.searchParams.append('queries[]', 'limit(5)');
        
        const response = await fetch(url.toString(), {
            method: 'GET',
            headers: {
                'X-Appwrite-Project': projectId,
                'X-Appwrite-Key': apiKey,
                'Content-Type': 'application/json'
            }
        });
        
        if (!response.ok) {
            const errText = await response.text();
            console.error(`HTTP error! Status: ${response.status}. Body:`, errText);
            return;
        }
        
        const data = await response.json();
        console.log("Success! Oldest reactions:");
        for (const doc of data.documents) {
            console.log(`ID: ${doc.$id}, Emoji: ${doc.emoji}, CreatedAt: ${doc.$createdAt}, reacted_at: ${doc.reacted_at}`);
        }
    } catch (err) {
        console.error("Error querying database:", err);
    }
}

run();
