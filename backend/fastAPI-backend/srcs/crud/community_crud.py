from datetime import date, datetime
from typing import TypedDict

from crud.common import (
    OwnerDict,
    delete_community_image_by_url,
    fetch_owners,
    fetch_user_memberships,
    parse_community_image_data_uri,
    save_community_image,
)
from fastapi import HTTPException, status
from models.community_model import Community, CommunityMember
from models.post_model import Comment, DiscussionPost, Ugc, Vote
from models.user_model import User
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session


class CommunityDict(TypedDict):
    id: int
    name: str
    description: str
    image: str
    creation_date: date
    post_count: int
    member_count: int
    is_member: bool
    owner: OwnerDict


class CommunityMemberDict(TypedDict):
    user: OwnerDict
    members_since: datetime


def _fetch_post_counts(db: Session, community_ids: list[int]) -> dict[int, int]:
    if not community_ids:
        return {}

    stmt = (
        select(DiscussionPost.fk_community_id, func.count(DiscussionPost.id))
        .where(DiscussionPost.fk_community_id.in_(community_ids))
        .group_by(DiscussionPost.fk_community_id)
    )
    return {community_id: count for community_id, count in db.execute(stmt).all()}


def _fetch_member_counts(db: Session, community_ids: list[int]) -> dict[int, int]:
    if not community_ids:
        return {}

    stmt = (
        select(CommunityMember.fk_community_id, func.count(CommunityMember.fk_user_id))
        .where(CommunityMember.fk_community_id.in_(community_ids))
        .group_by(CommunityMember.fk_community_id)
    )
    return {community_id: count for community_id, count in db.execute(stmt).all()}


def _format_community(
    community: Community,
    owner: OwnerDict,
    post_count: int,
    member_count: int,
    is_member: bool,
) -> CommunityDict:
    return {
        "id": community.id,
        "name": community.community_name,
        "description": community.description,
        "image": community.image,
        "creation_date": community.creation_date,
        "post_count": post_count,
        "member_count": member_count,
        "is_member": is_member,
        "owner": owner,
    }


def _format_communities_page(
    db: Session, communities: list[Community], *, current_user_id: int
) -> list[CommunityDict]:
    if not communities:
        return []

    community_ids = [c.id for c in communities]
    owners = fetch_owners(db, list({c.fk_owner_id for c in communities}))
    post_counts = _fetch_post_counts(db, community_ids)
    member_counts = _fetch_member_counts(db, community_ids)
    member_ids = fetch_user_memberships(db, current_user_id, community_ids)

    return [
        _format_community(
            c,
            owners[c.fk_owner_id],
            post_counts.get(c.id, 0),
            member_counts.get(c.id, 0),
            c.id in member_ids,
        )
        for c in communities
    ]


def _format_single_community(
    db: Session, community: Community, *, current_user_id: int
) -> CommunityDict:
    return _format_communities_page(
        db, [community], current_user_id=current_user_id
    )[0]


def _is_data_uri(image: str) -> bool:
    return image.lower().startswith("data:")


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

    parsed_image = (
        parse_community_image_data_uri(image) if _is_data_uri(image) else None
    )

    existing = db.scalar(select(Community.id).where(Community.community_name == name))
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A community with this name already exists.",
        )

    new_community = Community(
        community_name=name,
        fk_owner_id=owner_id,
        description=description,
        image="something" if parsed_image else (image or "something"),
    )
    db.add(new_community)
    db.flush()
    db.add(CommunityMember(fk_community_id=new_community.id, fk_user_id=owner_id))

    saved_image_url: str | None = None
    if parsed_image:
        ext, raw_bytes = parsed_image
        saved_image_url = save_community_image(
            community_id=new_community.id, ext=ext, data=raw_bytes
        )
        new_community.image = saved_image_url

    try:
        db.commit()
    except Exception:
        db.rollback()
        delete_community_image_by_url(saved_image_url)
        raise

    db.refresh(new_community)

    owners = fetch_owners(db, [owner_id])
    return _format_community(
        new_community, owners[owner_id], post_count=0, member_count=1, is_member=True
    )


