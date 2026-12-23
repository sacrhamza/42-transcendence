from datetime import datetime

from pydantic import BaseModel, Field, field_validator

from schemas.community_schema import CONTROL_CHARS_RE


def _validate_post_title(value: str) -> str:
    cleaned = value.strip()
    if CONTROL_CHARS_RE.search(cleaned) or "\n" in cleaned or "\r" in cleaned:
        raise ValueError("Title contains invalid characters.")
    if len(cleaned) < 3:
        raise ValueError("Title must be at least 3 characters.")
    return cleaned


def _validate_post_body(value: str) -> str:
    cleaned = value.strip()
    if CONTROL_CHARS_RE.search(cleaned):
        raise ValueError("Body contains invalid control characters.")
    if len(cleaned) < 3:
        raise ValueError("Body must be at least 3 characters.")
    return cleaned


class DiscussionPostCreate(BaseModel):
    title: str = Field(min_length=3, max_length=300)
    body: str = Field(min_length=3, max_length=10000)

    @field_validator("title")
    @classmethod
    def validate_title(cls, value: str) -> str:
        return _validate_post_title(value)

    @field_validator("body")
    @classmethod
    def validate_body(cls, value: str) -> str:
        return _validate_post_body(value)


class DiscussionPostUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=3, max_length=300)
    body: str | None = Field(default=None, min_length=3, max_length=10000)

    @field_validator("title")
    @classmethod
    def validate_optional_title(cls, value: str | None) -> str | None:
        return _validate_post_title(value) if value is not None else None

    @field_validator("body")
    @classmethod
    def validate_optional_body(cls, value: str | None) -> str | None:
        return _validate_post_body(value) if value is not None else None


class PostAuthor(BaseModel):
    id: int
    username: str
    profile_image: str


class DiscussionPostResponse(BaseModel):
    id: int
    ugc_id: int
    community_id: int
    community_name: str
    title: str
    body: str
    edited: bool
    post_time: datetime
    update_time: datetime
    upvotes: int
    downvotes: int
    score: int
    comment_count: int
    user_vote: bool | None
    author: PostAuthor
