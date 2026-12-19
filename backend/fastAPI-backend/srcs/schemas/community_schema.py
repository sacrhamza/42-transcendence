from datetime import date, datetime

from pydantic import BaseModel, Field, field_validator


class CommunityCreate(BaseModel):
    name: str = Field(min_length=3, max_length=100)
    description: str = Field(default="", max_length=2000)
    image: str = Field(default="something", max_length=256)

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 3:
            raise ValueError("Community name must be at least 3 characters.")
        return cleaned

    @field_validator("description", "image")
    @classmethod
    def strip_text(cls, value: str) -> str:
        return value.strip()


class CommunityUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=3, max_length=100)
    description: str | None = Field(default=None, max_length=2000)
    image: str | None = Field(default=None, max_length=256)

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if len(cleaned) < 3:
            raise ValueError("Community name must be at least 3 characters.")
        return cleaned

    @field_validator("description", "image")
    @classmethod
    def strip_optional_text(cls, value: str | None) -> str | None:
        return value.strip() if value is not None else None


class CommunityOwner(BaseModel):
    id: int
    username: str
    profile_image: str


class CommunityResponse(BaseModel):
    id: int
    name: str
    description: str
    image: str
    creation_date: date
    post_count: int
    member_count: int
    owner: CommunityOwner


class CommunityMemberResponse(BaseModel):
    user: CommunityOwner
    members_since: datetime