def get_communities(
    db: Session,
    *,
    current_user_id: int,
    skip: int = 0,
    limit: int = 20,
    search: str | None = None,
) -> list[CommunityDict]:
    stmt = select(Community)
    
    sys.exit(20)
    print(f'something chi7aja {search}');
    if search and search.strip():
        stmt = stmt.where(
            Community.community_name.icontains(search.strip(), autoescape=True)
        )

    stmt = (
        stmt.order_by(Community.creation_date.desc(), Community.id.desc())
        .offset(skip)
        .limit(limit)
    )
    communities = list(db.scalars(stmt).all())
    return _format_communities_page(db, communities, current_user_id=current_user_id)


def get_created_communities(
    db: Session,
    *,
    current_user_id: int,
    skip: int = 0,
    limit: int = 20,
) -> list[CommunityDict]:
    stmt = (
        select(Community)
        .where(Community.fk_owner_id == current_user_id)
        .order_by(Community.creation_date.desc(), Community.id.desc())
        .offset(skip)
        .limit(limit)
    )
    communities = list(db.scalars(stmt).all())
    return _format_communities_page(db, communities, current_user_id=current_user_id)


def get_subscribed_communities(
    db: Session,
    *,
    current_user_id: int,
    skip: int = 0,
    limit: int = 20,
) -> list[CommunityDict]:
    stmt = (
        select(Community)
        .join(CommunityMember, CommunityMember.fk_community_id == Community.id)
        .where(CommunityMember.fk_user_id == current_user_id)
        .order_by(CommunityMember.members_since.desc(), Community.id.desc())
        .offset(skip)
        .limit(limit)
    )
    communities = list(db.scalars(stmt).all())
    return _format_communities_page(db, communities, current_user_id=current_user_id)


def get_popular_communities(
    db: Session,
    *,
    current_user_id: int,
    skip: int = 0,
    limit: int = 20,
) -> list[CommunityDict]:
    member_count_sub = (
        select(
            CommunityMember.fk_community_id.label("cid"),
            func.count(CommunityMember.fk_user_id).label("mc"),
        )
        .group_by(CommunityMember.fk_community_id)
        .subquery()
    )
    post_count_sub = (
        select(
            DiscussionPost.fk_community_id.label("cid"),
            func.count(DiscussionPost.id).label("pc"),
        )
        .group_by(DiscussionPost.fk_community_id)
        .subquery()
    )
    stmt = (
        select(Community)
        .outerjoin(member_count_sub, member_count_sub.c.cid == Community.id)
        .outerjoin(post_count_sub, post_count_sub.c.cid == Community.id)
        .order_by(
            func.coalesce(member_count_sub.c.mc, 0).desc(),
            func.coalesce(post_count_sub.c.pc, 0).desc(),
            Community.id.desc(),
        )
        .offset(skip)
        .limit(limit)
    )
    communities = list(db.scalars(stmt).all())
    return _format_communities_page(db, communities, current_user_id=current_user_id)


def get_community_by_id(
    db: Session, *, community_id: int, current_user_id: int
) -> CommunityDict:
    community = db.scalar(select(Community).where(Community.id == community_id))
    if not community:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Community not found.",
        )

    return _format_single_community(db, community, current_user_id=current_user_id)


def update_community(
    db: Session,
    *,
    community_id: int,
    current_user_id: int,
    name: str | None,
    description: str | None,
    image: str | None,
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

    parsed_image = (
        parse_community_image_data_uri(image)
        if image is not None and _is_data_uri(image)
        else None
    )

    if name is not None and name != community.community_name:
        taken = db.scalar(select(Community.id).where(Community.community_name == name))
        if taken:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A community with this name already exists.",
            )
        community.community_name = name

    if description is not None:
        community.description = description

    old_image = community.image
    new_saved_image_url: str | None = None
    if image is not None:
        if parsed_image:
            ext, raw_bytes = parsed_image
            new_saved_image_url = save_community_image(
                community_id=community.id, ext=ext, data=raw_bytes
            )
            community.image = new_saved_image_url
        else:
            community.image = image or "something"

    try:
        db.commit()
    except Exception:
        db.rollback()
        if new_saved_image_url and new_saved_image_url != old_image:
            delete_community_image_by_url(new_saved_image_url)
        raise

    if image is not None and old_image != community.image:
        delete_community_image_by_url(old_image)

    db.refresh(community)

    return _format_single_community(db, community, current_user_id=current_user_id)


