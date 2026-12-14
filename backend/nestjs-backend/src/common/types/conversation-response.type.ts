export type Participant = {
  id: string;
  username: string | null;
  profileImage: string;
  deleted: boolean;
};

export type LastMessage = {
  id: string;
  senderId: string;
  content: string;
  createdAt: string;
};

export type ConversationResponse = {
  conversationId: string;
  participant: Participant;
  lastMessage: LastMessage | null;
};