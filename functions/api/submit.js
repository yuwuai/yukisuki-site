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

    await env.DB
      .prepare('INSERT INTO messages (content) VALUES (?)')
      .bind(content)
      .run();

    return json({ ok: true });
  } catch (err) {
    return json({ ok: false, error: '服务器错误' }, 500);
  }
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
}
