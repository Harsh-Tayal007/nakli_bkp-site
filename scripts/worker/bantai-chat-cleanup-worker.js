export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(cleanupChatHistory(env));
  },
  async fetch(request, env) {
    await cleanupChatHistory(env);
    return new Response("Chat history cleaned up successfully!", { status: 200 });
  }
};

async function cleanupChatHistory(env) {
  const dbId = env.APPWRITE_DATABASE_ID || "nakli_bkp_db";
  const chatColl = "chatroom_messages";
  
  const projectId = env.APPWRITE_PROJECT_ID;
  const apiKey = env.APPWRITE_API_KEY;
  const endpoint = env.APPWRITE_ENDPOINT || "https://cloud.appwrite.io/v1";
  
  if (!projectId || !apiKey) {
    console.error("Missing project credentials in Worker Environment.");
    return;
  }
  
  try {
    // 1. Fetch latest documents
    const listUrl = `${endpoint}/databases/${dbId}/collections/${chatColl}/documents?limit=200`;
    const res = await fetch(listUrl, {
      headers: {
        "X-Appwrite-Project": projectId,
        "X-Appwrite-Key": apiKey
      }
    });
    
    if (!res.ok) {
      throw new Error(`Failed to list messages: ${res.statusText}`);
    }
    
    const data = await res.json();
    const docs = data.documents || [];
    
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    
    const toDelete = [];
    
    // Deletion Criteria:
    // A. Documents older than 7 days
    docs.forEach((doc) => {
      const docDate = new Date(doc.created_at || doc.$createdAt);
      if (docDate < sevenDaysAgo) {
        toDelete.push(doc.$id);
      }
    });
    
    // B. Keep only the last 150 messages
    const activeDocs = docs.filter(d => !toDelete.includes(d.$id));
    if (activeDocs.length > 150) {
      // Sort active docs oldest first
      activeDocs.sort((a, b) => new Date(a.created_at || a.$createdAt) - new Date(b.created_at || b.$createdAt));
      const excess = activeDocs.length - 150;
      for (let i = 0; i < excess; i++) {
        toDelete.push(activeDocs[i].$id);
      }
    }
    
    // 2. Execute deletion requests sequentially
    for (const docId of toDelete) {
      const deleteUrl = `${endpoint}/databases/${dbId}/collections/${chatColl}/documents/${docId}`;
      const delRes = await fetch(deleteUrl, {
        method: "DELETE",
        headers: {
          "X-Appwrite-Project": projectId,
          "X-Appwrite-Key": apiKey
        }
      });
      if (delRes.ok) {
        console.log(`Deleted chat message document: ${docId}`);
      } else {
        console.error(`Failed to delete chat message document ${docId}: ${delRes.statusText}`);
      }
    }
  } catch (err) {
    console.error("Error during chatroom cleanup execution:", err);
  }
}
