const corsHeaders = (origin, env) => ({
  'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
});

function today() {
  return new Date().toISOString().split('T')[0];
}

function yesterday() {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().split('T')[0];
}

async function increment(kv, key, by = 1) {
  if (by === 0) return;
  const current = parseInt((await kv.get(key)) || '0');
  await kv.put(key, String(current + by));
}

async function batchIncrement(kv, increments) {
  const keys = Object.keys(increments);
  if (keys.length === 0) return;
  await Promise.all(keys.map(async (key) => {
    const by = increments[key];
    const current = parseInt((await kv.get(key)) || '0');
    await kv.put(key, String(current + by));
  }));
}

async function getStatsForDate(kv, date) {
  const [v, s, p, re] = await Promise.all([
    kv.get(`${date}:active_users`),
    kv.get(`${date}:new_signups`),
    kv.get(`${date}:page_views`),
    kv.get(`${date}:resend_emails_sent`)
  ]);
  return {
    date,
    active_users:            parseInt(v  || '0'),
    new_signups:             parseInt(s  || '0'),
    page_views:              parseInt(p  || '0'),
    resend_emails_sent:      parseInt(re || '0'),
  };
}

// ─── Live Quota Fetcher ───────────────────────────────────────────────────────
async function fetchLiveQuotas(env) {
  const quotas = {
    resend:     { monthly: 0, daily: 0, live: false },
    cloudflare: { today: 0, monthly: 0, live: false, kv: null, errorDebug: null },
    improvmx:   { dailyUsed: 0, dailyLimit: 500, live: false },
    appwrite:   { count: 0, live: false },
  };

  // 1. CF Workers Adaptive Invocations
  try {
    if (env.CF_API_TOKEN && env.CF_ACCOUNT_ID) {
      const now = new Date();
      const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
      const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();

      const workersQuery = `{
        viewer {
          accounts(filter: { accountTag: "${env.CF_ACCOUNT_ID}" }) {
            todayStats: workersInvocationsAdaptive(limit: 10000, filter: { datetimeHour_geq: "${todayStart}" }) {
              sum { requests }
            }
            monthStats: workersInvocationsAdaptive(limit: 10000, filter: { datetimeHour_geq: "${monthStart}" }) {
              sum { requests }
            }
          }
        }
      }`;

      const cfRes = await fetch("https://api.cloudflare.com/client/v4/graphql", {
        method:  "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${env.CF_API_TOKEN}` },
        body:    JSON.stringify({ query: workersQuery }),
      });
      const cfData = await cfRes.json();

      if (cfData.errors) {
        quotas.cloudflare.errorDebug = `Workers GraphQL Error: ${cfData.errors[0]?.message}`;
      } else {
        const acc = cfData?.data?.viewer?.accounts?.[0];
        if (acc) {
          quotas.cloudflare.today   = (acc.todayStats ?? []).reduce((s, r) => s + (r.sum?.requests ?? 0), 0);
          quotas.cloudflare.monthly = (acc.monthStats ?? []).reduce((s, r) => s + (r.sum?.requests ?? 0), 0);
          quotas.cloudflare.live    = true;
        }
      }
    }
  } catch (e) {
    quotas.cloudflare.errorDebug = `Workers Catch: ${e.message}`;
  }

  // 2. CF KV Operations (Isolated to prevent failures in general analytics)
  try {
    if (env.CF_API_TOKEN && env.CF_ACCOUNT_ID) {
      const now        = new Date();
      const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();

      const kvQuery = `{
        viewer {
          accounts(filter: { accountTag: "${env.CF_ACCOUNT_ID}" }) {
            kvToday: kvOperationsAdaptiveGroups(limit: 100, filter: { datetime_geq: "${todayStart}" }) {
              sum { readOperations writeOperations deleteOperations listOperations }
            }
          }
        }
      }`;

      const kvRes = await fetch("https://api.cloudflare.com/client/v4/graphql", {
        method:  "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${env.CF_API_TOKEN}` },
        body:    JSON.stringify({ query: kvQuery }),
      });
      const kvData = await kvRes.json();

      if (!kvData.errors) {
        const acc = kvData?.data?.viewer?.accounts?.[0];
        const kvT = acc?.kvToday?.[0]?.sum || {};
        quotas.cloudflare.kv = {
          today: {
            read:   kvT.readOperations   || 0,
            write:  kvT.writeOperations  || 0,
            delete: kvT.deleteOperations || 0,
            list:   kvT.listOperations   || 0,
          },
        };
      }
    }
  } catch (e) {
    console.error("KV GraphQL Catch:", e.message);
  }

  // 3. Resend Limit Tracker
  try {
    if (env.RESEND_API_KEY) {
      const monthStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1));
      let monthlyCount = 0;
      const res = await fetch("https://api.resend.com/emails?limit=100", {
        headers: { Authorization: `Bearer ${env.RESEND_API_KEY}` },
      });
      const data = await res.json();
      if (res.ok && data.data) {
        data.data.forEach(email => { if (new Date(email.created_at) >= monthStart) monthlyCount++; });
        quotas.resend.monthly = monthlyCount;
        quotas.resend.daily   = parseInt(await env.STATS_KV.get(`${today()}:resend_emails_sent`) || "0");
        quotas.resend.live    = true;
      }
    }
  } catch (e) { console.error("Resend Error:", e.message); }

  // 4. ImprovMX Account Usage
  try {
    if (env.IMPROVMX_API_KEY) {
      const impRes = await fetch("https://api.improvmx.com/v3/account", {
        headers: { Authorization: `Basic ${btoa('api:' + env.IMPROVMX_API_KEY)}` },
      });
      const impData = await impRes.json();
      if (impData.success) {
        quotas.improvmx.dailyUsed  = impData.account?.usage?.daily_sum   || 0;
        quotas.improvmx.dailyLimit = impData.account?.usage?.daily_limit || 500;
        quotas.improvmx.live       = true;
      }
    }
  } catch (e) { console.error("ImprovMX Error:", e.message); }

  // 5. Appwrite Cloud Functions Executions Count
  try {
    if (env.APPWRITE_API_KEY && env.APPWRITE_PROJECT_ID && env.APPWRITE_ENDPOINT) {
      const fnRes = await fetch(`${env.APPWRITE_ENDPOINT}/functions`, {
        headers: { 'X-Appwrite-Project': env.APPWRITE_PROJECT_ID, 'X-Appwrite-Key': env.APPWRITE_API_KEY },
      });
      const fns = await fnRes.json();
      if (fns.functions) {
        let total = 0;
        for (const fn of fns.functions) {
          const usageRes = await fetch(`${env.APPWRITE_ENDPOINT}/functions/${fn.$id}/usage?range=30d`, {
            headers: { 'X-Appwrite-Project': env.APPWRITE_PROJECT_ID, 'X-Appwrite-Key': env.APPWRITE_API_KEY },
          });
          const usageData = await usageRes.json();
          total += (usageData.executions || []).reduce((acc, curr) => acc + (curr.value || 0), 0);
        }
        quotas.appwrite.count = total;
        quotas.appwrite.live  = true;
      }
    }
  } catch (e) { console.error("Appwrite Stats Fetch Error:", e.message); }

  return quotas;
}

