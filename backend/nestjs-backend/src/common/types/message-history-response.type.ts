import type { MessageResponse } from './message-response.type.js';

export type MessageHistoryResponse = {
  messages: MessageResponse[];
  hasMore: boolean;
  nextCursor: string | null;
};
