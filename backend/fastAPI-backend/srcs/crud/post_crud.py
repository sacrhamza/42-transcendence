from datetime import datetime
from typing import TypedDict

from crud.common import OwnerDict, fetch_owners, fetch_vote_counts
from crud.community_crud import require_community_member
from fastapi import HTTPException, status
from models.community_model import Community
from models.post_model import Comment, DiscussionPost, Ugc, Vote
from models.user_model import User
from sqlalchemy import delete, or_, select
from sqlalchemy.orm import Session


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
    author: OwnerDict


def _format_post(
    post: DiscussionPost,
    ugc: Ugc,
    community_name: str,
    author: OwnerDict,
    upvotes: int = 0,
    downvotes: int = 0,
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
        "author": author,
    }


def _format_single_post(
    db: Session,
    post: DiscussionPost,
    ugc: Ugc,
    community_name: str,
) -> PostDict:
    authors = fetch_owners(db, [ugc.fk_owner_id])
    upvotes, downvotes = fetch_vote_counts(db, [ugc.id]).get(ugc.id, (0, 0))
    return _format_post(
        post,
        ugc,
        community_name,
        authors[ugc.fk_owner_id],
        upvotes=upvotes,
        downvotes=downvotes,
    )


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
    skip: int = 0,
    limit: int = 20,
    search: str | None = None,
) -> list[PostDict]:
    community_name = db.scalar(
        select(Community.community_name).where(Community.id == community_id)
    )
    if not community_name:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Community not found.",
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
    rows = db.execute(stmt).all()

    authors = fetch_owners(db, list({ugc.fk_owner_id for _, ugc in rows}))
    vote_counts = fetch_vote_counts(db, [ugc.id for _, ugc in rows])
    return [
        _format_post(
            post,
            ugc,
            community_name,
            authors[ugc.fk_owner_id],
            *vote_counts.get(ugc.id, (0, 0)),
        )
        for post, ugc in rows
    ]


def get_post_by_id(db: Session, post_id: int) -> PostDict:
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
    return _format_single_post(db, post, ugc, community_name)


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

    return _format_single_post(db, post, ugc, community_name)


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
