import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

/** Records what it receives and answers with the status the test asks for. */
class FakeChannel {
  status = 201;
  received: { key: string; body: { title: string; imageUrl: string | null } }[] = [];

  private server = createServer((req, res) => {
    let raw = '';
    req.on('data', (chunk) => (raw += chunk));
    req.on('end', () => {
      this.received.push({ key: String(req.headers['idempotency-key']), body: JSON.parse(raw) });
      res.writeHead(this.status, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ id: `ext_${this.received.length}` }));
    });
  });

  async start(): Promise<string> {
    await new Promise<void>((resolve) => this.server.listen(0, '127.0.0.1', resolve));
    return `http://127.0.0.1:${(this.server.address() as AddressInfo).port}/posts`;
  }

  stop(): void {
    this.server.close();
  }

  reset(): void {
    this.status = 201;
    this.received = [];
  }
}

export const channel = new FakeChannel();
