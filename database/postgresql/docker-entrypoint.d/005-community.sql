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
