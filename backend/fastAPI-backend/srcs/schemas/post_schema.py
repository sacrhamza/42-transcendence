from datetime import datetime

from pydantic import BaseModel, Field, field_validator


class DiscussionPostCreate(BaseModel):
    title: str = Field(min_length=3, max_length=300)
    body: str = Field(min_length=3, max_length=10000)

    @field_validator("title", "body")
    @classmethod
    def strip_and_require_non_empty(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be empty or whitespace only.")
        if len(cleaned) < 3:
            raise ValueError("Post name must be at least 3 characters.")
        return cleaned


class DiscussionPostUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=3, max_length=300)
    body: str | None = Field(default=None, min_length=3, max_length=10000)

    @field_validator("title", "body")
    @classmethod
    def strip_optional_non_empty(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be empty or whitespace only.")
        if len(cleaned) < 3:
            raise ValueError("Post name must be at least 3 characters.")
        return cleaned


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
    author: PostAuthor
