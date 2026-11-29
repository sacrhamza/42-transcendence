-- CreateTable
CREATE TABLE "conversations" (
    "id" BIGSERIAL NOT NULL,
    "fk_user_id1" BIGINT NOT NULL,
    "fk_user_id2" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(2),

    CONSTRAINT "conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "messages" (
    "id" BIGSERIAL NOT NULL,
    "fk_conversation_id" BIGINT NOT NULL,
    "fk_sender_id" BIGINT NOT NULL,
    "content" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(2),

    CONSTRAINT "messages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "conversations_fk_user_id2_idx" ON "conversations"("fk_user_id2");

-- CreateIndex
CREATE UNIQUE INDEX "conversations_fk_user_id1_fk_user_id2_key" ON "conversations"("fk_user_id1", "fk_user_id2");

-- CreateIndex
CREATE INDEX "messages_fk_conversation_id_id_idx" ON "messages"("fk_conversation_id", "id");

-- AddForeignKey
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_fk_user_id1_fkey" FOREIGN KEY ("fk_user_id1") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_fk_user_id2_fkey" FOREIGN KEY ("fk_user_id2") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_fk_conversation_id_fkey" FOREIGN KEY ("fk_conversation_id") REFERENCES "conversations"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_fk_sender_id_fkey" FOREIGN KEY ("fk_sender_id") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;


-- AddCheckConstraint
ALTER TABLE "conversations"
ADD CONSTRAINT "chk_conversation_user_order"
CHECK ("fk_user_id1" < "fk_user_id2");