// ─── Flush stats to Appwrite collection ──────────────────────────────────────
async function flushToAppwrite(env, dateOverride) {
  const date = dateOverride || yesterday();
  const kv = env.STATS_KV;
  const stats = await getStatsForDate(kv, date);
  
  const endpoint = env.APPWRITE_ENDPOINT || "https://sfo.cloud.appwrite.io/v1";
  const dbId = env.APPWRITE_DB_ID || "nakli_bkp_db";
  const collId = env.APPWRITE_STATS_COLLECTION_ID || "operation_stats";
  
  const base = `${endpoint}/databases/${dbId}/collections/${collId}/documents`;
  const headers = {
    'Content-Type': 'application/json',
    'X-Appwrite-Project': env.APPWRITE_PROJECT_ID,
    'X-Appwrite-Key':     env.APPWRITE_API_KEY,
  };
  const docId = `stats-${date}`;
  
  const patchRes = await fetch(`${base}/${docId}`, { 
    method: 'PATCH', 
    headers, 
    body: JSON.stringify({ data: stats }) 
  });
  
  if (patchRes.status === 404 || patchRes.status === 400) {
    await fetch(base, { 
      method: 'POST', 
      headers, 
      body: JSON.stringify({ documentId: docId, data: stats }) 
    });
  }
}

