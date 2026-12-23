from datetime import datetime
from typing import TypedDict

from fastapi import HTTPException, status
from models.community_model import Community, CommunityMember
from models.post_model import Comment, DiscussionPost, Ugc, Vote
from models.user_model import User
from sqlalchemy import delete, func, or_, select
from sqlalchemy.orm import Session

from crud.common import OwnerDict, fetch_owners, fetch_user_votes, fetch_vote_counts
from crud.community_crud import require_community_member


class PostDict(TypedDict):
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
    comment_count: int
    user_vote: bool | None
    author: OwnerDict


def _fetch_comment_counts(db: Session, post_ids: list[int]) -> dict[int, int]:
    """Return total comment counts keyed by discussion post ID."""
    if not post_ids:
        return {}

    stmt = (
        select(Comment.fk_post_id, func.count(Comment.id))
        .where(Comment.fk_post_id.in_(post_ids))
        .group_by(Comment.fk_post_id)
    )
    return {post_id: int(count) for post_id, count in db.execute(stmt).all()}


def _format_post(
    post: DiscussionPost,
    ugc: Ugc,
    community_name: str,
    author: OwnerDict,
    upvotes: int = 0,
    downvotes: int = 0,
    comment_count: int = 0,
    user_vote: bool | None = None,
) -> PostDict:
    return {
        "id": post.id,
        "ugc_id": ugc.id,
        "community_id": post.fk_community_id,
        "community_name": community_name,
        "title": post.title,
        "body": ugc.body,
        "edited": ugc.edited,
        "post_time": ugc.post_time,
        "update_time": ugc.update_time,
        "upvotes": upvotes,
        "downvotes": downvotes,
        "score": upvotes - downvotes,
        "comment_count": comment_count,
        "user_vote": user_vote,
        "author": author,
    }


def _format_posts_page(
    db: Session,
    rows: list[tuple[DiscussionPost, Ugc, str]],
    *,
    current_user_id: int,
) -> list[PostDict]:
    if not rows:
        return []

    post_ids = [post.id for post, _, _ in rows]
    ugc_ids = [ugc.id for _, ugc, _ in rows]
    authors = fetch_owners(db, list({ugc.fk_owner_id for _, ugc, _ in rows}))
    vote_counts = fetch_vote_counts(db, ugc_ids)
    comment_counts = _fetch_comment_counts(db, post_ids)
    user_votes = fetch_user_votes(db, current_user_id, ugc_ids)
    return [
        _format_post(
            post,
            ugc,
            community_name,
            authors[ugc.fk_owner_id],
            *vote_counts.get(ugc.id, (0, 0)),
            comment_count=comment_counts.get(post.id, 0),
            user_vote=user_votes.get(ugc.id),
        )
        for post, ugc, community_name in rows
    ]


def create_discussion_post(
    db: Session,
    *,
    community_id: int,
    owner_id: int,
    title: str,
    body: str,
) -> PostDict:
    active_user = db.scalar(
        select(User.id).where(User.id == owner_id, User.deleted.is_(False))
    )
    if not active_user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authenticated user does not exist or is deactivated.",
        )

    community_name = require_community_member(
        db, community_id=community_id, user_id=owner_id
    )

    new_ugc = Ugc(body=body, fk_owner_id=owner_id, edited=False)
    db.add(new_ugc)
    db.flush()

    new_post = DiscussionPost(
        title=title,
        fk_community_id=community_id,
        fk_ugc_id=new_ugc.id,
    )
    db.add(new_post)
    db.commit()
    db.refresh(new_ugc)
    db.refresh(new_post)

    authors = fetch_owners(db, [owner_id])
    return _format_post(new_post, new_ugc, community_name, authors[owner_id])


def get_community_posts(
    db: Session,
    *,
    community_id: int,
    current_user_id: int,
    skip: int = 0,
    limit: int = 20,
    search: str | None = None,
) -> list[PostDict]:
    community_name = require_community_member(
        db, community_id=community_id, user_id=current_user_id
    )

    stmt = (
        select(DiscussionPost, Ugc)
        .join(Ugc, DiscussionPost.fk_ugc_id == Ugc.id)
        .where(DiscussionPost.fk_community_id == community_id)
    )

    if search and search.strip():
        term = search.strip()
        stmt = stmt.where(
            or_(
                DiscussionPost.title.icontains(term, autoescape=True),
                Ugc.body.icontains(term, autoescape=True),
            )
        )

    stmt = (
        stmt.order_by(Ugc.post_time.desc(), DiscussionPost.id.desc())
        .offset(skip)
        .limit(limit)
    )
    rows = [(post, ugc, community_name) for post, ugc in db.execute(stmt).all()]
    return _format_posts_page(db, rows, current_user_id=current_user_id)


