from typing import TypedDict

from models.post_model import Vote
from models.user_model import FtUser, NormalUser, User
from sqlalchemy import case, func, select
from sqlalchemy.orm import Session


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

