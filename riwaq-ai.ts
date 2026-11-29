// رِواق — Supabase Edge Function باسم: riwaq-ai  (لم تُختبر على خادم حقيقي من طرفي)
// تقبل رسالة المستخدم + ملخص بياناته، وتستدعي أي مزود متوافق مع OpenAI (Gemini / OpenRouter / Groq / OpenAI ...)
// المفاتيح في Secrets فقط. لا تنفّذ تعديلات: ترجع اقتراحات تُعرض للمستخدم ليوافق عليها.
import { createClient } from 'npm:@supabase/supabase-js@2';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const ALLOWED = ['relNew', 'postpone', 'complete', 'replan', 'review'];
const J = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'content-type': 'application/json' } });
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const auth = req.headers.get('Authorization') ?? '';
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } });
  const { data: u } = await sb.auth.getUser();
  if (!u?.user) return J({ error: 'unauthorized' }, 401);
  let body: any; try { body = await req.json(); } catch { return J({ error: 'bad json' }, 400); }
  const message = String(body.message ?? '').slice(0, 800);
  const ctx = JSON.stringify(body.context ?? {}).slice(0, 6000);
  const system = `أنت «مساعد رِواق»، مساعد لتطبيق دراسة. أجب بالعربية المصرية المختصرة اعتمادًا على السياق فقط ولا تخترع بيانات.
لا تنفّذ شيئًا: اقترح فقط. أرجع JSON فقط بالشكل {"reply":"...","actions":[...]} حيث الإجراءات المسموحة:
{"type":"relNew","s":"<id المادة>","rel":"YYYY-MM-DD","title":"..","label":".."} | {"type":"postpone","id":"..","label":".."} | {"type":"complete","id":"..","label":".."} | {"type":"review","id":"..","days":3,"label":".."} | {"type":"replan","label":".."}.
لا تُنشئ دروسًا لم يؤكد المستخدم نزولها. تاريخ النزول لا يكون في المستقبل.`;
  const base = (Deno.env.get('AI_BASE_URL') ?? '').replace(/\/$/, '');
  if (!base) return J({ error: 'AI_BASE_URL not set' }, 500);
  const r = await fetch(base + '/chat/completions', {
    method: 'POST', headers: { Authorization: 'Bearer ' + Deno.env.get('AI_API_KEY'), 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: Deno.env.get('AI_MODEL'), temperature: 0.2, response_format: { type: 'json_object' },
      messages: [{ role: 'system', content: system }, { role: 'user', content: 'السياق: ' + ctx + '\nالطلب: ' + message }] }),
  });
  if (!r.ok) return J({ error: 'provider ' + r.status }, 502);
  let out: any = {};
  try { out = JSON.parse((await r.json()).choices?.[0]?.message?.content ?? '{}'); } catch { /* ignore */ }
  const actions = (Array.isArray(out.actions) ? out.actions : []).filter((a: any) => a && ALLOWED.includes(a.type)).slice(0, 4);
  return J({ reply: String(out.reply ?? 'لم أفهم الطلب.').slice(0, 2000), actions });
});