// ─── Main handler ─────────────────────────────────────────────────────────────
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const method = request.method;
    const cors = corsHeaders(request.headers.get('Origin'), env);
    const respond = (data, status = 200) =>
      new Response(JSON.stringify(data), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

    if (method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    try {
      // 1. Live quotas
      if (method === 'GET' && url.pathname === '/admin/live-quotas') {
        const auth = request.headers.get('Authorization');
        const expected = `Bearer ${env.FLUSH_SECRET || 'fallback_flush_token_secret'}`;
        if (auth !== expected) return respond({ error: "Unauthorized" }, 401);
        return respond(await fetchLiveQuotas(env));
      }

      // 2. Batched tracking
      if (method === 'POST' && url.pathname === '/track/batch') {
        const events = await request.json().catch(() => []);
        const date = today();
        const increments = {};
        const seenInBatch = new Set();
        let newS = 0;

        for (const e of events) {
          if (e.type === 'activity') {
            increments[`${date}:page_views`] = (increments[`${date}:page_views`] || 0) + (e.count || 1);
            if (e.userId) seenInBatch.add(e.userId);
            if (e.isNewSignup) newS++;
          } else if (e.type === 'resend') {
            increments[`${date}:resend_emails_sent`] = (increments[`${date}:resend_emails_sent`] || 0) + (e.count || 1);
          }
        }

        await batchIncrement(env.STATS_KV, increments);
        if (newS > 0) await increment(env.STATS_KV, `${date}:new_signups`, newS);

        if (seenInBatch.size > 0) {
          const sk = `${date}:seen_users`;
          const seen = JSON.parse((await env.STATS_KV.get(sk)) || '[]');
          let added = 0;
          for (const uid of seenInBatch) {
            if (!seen.includes(uid)) { seen.push(uid); added++; }
          }
          if (added > 0) {
            await env.STATS_KV.put(sk, JSON.stringify(seen), { expirationTtl: 3024000 });
            await increment(env.STATS_KV, `${date}:active_users`, added);
          }
        }

        return respond({ ok: true });
      }

      // 3. Today stats (live from KV)
      if (method === 'GET' && url.pathname === '/stats/today') {
        const stats = await getStatsForDate(env.STATS_KV, today());
        return respond(stats);
      }

      // 4. History (Appwrite, bridged with KV for yesterday gap)
      if (method === 'GET' && url.pathname === '/stats') {
        const dYest = yesterday();
        const dToday = today();
        const endpoint = env.APPWRITE_ENDPOINT || "https://sfo.cloud.appwrite.io/v1";
        const dbId = env.APPWRITE_DB_ID || "nakli_bkp_db";
        const collId = env.APPWRITE_STATS_COLLECTION_ID || "operation_stats";

        const orderQ = encodeURIComponent(JSON.stringify({ method: 'orderDesc', column: 'date' }));
        const limitQ = encodeURIComponent(JSON.stringify({ method: 'limit', values: [30] }));
        
        const res = await fetch(
          `${endpoint}/databases/${dbId}/collections/${collId}/documents?queries[0]=${orderQ}&queries[1]=${limitQ}`,
          { 
            headers: { 
              'X-Appwrite-Project': env.APPWRITE_PROJECT_ID, 
              'X-Appwrite-Key': env.APPWRITE_API_KEY 
            } 
          }
        );
        const data = await res.json();

        let usageData = {};
        try {
          const usageRes = await fetch(
            `${endpoint}/databases/${dbId}/usage?range=30d`,
            { 
              headers: { 
                'X-Appwrite-Project': env.APPWRITE_PROJECT_ID, 
                'X-Appwrite-Key': env.APPWRITE_API_KEY 
              } 
            }
          );
          if (usageRes.ok) {
            usageData = await usageRes.json();
          }
        } catch (e) {
          console.error("Failed to fetch database usage metrics:", e.message);
        }

        let documents = data.documents || data || [];
        if (Array.isArray(documents)) {
          const latestDate = documents[0]?.date;
          if (latestDate !== dYest && latestDate !== dToday) {
            const yestStats = await getStatsForDate(env.STATS_KV, dYest);
            if (yestStats.page_views > 0 || yestStats.active_users > 0) {
              documents.unshift(yestStats);
            }
          }
        }

        return respond({
          documents,
          databaseReads: usageData.databaseReads || [],
          databaseWrites: usageData.databaseWrites || [],
          databaseReadsTotal: usageData.databaseReadsTotal || 0,
          databaseWritesTotal: usageData.databaseWritesTotal || 0
        });
      }

      // 5. Manual flush
      if (method === 'POST' && url.pathname === '/admin/flush') {
        const auth = request.headers.get('Authorization');
        const expected = `Bearer ${env.FLUSH_SECRET || 'fallback_flush_token_secret'}`;
        if (auth !== expected) return respond({ error: "Unauthorized" }, 401);
        const body = await request.json().catch(() => ({}));
        await flushToAppwrite(env, body.date);
        return respond({ ok: true, message: `Flushed ${body.date || yesterday()}` });
      }

      return new Response('Not found', { status: 404, headers: cors });

    } catch (e) {
      return respond({ error: e.message }, 500);
    }
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil(flushToAppwrite(env));
  },
};
