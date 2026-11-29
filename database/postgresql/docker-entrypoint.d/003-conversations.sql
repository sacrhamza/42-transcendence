CREATE TABLE conversations (
    id
    BIGSERIAL PRIMARY KEY,

    fk_user_id1 BIGINT
    NOT NULL,

    fk_user_id2 BIGINT
    NOT NULL,

    created_at
    TIMESTAMP WITH TIME ZONE
    DEFAULT CURRENT_TIMESTAMP(2)
    NOT NULL,

    FOREIGN KEY (fk_user_id1)
    REFERENCES users (id),

    FOREIGN KEY (fk_user_id2)
    REFERENCES users (id)
)
