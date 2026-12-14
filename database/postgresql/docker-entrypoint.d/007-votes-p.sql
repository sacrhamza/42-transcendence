CREATE TABLE votes (

    fk_user_id
    BIGINT
    NOT NULL,

    fk_ugc_id
    BIGINT
    NOT NULL,

    up
    BOOLEAN
    DEFAULT TRUE
    NOT NULL,

    vote_time
    TIMESTAMP WITH TIME ZONE
    DEFAULT CURRENT_TIMESTAMP(2)
    NOT NULL,

    FOREIGN KEY (fk_user_id)
    REFERENCES users (id),

    FOREIGN KEY (fk_ugc_id)
    REFERENCES ugc (id),

    PRIMARY KEY (fk_user_id, fk_ugc_id)
);
