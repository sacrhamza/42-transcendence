from datetime import datetime

from pydantic import BaseModel, Field, field_validator

from schemas.community_schema import CONTROL_CHARS_RE


def _validate_comment_body(value: str) -> str:
    cleaned = value.strip()
    if CONTROL_CHARS_RE.search(cleaned):
        raise ValueError("Comment contains invalid control characters.")
    if not cleaned:
        raise ValueError("Comment cannot be empty or whitespace only.")
    return cleaned


class CommentCreate(BaseModel):
    body: str = Field(min_length=1, max_length=5000)

    @field_validator("body")
    @classmethod
    def validate_body(cls, value: str) -> str:
        return _validate_comment_body(value)


class CommentUpdate(BaseModel):
    body: str = Field(min_length=1, max_length=5000)

    @field_validator("body")
    @classmethod
    def validate_body(cls, value: str) -> str:
        return _validate_comment_body(value)


class CommentAuthor(BaseModel):
    id: int
    username: str
    profile_image: str


class CommentResponse(BaseModel):
    id: int
    ugc_id: int
    post_id: int
    body: str
    edited: bool
    post_time: datetime
    update_time: datetime
    upvotes: int
    downvotes: int
    score: int
    user_vote: bool | None
    author: CommentAuthor
