-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "public"."ft_users" (
    "fk_user_id" BIGSERIAL NOT NULL,
    "intra_id" BIGSERIAL NOT NULL,
    "name" VARCHAR(75) NOT NULL,

    CONSTRAINT "ft_users_pkey" PRIMARY KEY ("intra_id")
);

-- CreateTable
CREATE TABLE "public"."normal_users" (
    "fk_user_id" BIGSERIAL NOT NULL,
    "mail" VARCHAR(50) NOT NULL,
    "password" VARCHAR(100) NOT NULL,
    "name" VARCHAR(75) NOT NULL,

    CONSTRAINT "normal_users_pkey" PRIMARY KEY ("mail")
);

-- CreateTable
CREATE TABLE "public"."peer_requests" (
    "fk_sender_id" BIGSERIAL NOT NULL,
    "fk_recipient_id" BIGSERIAL NOT NULL,
    "time" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(2),

    CONSTRAINT "peer_requests_pkey" PRIMARY KEY ("fk_sender_id","fk_recipient_id")
);

-- CreateTable
CREATE TABLE "public"."peers" (
    "fk_peer_id1" BIGSERIAL NOT NULL,
    "fk_peer_id2" BIGSERIAL NOT NULL,
    "time" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(2),

    CONSTRAINT "peers_pkey" PRIMARY KEY ("fk_peer_id1","fk_peer_id2")
);

-- CreateTable
CREATE TABLE "public"."refresh_sessions" (
    "id" BIGSERIAL NOT NULL,
    "fk_user_id" BIGINT NOT NULL,
    "jti" VARCHAR(36) NOT NULL DEFAULT uuidv7(),
    "token_hash" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(2),
    "expires_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "refresh_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."users" (
    "id" BIGSERIAL NOT NULL,
    "profile_image" TEXT NOT NULL DEFAULT 'default_image',
    "user_join_date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "bio" TEXT NOT NULL,
    "updated_date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "deleted" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ft_users_name_key" ON "public"."ft_users"("name" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "normal_users_name_key" ON "public"."normal_users"("name" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "refresh_sessions_jti_key" ON "public"."refresh_sessions"("jti" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "refresh_sessions_token_hash_key" ON "public"."refresh_sessions"("token_hash" ASC);

-- AddForeignKey
ALTER TABLE "public"."ft_users" ADD CONSTRAINT "ft_users_fk_user_id_fkey" FOREIGN KEY ("fk_user_id") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."normal_users" ADD CONSTRAINT "normal_users_fk_user_id_fkey" FOREIGN KEY ("fk_user_id") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."peer_requests" ADD CONSTRAINT "peer_requests_fk_recipient_id_fkey" FOREIGN KEY ("fk_recipient_id") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."peer_requests" ADD CONSTRAINT "peer_requests_fk_sender_id_fkey" FOREIGN KEY ("fk_sender_id") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."peers" ADD CONSTRAINT "peers_fk_peer_id1_fkey" FOREIGN KEY ("fk_peer_id1") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."peers" ADD CONSTRAINT "peers_fk_peer_id2_fkey" FOREIGN KEY ("fk_peer_id2") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "public"."refresh_sessions" ADD CONSTRAINT "refresh_sessions_fk_user_id_fkey" FOREIGN KEY ("fk_user_id") REFERENCES "public"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddCheckConstraint
ALTER TABLE "public"."peers"
ADD CONSTRAINT "chk_user_order"
CHECK ("fk_peer_id1" < "fk_peer_id2");