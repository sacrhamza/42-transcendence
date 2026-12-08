CREATE TABLE conversations (
    id
    BIGSERIAL
    PRIMARY KEY,

    fk_user_id1
    BIGINT
    NOT NULL,

    fk_user_id2
    BIGINT
    NOT NULL,

    created_at
    TIMESTAMP WITH TIME ZONE
    DEFAULT CURRENT_TIMESTAMP(2)
    NOT NULL,

    CONSTRAINT chk_conversation_user_order
    CHECK  (fk_user_id1 < fk_user_id2),

    CONSTRAINT unique_conversation_pair
    UNIQUE (fk_user_id1, fk_user_id2),

    FOREIGN KEY (fk_user_id1)
    REFERENCES users (id),

    FOREIGN KEY (fk_user_id2)
    REFERENCES users (id)
)
