-- # FUNCTIONS, create normal_user
-- INSERT INTO users(id, name, profile_image, user_join_date, bio,
-- updated_date, deleted)
-- VALUES(DEFAULT, user.name, DEFAULT, user.bio);
-- INSERT INTO normal_users VLAUES (LAST_INSERT_ID(), user.mail, user.password);


-- # create 42 users
-- INSERT INTO users(name, profile_image, bio)
-- VALUES(user.name, user.image_url, user.bio);
-- INSERT INTO ft_users VLAUES (LAST_INSERT_ID());

-- # delete user
-- # change user info

-- CREATE USER 'username' WITH PASSWORD '';

CREATE TABLE users (
    id
    BIGSERIAL
    PRIMARY KEY,

    profile_image
    TEXT DEFAULT 'default_image'
    NOT NULL,

    user_join_date
    DATE DEFAULT CURRENT_DATE
    NOT NULL,

    bio
    TEXT DEFAULT ''
    NOT NULL,

    updated_date
    DATE DEFAULT CURRENT_DATE
    NOT NULL,

    deleted
    BOOLEAN DEFAULT FALSE
    NOT NULL
);

CREATE TABLE ft_users (
    fk_user_id
    BIGINT
    UNIQUE
    NOT NULL,

    intra_id
    BIGINT
    PRIMARY KEY,

    username
    VARCHAR(75)
    UNIQUE
    NOT NULL,

    FOREIGN KEY (fk_user_id)
    REFERENCES users (id)
);

CREATE TABLE normal_users (
    fk_user_id
    BIGINT
    UNIQUE
    NOT NULL,

    mail
    VARCHAR(50)
    PRIMARY KEY,

    passwd
    VARCHAR(100)
    NOT NULL,

    username
    VARCHAR(75)
    UNIQUE
    NOT NULL,

    FOREIGN KEY (fk_user_id)
    REFERENCES users (id)
);

CREATE TABLE peers (
    fk_peer_id1
    BIGINT,

    fk_peer_id2
    BIGINT,

    FOREIGN KEY (fk_peer_id1)
    REFERENCES users (id),

    FOREIGN KEY (fk_peer_id2)
    REFERENCES users (id),

    CONSTRAINT chk_user_order
    CHECK (fk_peer_id1 < fk_peer_id2),

    peers_at
    TIMESTAMP WITH TIME ZONE
    DEFAULT CURRENT_TIMESTAMP(2)
    NOT NULL,

    PRIMARY KEY (fk_peer_id1, fk_peer_id2)
);

-- i don't need not null here
-- because composite primary key
-- in postgres can not contain null
CREATE TABLE peer_requests (
    fk_sender_id
    BIGINT,

    fk_recipient_id
    BIGINT,

    requested_at
    TIMESTAMP WITH TIME ZONE
    DEFAULT CURRENT_TIMESTAMP(2)
    NOT NULL,

    FOREIGN KEY (fk_sender_id)
    REFERENCES users (id),

    FOREIGN KEY (fk_recipient_id)
    REFERENCES users (id),

    CONSTRAINT chk_user_order
    CHECK (fk_sender_id < fk_recipient_id),

    PRIMARY KEY (fk_sender_id, fk_recipient_id)
);

-- CREATE OR FUNCTION add_user(bio text)
-- RETURNS void AS $$
--     INSERT INTO users (bio)
--     VALUES (bio);
-- $$ LANGUAGE SQL;
--
-- -- create normal users
-- CREATE FUNCTION add_normal_user(username text, passwd text, mail text)
-- RETURNS void AS $$
--   INSERT INTO users(bio) VALUES('');
-- $$

