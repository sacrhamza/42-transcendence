from typing import TypedDict

from models.user_model import FtUser, NormalUser, User
from sqlalchemy import func, select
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

