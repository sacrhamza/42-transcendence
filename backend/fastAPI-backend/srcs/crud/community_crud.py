from datetime import date
from typing import TypedDict

from fastapi import HTTPException, status
from models.community_model import Community
from models.post_model import DiscussionPost, Ugc
from models.user_model import FtUser, NormalUser, User
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session


class OwnerDict(TypedDict):
    id: int
    username: str
    profile_image: str


class CommunityDict(TypedDict):
    id: int
    name: str
    description: str
    image: str
    creation_date: date
    post_count: int
    owner: OwnerDict


def _fetch_owners(db: Session, user_ids: list[int]) -> dict[int, OwnerDict]:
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


def _fetch_post_counts(db: Session, community_ids: list[int]) -> dict[int, int]:
    if not community_ids:
        return {}

    stmt = (
        select(DiscussionPost.fk_community_id, func.count(DiscussionPost.id))
        .where(DiscussionPost.fk_community_id.in_(community_ids))
        .group_by(DiscussionPost.fk_community_id)
    )
    return {community_id: count for community_id, count in db.execute(stmt).all()}


def _format_community(
    community: Community, owner: OwnerDict, post_count: int
) -> CommunityDict:
    return {
        "id": community.id,
        "name": community.name,
        "description": community.description,
        "image": community.image,
        "creation_date": community.creation_date,
        "post_count": post_count,
        "owner": owner,
    }


def create_community(
    db: Session, *, owner_id: int, name: str, description: str, image: str
) -> CommunityDict:
    active_user = db.scalar(
        select(User.id).where(User.id == owner_id, User.deleted.is_(False))
    )
    if not active_user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authenticated user does not exist or is deactivated.",
        )

    existing = db.scalar(select(Community.id).where(Community.name == name))
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A community with this name already exists.",
        )

    new_community = Community(
        name=name,
        fk_owner_id=owner_id,
        description=description,
        image=image or "something",
    )
    db.add(new_community)
    db.commit()
    db.refresh(new_community)

    owners = _fetch_owners(db, [owner_id])
    return _format_community(new_community, owners[owner_id], post_count=0)



def get_communities(
    db: Session, skip: int = 0, limit: int = 20, search: str | None = None
) -> list[CommunityDict]:
    stmt = select(Community)

    if search and search.strip():
        stmt = stmt.where(Community.name.icontains(search.strip(), autoescape=True))

    stmt = (
        stmt.order_by(Community.creation_date.desc(), Community.id.desc())
        .offset(skip)
        .limit(limit)
    )
    communities = list(db.scalars(stmt).all())
    community_ids = [c.id for c in communities]

    owners = _fetch_owners(db, list({c.fk_owner_id for c in communities}))
    counts = _fetch_post_counts(db, community_ids)

    return [
        _format_community(c, owners[c.fk_owner_id], counts.get(c.id, 0))
        for c in communities
    ]


def get_community_by_id(db: Session, community_id: int) -> CommunityDict:
    community = db.scalar(
        select(Community)
        .where(Community.id == community_id)
    )
    if not community:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Community not found.",
        )

    owners = _fetch_owners(db, [community.fk_owner_id])
    counts = _fetch_post_counts(db, [community.id])
    return _format_community(
        community, owners[community.fk_owner_id], counts.get(community.id, 0)
    )


def update_community(
    db: Session, *,
    community_id: int, current_user_id: int,
    name: str | None, description: str | None, image: str | None,
) -> CommunityDict:
    if name is None and description is None and image is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="At least one field must be provided to update.",
        )

    community = db.scalar(select(Community).where(Community.id == community_id))
    if not community:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Community not found.",
        )

    if community.fk_owner_id != current_user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only edit communities you own.",
        )

    if name is not None and name != community.name:
        taken = db.scalar(select(Community.id).where(Community.name == name))
        if taken:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A community with this name already exists.",
            )
        community.name = name

    if description is not None:
        community.description = description

    if image is not None:
        community.image = image or "something"

    db.commit()
    db.refresh(community)

    owners = _fetch_owners(db, [community.fk_owner_id])
    counts = _fetch_post_counts(db, [community.id])
    return _format_community(
        community, owners[community.fk_owner_id], counts.get(community.id, 0)
    )


def delete_community(
    db: Session, *, community_id: int, current_user_id: int
) -> None:
    community = db.scalar(select(Community).where(Community.id == community_id))
    if not community:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Community not found.",
        )

    if community.fk_owner_id != current_user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only delete communities you own.",
        )

    ugc_ids = list(
        db.scalars(
            select(DiscussionPost.fk_ugc_id).where(
                DiscussionPost.fk_community_id == community_id
            )
        ).all()
    )
    if ugc_ids:
        db.execute(
            delete(DiscussionPost).where(DiscussionPost.fk_community_id == community_id)
        )
        db.execute(delete(Ugc).where(Ugc.id.in_(ugc_ids)))

    db.delete(community)
    db.commit()