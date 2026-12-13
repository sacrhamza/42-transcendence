CREATE TABLE ugc (
    id
    BIGSERIAL
    PRIMARY KEY,

    body
    TEXT
    NOT NULL,

    fk_owner_id
    BIGINT
    NOT NULL,

    edited
    BOOLEAN
    DEFAULT FALSE
    NOT NULL,

    post_time
    TIMESTAMP WITH TIME ZONE
    DEFAULT CURRENT_TIMESTAMP(2)
    NOT NULL,

    update_time
    TIMESTAMP WITH TIME ZONE
    DEFAULT CURRENT_TIMESTAMP(2)
    NOT NULL,

    FOREIGN KEY (fk_owner_id)
    REFERENCES users (id)
);

CREATE TABLE discussion_posts (
    id
    BIGSERIAL
    PRIMARY KEY,

    title
    TEXT
    NOT NULL,

    fk_community_id
    BIGINT
    NOT NULL,

    fk_ugc_id
    BIGINT
    UNIQUE
    NOT NULL,

    FOREIGN KEY (fk_ugc_id)
    REFERENCES ugc (id),

    FOREIGN KEY (fk_community_id)
    REFERENCES community (id)
);

CREATE TABLE comments (

    id
    BIGSERIAL
    PRIMARY KEY,

    body
    TEXT
    NOT NULL,

    post_time
    TIMESTAMP WITH TIME ZONE
    DEFAULT CURRENT_TIMESTAMP(2)
    NOT NULL,

    fk_post_id
    BIGINT
    NOT NULL,

    fk_ugc_id
    BIGINT
    UNIQUE
    NOT NULL,

    FOREIGN KEY (fk_post_id)
    REFERENCES discussion_posts (id),

    FOREIGN KEY (fk_ugc_id)
    REFERENCES ugc (id)
);
