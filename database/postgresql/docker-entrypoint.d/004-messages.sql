CREATE TABLE messages (
    id
    BIGSERIAL
    PRIMARY KEY,

    fk_sender_id
    BIGINT
    NOT NULL,

    fk_conversation_id
    BIGINT
    NOT NULL,

    body
    TEXT
    NOT NULL,

    created_at
    TIMESTAMP WITH TIME ZONE
    DEFAULT CURRENT_TIMESTAMP(2)
    NOT NULL,

    FOREIGN KEY (fk_sender_id)
    REFERENCES users (id),

    FOREIGN KEY (fk_conversation_id)
    REFERENCES conversations (id)
);
