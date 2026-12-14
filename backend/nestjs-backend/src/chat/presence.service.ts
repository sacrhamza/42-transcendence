import { Injectable } from '@nestjs/common';
import type { Server } from 'socket.io';
import { PrismaService } from '../prisma/prisma.service.js';
import type { PresenceResponse } from '../common/types/presence-response.type.js';

@Injectable()
export class PresenceService {
  constructor(private readonly prisma: PrismaService) {}

  isUserOnline(server: Server, userId: bigint): boolean {
    const room = server.sockets.adapter.rooms.get(`user:${userId}`);

    return (room?.size ?? 0) > 0;
  }

  async getPeerIds(userId: bigint): Promise<bigint[]> {
    const peers = await this.prisma.peers.findMany({
      where: {
        OR: [
          {
            fk_peer_id1: userId,
            users_peers_fk_peer_id2Tousers: {
              deleted: false,
            },
          },
          {
            fk_peer_id2: userId,
            users_peers_fk_peer_id1Tousers: { deleted: false },
          },
        ],
      },
      select: {
        fk_peer_id1: true,
        fk_peer_id2: true,
      },
    });

    return peers.map((peer) =>
      peer.fk_peer_id1 === userId ? peer.fk_peer_id2 : peer.fk_peer_id1,
    );
  }

  async getPresenceSnapshot(
    server: Server,
    userId: bigint,
  ): Promise<PresenceResponse[]> {
    const peerIds = await this.getPeerIds(userId);

    return peerIds.map((peerId) => ({
      userId: peerId.toString(),
      online: this.isUserOnline(server, peerId),
    }));
  }

  async notifyPeers(server: Server, userId: bigint): Promise<void> {
    const peerIds = await this.getPeerIds(userId);

    const presence: PresenceResponse = {
      userId: userId.toString(),
      online: this.isUserOnline(server, userId),
    };

    for (const peerId of peerIds) {
      server.to(`user:${peerId}`).emit('presence.updated', presence);
    }
  }
}
