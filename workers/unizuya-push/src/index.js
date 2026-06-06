import webpush from "web-push";

export default {
  async fetch(request, env, ctx) {
    // Enable CORS
    const urlObj = new URL(request.url);
    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization"
        }
      });
    }

    try {
      if (urlObj.pathname === "/health") {
        return new Response(JSON.stringify({ status: "ok" }), {
          status: 200,
          headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" }
        });
      }

      if (urlObj.pathname === "/send" && request.method === "POST") {
        return await handleSend(request, env);
      }

      if (urlObj.pathname === "/broadcast" && request.method === "POST") {
        return await handleBroadcast(request, env);
      }

      return new Response(JSON.stringify({ error: "Not Found", path: urlObj.pathname }), {
        status: 404,
        headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" }
      });
    } catch (err) {
      console.error("Worker Global Error:", err.stack || err.message);
      return new Response(JSON.stringify({ error: err.message }), {
        status: 500,
        headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" }
      });
    }
  }
};

/**
 * Handle a single push notification request
 */
async function handleSend(request, env) {
  const { subscription, title, body, url, tag, type, notificationId } = await request.json();
  if (!subscription) {
    return new Response(JSON.stringify({ error: "Missing subscription object" }), {
      status: 400,
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" }
    });
  }

  if (subscription.type === "web" && subscription.sub) {
    try {
      const res = await webpush.sendNotification(
        subscription.sub,
        JSON.stringify({ title, body, url, tag: tag || notificationId, type: type || "system", notificationId }),
        {
          vapidDetails: {
            subject: "mailto:harshtayal710@gmail.com",
            publicKey: env.VAPID_PUBLIC_KEY,
            privateKey: env.VAPID_PRIVATE_KEY
          }
        }
      );
      return new Response(JSON.stringify({ success: true, statusCode: res.statusCode }), {
        headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" }
      });
    } catch (err) {
      console.error("Web Push Send Error:", err.message);
      return new Response(JSON.stringify({ success: false, error: err.message }), {
        status: 500,
        headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" }
      });
    }
  } else if (subscription.type === "fcm" && subscription.token) {
    try {
      const serviceAccount = JSON.parse(env.FCM_SERVICE_ACCOUNT_JSON);
      const accessToken = await getFcmAccessToken(serviceAccount);
      const result = await sendFcmNotification(
        accessToken,
        serviceAccount.project_id,
        subscription.token,
        title,
        body,
        { url: url || "/dashboard", notificationId: notificationId || "" }
      );
      return new Response(JSON.stringify({ success: true, result }), {
        headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" }
      });
    } catch (err) {
      console.error("FCM Send Error:", err.message);
      return new Response(JSON.stringify({ success: false, error: err.message }), {
        status: 500,
        headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" }
      });
    }
  }

  return new Response(JSON.stringify({ error: "Unsupported subscription type" }), {
    status: 400,
    headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" }
  });
}

/**
 * Handle fanning out push notifications to multiple recipients
 */
async function handleBroadcast(request, env) {
  const { subscriptions, title, body, url, notificationId } = await request.json();
  if (!subscriptions || !Array.isArray(subscriptions)) {
    return new Response(JSON.stringify({ error: "Missing subscriptions array" }), {
      status: 400,
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" }
    });
  }

  const hasWeb = subscriptions.some(s => s.type === "web");
  const hasFcm = subscriptions.some(s => s.type === "fcm");

  let fcmAccessToken = null;
  let serviceAccount = null;
  if (hasFcm) {
    try {
      serviceAccount = JSON.parse(env.FCM_SERVICE_ACCOUNT_JSON);
      fcmAccessToken = await getFcmAccessToken(serviceAccount);
    } catch (err) {
      console.error("FCM OAuth2 Init Failed:", err.message);
    }
  }

  const results = { success: 0, failure: 0, details: [] };

  const promises = subscriptions.map(async (sub) => {
    try {
      if (sub.type === "web" && sub.sub) {
        await webpush.sendNotification(
          sub.sub,
          JSON.stringify({ title, body, url, tag: notificationId, type: "broadcast", notificationId }),
          {
            vapidDetails: {
              subject: "mailto:harshtayal710@gmail.com",
              publicKey: env.VAPID_PUBLIC_KEY,
              privateKey: env.VAPID_PRIVATE_KEY
            }
          }
        );
        results.success++;
      } else if (sub.type === "fcm" && sub.token) {
        if (!fcmAccessToken || !serviceAccount) {
          throw new Error("FCM OAuth2 Token is not initialized");
        }
        await sendFcmNotification(
          fcmAccessToken,
          serviceAccount.project_id,
          sub.token,
          title,
          body,
          { url: url || "/dashboard", notificationId: notificationId || "" }
        );
        results.success++;
      } else {
        throw new Error(`Unsupported subscription type: ${sub.type}`);
      }
    } catch (err) {
      results.failure++;
      results.details.push({ subscription: sub, error: err.message });
    }
  });

  await Promise.allSettled(promises);

  return new Response(JSON.stringify(results), {
    status: 200,
    headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" }
  });
}

/**
 * Generate FCM Access Token via Google OAuth2 Flow
 */
async function getFcmAccessToken(serviceAccount) {
  const header = { alg: "RS256", typ: "JWT" };
  const now = Math.floor(Date.now() / 1000);
  const claim = {
    iss: serviceAccount.client_email,
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token",
    exp: now + 3600,
    iat: now
  };

  const encodedHeader = btoa(JSON.stringify(header)).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
  const encodedClaim = btoa(JSON.stringify(claim)).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
  const tokenInput = `${encodedHeader}.${encodedClaim}`;

  const pemHeader = "-----BEGIN PRIVATE KEY-----";
  const pemFooter = "-----END PRIVATE KEY-----";
  let pemContents = serviceAccount.private_key;

  pemContents = pemContents.replace(/\\n/g, "\n");
  const startIdx = pemContents.indexOf(pemHeader);
  const endIdx = pemContents.indexOf(pemFooter);
  
  if (startIdx === -1 || endIdx === -1) {
    throw new Error("Malformed service account private key");
  }

  pemContents = pemContents.substring(startIdx + pemHeader.length, endIdx).replace(/\s/g, "");
  const binaryString = atob(pemContents);
  const binaryKey = Uint8Array.from(binaryString, c => c.charCodeAt(0));

  const cryptoKey = await crypto.subtle.importKey(
    "pkcs8",
    binaryKey.buffer,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const signatureBuffer = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    cryptoKey,
    new TextEncoder().encode(tokenInput)
  );

  const signatureArray = new Uint8Array(signatureBuffer);
  let binarySignature = "";
  for (let i = 0; i < signatureArray.byteLength; i++) {
    binarySignature += String.fromCharCode(signatureArray[i]);
  }
  const encodedSignature = btoa(binarySignature).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
  const jwt = `${tokenInput}.${encodedSignature}`;

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: `grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=${jwt}`
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Google OAuth2 Exchange failed: ${errText}`);
  }

  const data = await res.json();
  return data.access_token;
}

/**
 * Call FCM v1 HTTP API to dispatch the remote push notification
 */
async function sendFcmNotification(accessToken, projectId, token, title, body, dataPayload) {
  const res = await fetch(`https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${accessToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      message: {
        token,
        notification: { title, body },
        data: dataPayload
      }
    })
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`FCM remote dispatch failed: ${errText}`);
  }
  return await res.json();
}
