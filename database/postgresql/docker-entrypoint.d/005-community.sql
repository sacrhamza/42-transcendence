-- here ft_collection_id and fk_owner_id can be primary key
CREATE TABLE community (

    id
    BIGSERIAL
    PRIMARY KEY,

    community_name
    VARCHAR(100)
    UNIQUE
    NOT NULL,

    fk_owner_id
    BIGINT
    NOT NULL,

    creation_date
    DATE
    DEFAULT CURRENT_DATE
    NOT NULL,

    description
    TEXT
    NOT NULL
    DEFAULT '',

    image
    VARCHAR(256)
    NOT NULL
    DEFAULT 'something',

    FOREIGN KEY (fk_owner_id)
    REFERENCES users (id)

);


CREATE TABLE community_members (

    members_since
    TIMESTAMP WITH TIME ZONE
    DEFAULT CURRENT_TIMESTAMP(2)
    NOT NULL,

    fk_community_id
    BIGINT
    NOT NULL,

    fk_user_id
    BIGINT
    NOT NULL,

    FOREIGN KEY (fk_community_id)
    REFERENCES community (id),

    FOREIGN KEY (fk_user_id)
    REFERENCES users (id),

    PRIMARY KEY (fk_user_id, fk_community_id)
)