def get_latest_posts(
    db: Session,
    *,
    current_user_id: int,
    skip: int = 0,
    limit: int = 20,
    search: str | None = None,
) -> list[PostDict]:
    stmt = (
        select(DiscussionPost, Ugc, Community.community_name)
        .join(Ugc, DiscussionPost.fk_ugc_id == Ugc.id)
        .join(Community, DiscussionPost.fk_community_id == Community.id)
        .join(
            CommunityMember,
            CommunityMember.fk_community_id == DiscussionPost.fk_community_id,
        )
        .where(
            CommunityMember.fk_user_id == current_user_id,
            Ugc.fk_owner_id != current_user_id,
        )
    )

    if search and search.strip():
        term = search.strip()
        stmt = stmt.where(
            or_(
                DiscussionPost.title.icontains(term, autoescape=True),
                Ugc.body.icontains(term, autoescape=True),
            )
        )

    stmt = (
        stmt.order_by(Ugc.post_time.desc(), DiscussionPost.id.desc())
        .offset(skip)
        .limit(limit)
    )
    rows = list(db.execute(stmt).all())
    return _format_posts_page(db, rows, current_user_id=current_user_id)


def get_post_by_id(
    db: Session, *, post_id: int, current_user_id: int
) -> PostDict:
    row = db.execute(
        select(DiscussionPost, Ugc, Community.community_name)
        .join(Ugc, DiscussionPost.fk_ugc_id == Ugc.id)
        .join(Community, DiscussionPost.fk_community_id == Community.id)
        .where(DiscussionPost.id == post_id)
    ).first()
    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Post not found.",
        )

    post, ugc, community_name = row
    require_community_member(
        db, community_id=post.fk_community_id, user_id=current_user_id
    )
    return _format_posts_page(
        db, [(post, ugc, community_name)], current_user_id=current_user_id
    )[0]


def update_discussion_post(
    db: Session,
    *,
    post_id: int,
    current_user_id: int,
    title: str | None,
    body: str | None,
) -> PostDict:
    if title is None and body is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="At least one field must be provided to update.",
        )

    row = db.execute(
        select(DiscussionPost, Ugc, Community.community_name)
        .join(Ugc, DiscussionPost.fk_ugc_id == Ugc.id)
        .join(Community, DiscussionPost.fk_community_id == Community.id)
        .where(DiscussionPost.id == post_id)
    ).first()
    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Post not found.",
        )

    post, ugc, community_name = row
    if ugc.fk_owner_id != current_user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only edit your own posts.",
        )

    if title is not None:
        post.title = title
    if body is not None:
        ugc.body = body

    ugc.edited = True

    db.commit()
    db.refresh(post)
    db.refresh(ugc)

    return _format_posts_page(
        db, [(post, ugc, community_name)], current_user_id=current_user_id
    )[0]


def delete_discussion_post(
    db: Session, *, post_id: int, current_user_id: int
) -> None:
    row = db.execute(
        select(DiscussionPost, Ugc)
        .join(Ugc, DiscussionPost.fk_ugc_id == Ugc.id)
        .where(DiscussionPost.id == post_id)
    ).first()
    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Post not found.",
        )

    post, ugc = row
    if ugc.fk_owner_id != current_user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only delete your own posts.",
        )

    comment_ugc_ids = list(
        db.scalars(
            select(Comment.fk_ugc_id).where(Comment.fk_post_id == post.id)
        ).all()
    )
    all_ugc_ids = [ugc.id, *comment_ugc_ids]

    db.execute(delete(Vote).where(Vote.fk_ugc_id.in_(all_ugc_ids)))
    if comment_ugc_ids:
        db.execute(delete(Comment).where(Comment.fk_post_id == post.id))
    db.execute(delete(DiscussionPost).where(DiscussionPost.id == post.id))
    db.execute(delete(Ugc).where(Ugc.id.in_(all_ugc_ids)))
    db.commit()
