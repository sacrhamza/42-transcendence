from typing import TypedDict

from fastapi import HTTPException, status
from models.post_model import Comment, DiscussionPost, Vote
from models.user_model import User
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from crud.common import fetch_vote_counts
from crud.community_crud import require_community_member


class VoteSummaryDict(TypedDict):
    ugc_id: int
    upvotes: int
    downvotes: int
    score: int
    user_vote: bool | None


def _build_vote_summary(
    db: Session, *, ugc_id: int, user_vote: bool | None
) -> VoteSummaryDict:
    upvotes, downvotes = fetch_vote_counts(db, [ugc_id]).get(ugc_id, (0, 0))
    return {
        "ugc_id": ugc_id,
        "upvotes": upvotes,
        "downvotes": downvotes,
        "score": upvotes - downvotes,
        "user_vote": user_vote,
    }


def _require_active_user_and_ugc(
    db: Session, *, ugc_id: int, user_id: int
) -> None:
    active_user = db.scalar(
        select(User.id).where(User.id == user_id, User.deleted.is_(False))
    )
    if not active_user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authenticated user does not exist or is deactivated.",
        )

    community_id = db.scalar(
        select(DiscussionPost.fk_community_id).where(DiscussionPost.fk_ugc_id == ugc_id)
    )
    if community_id is None:
        community_id = db.scalar(
            select(DiscussionPost.fk_community_id)
            .join(Comment, Comment.fk_post_id == DiscussionPost.id)
            .where(Comment.fk_ugc_id == ugc_id)
        )
    if community_id is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Target content not found.",
        )

    require_community_member(db, community_id=community_id, user_id=user_id)


def cast_vote(
    db: Session,
    *,
    ugc_id: int,
    user_id: int,
    up: bool,
) -> VoteSummaryDict:
    _require_active_user_and_ugc(db, ugc_id=ugc_id, user_id=user_id)

    existing_vote = db.scalar(
        select(Vote).where(
            Vote.fk_user_id == user_id,
            Vote.fk_ugc_id == ugc_id,
        )
    )
    if existing_vote:
        if existing_vote.up != up:
            existing_vote.up = up
            existing_vote.vote_time = func.now()
            db.commit()
    else:
        db.add(Vote(fk_user_id=user_id, fk_ugc_id=ugc_id, up=up))
        db.commit()

    return _build_vote_summary(db, ugc_id=ugc_id, user_vote=up)


def remove_vote(
    db: Session,
    *,
    ugc_id: int,
    user_id: int,
) -> VoteSummaryDict:
    _require_active_user_and_ugc(db, ugc_id=ugc_id, user_id=user_id)

    existing_vote = db.scalar(
        select(Vote).where(
            Vote.fk_user_id == user_id,
            Vote.fk_ugc_id == ugc_id,
        )
    )
    if not existing_vote:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Vote not found.",
        )

    db.delete(existing_vote)
    db.commit()

    return _build_vote_summary(db, ugc_id=ugc_id, user_vote=None)
