export async function onRequestGet() {
  return json({ ok: true, endpoint: '/api/submit', method: 'POST' });
}

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const body = await request.json();
    const content = String(body.content || '').trim();

    if (content.length < 1) {
      return json({ ok: false, error: '内容不能为空' }, 400);
    }
    if (content.length > 500) {
      return json({ ok: false, error: '最多 500 字' }, 400);
    }

    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const ipHash = await sha256(ip + '|yuki-salt');

    const recent = await env.DB
      .prepare("SELECT COUNT(*) AS c FROM messages WHERE ip_hash = ? AND created_at > datetime('now','-60 seconds')")
      .bind(ipHash)
      .first();
    if (recent.c > 0) {
      return json({ ok: false, error: '刚提交过，一分钟后再试' }, 429);
    }

    const today = await env.DB
      .prepare("SELECT COUNT(*) AS c FROM messages WHERE ip_hash = ? AND created_at > datetime('now','-1 day')")
      .bind(ipHash)
      .first();
    if (today.c >= 20) {
      return json({ ok: false, error: '今天提交得够多了，明天再来' }, 429);
    }

    await env.DB
      .prepare('INSERT INTO messages (content, ip_hash) VALUES (?, ?)')
      .bind(content, ipHash)
      .run();

    return json({ ok: true });
  } catch (err) {
    return json({ ok: false, error: '服务器错误' }, 500);
  }
}

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)]
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 32);
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
}