def require_community_member(
    db: Session, *, community_id: int, user_id: int
) -> str:
    community_name = db.scalar(
        select(Community.community_name).where(Community.id == community_id)
    )
    if not community_name:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Community not found.",
        )

    member = db.scalar(
        select(CommunityMember.fk_user_id).where(
            CommunityMember.fk_community_id == community_id,
            CommunityMember.fk_user_id == user_id,
        )
    )
    if member is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You must be a member of this community.",
        )
    return community_name


def join_community(
    db: Session, *, community_id: int, user_id: int
) -> None:
    active_user = db.scalar(
        select(User.id).where(User.id == user_id, User.deleted.is_(False))
    )
    if not active_user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authenticated user does not exist or is deactivated.",
        )

    exists = db.scalar(select(Community.id).where(Community.id == community_id))
    if not exists:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Community not found.",
        )

    existing_member = db.scalar(
        select(CommunityMember.fk_user_id).where(
            CommunityMember.fk_community_id == community_id,
            CommunityMember.fk_user_id == user_id,
        )
    )
    if existing_member is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You are already a member of this community.",
        )

    db.add(CommunityMember(fk_community_id=community_id, fk_user_id=user_id))
    db.commit()


def leave_community(
    db: Session, *, community_id: int, user_id: int
) -> None:
    owner_id = db.scalar(
        select(Community.fk_owner_id).where(Community.id == community_id)
    )
    if owner_id is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Community not found.",
        )

    if owner_id == user_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Community owner cannot leave their own community.",
        )

    membership = db.scalar(
        select(CommunityMember).where(
            CommunityMember.fk_community_id == community_id,
            CommunityMember.fk_user_id == user_id,
        )
    )
    if not membership:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="You are not a member of this community.",
        )

    db.delete(membership)
    db.commit()


def get_community_members(
    db: Session,
    *,
    community_id: int,
    current_user_id: int,
    skip: int = 0,
    limit: int = 20,
) -> list[CommunityMemberDict]:
    require_community_member(db, community_id=community_id, user_id=current_user_id)

    members = list(
        db.scalars(
            select(CommunityMember)
            .where(CommunityMember.fk_community_id == community_id)
            .order_by(CommunityMember.members_since.asc(), CommunityMember.fk_user_id.asc())
            .offset(skip)
            .limit(limit)
        ).all()
    )
    owners = fetch_owners(db, [m.fk_user_id for m in members])
    return [
        {"user": owners[m.fk_user_id], "members_since": m.members_since}
        for m in members
        if m.fk_user_id in owners
    ]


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

    image_url = community.image
    post_rows = db.execute(
        select(DiscussionPost.id, DiscussionPost.fk_ugc_id).where(
            DiscussionPost.fk_community_id == community_id
        )
    ).all()
    post_ids = [post_id for post_id, _ in post_rows]
    post_ugc_ids = [ugc_id for _, ugc_id in post_rows]

    if post_ids:
        comment_ugc_ids = list(
            db.scalars(
                select(Comment.fk_ugc_id).where(Comment.fk_post_id.in_(post_ids))
            ).all()
        )
        all_ugc_ids = [*post_ugc_ids, *comment_ugc_ids]

        db.execute(delete(Vote).where(Vote.fk_ugc_id.in_(all_ugc_ids)))
        if comment_ugc_ids:
            db.execute(delete(Comment).where(Comment.fk_post_id.in_(post_ids)))
        db.execute(
            delete(DiscussionPost).where(DiscussionPost.fk_community_id == community_id)
        )
        db.execute(delete(Ugc).where(Ugc.id.in_(all_ugc_ids)))

    db.execute(
        delete(CommunityMember).where(CommunityMember.fk_community_id == community_id)
    )
    db.delete(community)
    db.commit()
    delete_community_image_by_url(image_url)
