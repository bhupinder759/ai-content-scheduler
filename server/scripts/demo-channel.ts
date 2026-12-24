/**
 * Demo publishing channel. It stands in for Facebook, Instagram or LinkedIn, whose APIs need an
 * approved business account. It shows published posts on a page and can simulate an outage.
 */
import express from 'express';

interface PublishedPost {
  id: string;
  title: string;
  description: string;
  callToAction: string;
  hashtags: string[];
  imageUrl: string | null;
  at: Date;
}

const PORT = 4100;
const posts = new Map<string, PublishedPost>(); // key: Idempotency-Key
let down = false;

const escape = (text: string) =>
  text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

const app = express();

app.post('/posts', express.json(), (req, res) => {
  if (down) {
    res.status(503).json({ error: 'Simulated outage' });
    return;
  }
  const key = req.get('idempotency-key');
  if (!key) {
    res.status(400).json({ error: 'Idempotency-Key header is required' });
    return;
  }
  const existing = posts.get(key);
  if (!existing) posts.set(key, { ...req.body, id: `demo_${posts.size + 1}`, at: new Date() });
  console.log(existing ? `Already published, ignored: ${existing.title}` : `Published: ${req.body.title}`);
  res.status(existing ? 200 : 201).json({ id: posts.get(key)!.id });
});

app.post('/outage', (_req, res) => {
  down = !down;
  res.redirect('/');
});

app.get('/', (_req, res) => {
  const cards = [...posts.values()].reverse().map(
    (post) => `<article>
      ${post.imageUrl ? `<img src="${escape(post.imageUrl)}" alt="">` : ''}
      <h2>${escape(post.title)}</h2>
      <p>${escape(post.description)}</p>
      <strong>${escape(post.callToAction)}</strong>
      <p class="muted">${escape(post.hashtags.map((tag) => `#${tag}`).join(' '))}</p>
      <p class="muted">${post.at.toLocaleString()}</p>
    </article>`,
  );
  res.send(`<!doctype html><html lang="en"><meta charset="utf-8"><meta http-equiv="refresh" content="5">
    <meta name="viewport" content="width=device-width"><title>Demo channel</title>
    <style>
      body { font: 16px/1.5 system-ui; max-width: 520px; margin: 24px auto; padding: 0 16px; color: #0b1537; background: #f3f6fc }
      article { background: #fff; border-radius: 12px; padding: 16px; margin: 16px 0 }
      img { width: 100%; border-radius: 8px } h2 { margin: 8px 0 } .muted { color: #5b6785; margin: 4px 0 }
      button { font: inherit; padding: 8px 14px; border: 0; border-radius: 8px; color: #fff; background: ${down ? '#11845b' : '#d13b40'} }
    </style>
    <h1>Demo channel</h1>
    <p>${down ? 'Outage: every request fails with 503.' : 'Online.'}</p>
    <form method="post" action="/outage"><button>${down ? 'End outage' : 'Simulate outage'}</button></form>
    ${cards.join('') || '<p class="muted">No posts yet.</p>'}</html>`);
});

app.listen(PORT, () => console.log(`Demo channel on http://localhost:${PORT}`));
