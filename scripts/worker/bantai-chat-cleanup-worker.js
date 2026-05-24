export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(cleanupAll(env));
  },
  async fetch(request, env) {
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: corsHeaders
      });
    }

    try {
      await cleanupAll(env);
      return new Response("Chat history and typing status cleaned up successfully!", {
        status: 200,
        headers: corsHeaders
      });
    } catch (err) {
      return new Response(`Error: ${err.message}`, {
        status: 500,
        headers: corsHeaders
      });
    }
  }
};

async function cleanupChatHistory(env) {
  const dbId = env.APPWRITE_DATABASE_ID || env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
  const chatColl = "chatroom_messages";

  const projectId = env.APPWRITE_PROJECT_ID || env.VITE_APPWRITE_PROJECT_ID;
  const apiKey = env.APPWRITE_API_KEY;
  const endpoint = env.APPWRITE_ENDPOINT || env.VITE_APPWRITE_ENDPOINT || "https://cloud.appwrite.io/v1";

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
      // A. Delete associated seen records
      try {
        const seenUrl = `${endpoint}/databases/${dbId}/collections/chatroom_seen/documents?queries[]=equal("message_id", "${docId}")&limit=100`;
        const seenRes = await fetch(seenUrl, {
          headers: {
            "X-Appwrite-Project": projectId,
            "X-Appwrite-Key": apiKey
          }
        });
        if (seenRes.ok) {
          const seenData = await seenRes.json();
          for (const sDoc of (seenData.documents || [])) {
            await fetch(`${endpoint}/databases/${dbId}/collections/chatroom_seen/documents/${sDoc.$id}`, {
              method: "DELETE",
              headers: {
                "X-Appwrite-Project": projectId,
                "X-Appwrite-Key": apiKey
              }
            });
          }
        }
      } catch (err) {
        console.error(`Failed to delete seen records for message ${docId}:`, err);
      }

      // B. Delete associated reactions
      try {
        const reactUrl = `${endpoint}/databases/${dbId}/collections/chatroom_reactions/documents?queries[]=equal("message_id", "${docId}")&limit=100`;
        const reactRes = await fetch(reactUrl, {
          headers: {
            "X-Appwrite-Project": projectId,
            "X-Appwrite-Key": apiKey
          }
        });
        if (reactRes.ok) {
          const reactData = await reactRes.json();
          for (const rDoc of (reactData.documents || [])) {
            await fetch(`${endpoint}/databases/${dbId}/collections/chatroom_reactions/documents/${rDoc.$id}`, {
              method: "DELETE",
              headers: {
                "X-Appwrite-Project": projectId,
                "X-Appwrite-Key": apiKey
              }
            });
          }
        }
      } catch (err) {
        console.error(`Failed to delete reaction records for message ${docId}:`, err);
      }

      // C. Delete the message itself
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

async function cleanupAll(env) {
  // Run both cleanups in parallel to keep things efficient and safe
  await Promise.allSettled([
    cleanupChatHistory(env),
    cleanupTypingStatus(env)
  ]);
}

async function cleanupTypingStatus(env) {
  const dbId = env.APPWRITE_DATABASE_ID || env.VITE_APPWRITE_DATABASE_ID || "nakli_bkp_db";
  const typingColl = "chatroom_typing";

  const projectId = env.APPWRITE_PROJECT_ID || env.VITE_APPWRITE_PROJECT_ID;
  const apiKey = env.APPWRITE_API_KEY;
  const endpoint = env.APPWRITE_ENDPOINT || env.VITE_APPWRITE_ENDPOINT || "https://cloud.appwrite.io/v1";

  if (!projectId || !apiKey) {
    console.error("Missing project credentials in Worker Environment.");
    return;
  }

  try {
    // Fetch all typing documents
    const listUrl = `${endpoint}/databases/${dbId}/collections/${typingColl}/documents?limit=100`;
    const res = await fetch(listUrl, {
      headers: {
        "X-Appwrite-Project": projectId,
        "X-Appwrite-Key": apiKey
      }
    });

    if (!res.ok) {
      console.error(`Failed to list typing statuses: ${res.statusText}`);
      return;
    }

    const data = await res.json();
    const docs = data.documents || [];

    const cutoff = Date.now() - 30000; // 30 seconds ago
    const toDelete = docs.filter(doc => {
      if (!doc.updated_at) return true; // delete malformed typing docs
      const updatedAt = new Date(doc.updated_at).getTime();
      return updatedAt < cutoff;
    });

    for (const doc of toDelete) {
      const deleteUrl = `${endpoint}/databases/${dbId}/collections/${typingColl}/documents/${doc.$id}`;
      const delRes = await fetch(deleteUrl, {
        method: "DELETE",
        headers: {
          "X-Appwrite-Project": projectId,
          "X-Appwrite-Key": apiKey
        }
      });
      if (delRes.ok) {
        console.log(`Deleted stale typing document: ${doc.$id}`);
      } else {
        console.error(`Failed to delete stale typing document ${doc.$id}: ${delRes.statusText}`);
      }
    }
  } catch (err) {
    console.error("Error during typing status cleanup:", err);
  }
}
