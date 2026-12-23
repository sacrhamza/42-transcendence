import base64
import binascii
import logging
import os
from pathlib import Path
from typing import TypedDict

logger = logging.getLogger(__name__)

from fastapi import HTTPException, status
from models.community_model import CommunityMember
from models.post_model import Vote
from models.user_model import FtUser, NormalUser, User
from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

COMMUNITY_IMAGES_DIR_ENV = "COMMUNITY_IMAGES_DIR"
COMMUNITY_IMAGES_URL_PREFIX = "/imgs/communities/icons"
MAX_COMMUNITY_IMAGE_BYTES = 2 * 1024 * 1024


class OwnerDict(TypedDict):
    id: int
    username: str
    profile_image: str


def fetch_owners(db: Session, user_ids: list[int]) -> dict[int, OwnerDict]:
    if not user_ids:
        return {}

    stmt = (
        select(
            User.id,
            User.deleted,
            func.coalesce(FtUser.username, NormalUser.username, "Unknown").label("username"),
            User.profile_image,
        )
        .outerjoin(FtUser, FtUser.fk_user_id == User.id)
        .outerjoin(NormalUser, NormalUser.fk_user_id == User.id)
        .where(User.id.in_(user_ids))
    )
    return {
        row.id: {
            "id": row.id,
            "username": "[deleted]" if row.deleted else row.username,
            "profile_image": "default_image" if row.deleted else row.profile_image,
        }
        for row in db.execute(stmt).all()
    }


def fetch_vote_counts(
    db: Session, ugc_ids: list[int]
) -> dict[int, tuple[int, int]]:
    if not ugc_ids:
        return {}

    stmt = (
        select(
            Vote.fk_ugc_id,
            func.coalesce(func.sum(case((Vote.up.is_(True), 1), else_=0)), 0),
            func.coalesce(func.sum(case((Vote.up.is_(False), 1), else_=0)), 0),
        )
        .where(Vote.fk_ugc_id.in_(ugc_ids))
        .group_by(Vote.fk_ugc_id)
    )
    return {
        ugc_id: (int(upvotes), int(downvotes))
        for ugc_id, upvotes, downvotes in db.execute(stmt).all()
    }


def fetch_user_votes(
    db: Session, user_id: int, ugc_ids: list[int]
) -> dict[int, bool]:
    if not ugc_ids:
        return {}

    stmt = select(Vote.fk_ugc_id, Vote.up).where(
        Vote.fk_user_id == user_id,
        Vote.fk_ugc_id.in_(ugc_ids),
    )
    return {ugc_id: up for ugc_id, up in db.execute(stmt).all()}


def fetch_user_memberships(
    db: Session, user_id: int, community_ids: list[int]
) -> set[int]:
    if not community_ids:
        return set()

    stmt = select(CommunityMember.fk_community_id).where(
        CommunityMember.fk_user_id == user_id,
        CommunityMember.fk_community_id.in_(community_ids),
    )
    return set(db.scalars(stmt).all())


def _get_community_images_dir() -> Path:
    raw_dir = os.getenv(COMMUNITY_IMAGES_DIR_ENV)
    if not raw_dir:
        raise RuntimeError(
            f"Missing required environment variable: {COMMUNITY_IMAGES_DIR_ENV}"
        )
    return Path(raw_dir).resolve()


def _detect_image_extension(raw: bytes) -> str | None:
    if raw.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if raw.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if len(raw) >= 12 and raw[:4] == b"RIFF" and raw[8:12] == b"WEBP":
        return "webp"
    return None


def parse_community_image_data_uri(image: str) -> tuple[str, bytes]:
    if ";base64," not in image:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Community image must be a base64 data URI.",
        )

    header, encoded = image.split(";base64,", 1)
    if not header.lower().startswith("data:image/"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Community image must be a valid PNG, JPEG, or WebP image.",
        )

    try:
        raw = base64.b64decode(encoded, validate=True)
    except (binascii.Error, ValueError):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid base64 image data.",
        )

    if not raw or len(raw) > MAX_COMMUNITY_IMAGE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Community image must be non-empty and at most 2 MiB.",
        )

    ext = _detect_image_extension(raw)
    if not ext:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Community image must be a valid PNG, JPEG, or WebP image.",
        )
    return ext, raw


def save_community_image(*, community_id: int, ext: str, data: bytes) -> str:
    base_dir = _get_community_images_dir()
    base_dir.mkdir(parents=True, exist_ok=True)
    target = (base_dir / f"{community_id}.{ext}").resolve()
    if not target.is_relative_to(base_dir):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid community image path.",
        )
    target.write_bytes(data)
    return f"{COMMUNITY_IMAGES_URL_PREFIX}/{community_id}.{ext}"


def delete_community_image_by_url(image_url: str | None) -> None:
    prefix = f"{COMMUNITY_IMAGES_URL_PREFIX}/"
    if not image_url or not image_url.startswith(prefix):
        return

    filename = image_url[len(prefix):]
    if not filename or "/" in filename or "\\" in filename:
        return

    try:
        base_dir = _get_community_images_dir()
        target = (base_dir / filename).resolve()
        if target.is_relative_to(base_dir):
            target.unlink(missing_ok=True)
    except (OSError, RuntimeError):
        logger.warning("Failed to remove community image %s", image_url, exc_info=True)
