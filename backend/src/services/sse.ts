import { FastifyReply } from "fastify";

interface SSEClient {
  companyId: string;
  reply: FastifyReply;
}

class SSEManager {
  private clients: Map<string, SSEClient[]> = new Map();

  addClient(companyId: string, reply: FastifyReply) {
    const existing = this.clients.get(companyId) ?? [];
    this.clients.set(companyId, [...existing, { companyId, reply }]);
  }

  removeClient(companyId: string, reply: FastifyReply) {
    const existing = this.clients.get(companyId) ?? [];
    this.clients.set(
      companyId,
      existing.filter((c) => c.reply !== reply)
    );
  }

  broadcast(companyId: string, event: string, data: unknown) {
    const clients = this.clients.get(companyId) ?? [];
    const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;

    for (const client of clients) {
      try {
        client.reply.raw.write(payload);
      } catch {
        // Client disconnected; will be cleaned up on close
      }
    }
  }

  getClientCount(companyId: string): number {
    return (this.clients.get(companyId) ?? []).length;
  }
}

export const sseManager = new SSEManager();
