from datetime import datetime

from pydantic import BaseModel, Field, field_validator


class CommentCreate(BaseModel):
    body: str = Field(min_length=1, max_length=5000)

    @field_validator("body")
    @classmethod
    def strip_and_require_non_empty(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Comment cannot be empty or whitespace only.")
        return cleaned


class CommentUpdate(BaseModel):
    body: str = Field(min_length=1, max_length=5000)

    @field_validator("body")
    @classmethod
    def strip_and_require_non_empty(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Comment cannot be empty or whitespace only.")
        return cleaned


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
    author: CommentAuthor
