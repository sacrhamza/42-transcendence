import re
from datetime import date, datetime

from pydantic import BaseModel, Field, field_validator

COMMUNITY_NAME_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_]{2,99}$")
CONTROL_CHARS_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
MAX_IMAGE_INPUT_LENGTH = 3_000_000


def _validate_community_name(value: str) -> str:
    cleaned = value.strip()
    if not COMMUNITY_NAME_RE.fullmatch(cleaned):
        raise ValueError(
            "Community name must be 3-100 characters, start with a letter or digit, "
            "and contain only letters, digits, or underscores."
        )
    return cleaned


def _validate_description(value: str) -> str:
    cleaned = value.strip()
    if CONTROL_CHARS_RE.search(cleaned):
        raise ValueError("Description contains invalid control characters.")
    return cleaned


def _validate_image_input(value: str) -> str:
    cleaned = value.strip()
    if CONTROL_CHARS_RE.search(cleaned):
        raise ValueError("Image contains invalid control characters.")
    if cleaned.lower().startswith("data:"):
        if not cleaned.lower().startswith("data:image/"):
            raise ValueError("Data URI must be an image.")
        return cleaned
    if cleaned.lower().startswith("javascript:"):
        raise ValueError("Invalid image URL.")
    if len(cleaned) > 256:
        raise ValueError("Image path or URL must be at most 256 characters.")
    return cleaned


class CommunityCreate(BaseModel):
    name: str = Field(min_length=3, max_length=100)
    description: str = Field(default="", max_length=2000)
    image: str = Field(default="something", max_length=MAX_IMAGE_INPUT_LENGTH)

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        return _validate_community_name(value)

    @field_validator("description")
    @classmethod
    def strip_description(cls, value: str) -> str:
        return _validate_description(value)

    @field_validator("image")
    @classmethod
    def validate_image(cls, value: str) -> str:
        return _validate_image_input(value)


class CommunityUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=3, max_length=100)
    description: str | None = Field(default=None, max_length=2000)
    image: str | None = Field(default=None, max_length=MAX_IMAGE_INPUT_LENGTH)

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str | None) -> str | None:
        return _validate_community_name(value) if value is not None else None

    @field_validator("description")
    @classmethod
    def strip_optional_description(cls, value: str | None) -> str | None:
        return _validate_description(value) if value is not None else None

    @field_validator("image")
    @classmethod
    def validate_optional_image(cls, value: str | None) -> str | None:
        return _validate_image_input(value) if value is not None else None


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
    is_member: bool
    owner: CommunityOwner


class CommunityMemberResponse(BaseModel):
    user: CommunityOwner
    members_since: datetime
