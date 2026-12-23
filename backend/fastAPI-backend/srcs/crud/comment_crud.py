from datetime import datetime
from typing import TypedDict

from fastapi import HTTPException, status
from models.post_model import Comment, DiscussionPost, Ugc, Vote
from models.user_model import User
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from crud.common import OwnerDict, fetch_owners, fetch_user_votes, fetch_vote_counts
from crud.community_crud import require_community_member


class CommentDict(TypedDict):
    id: int
    ugc_id: int
    post_id: int
    body: str
    edited: bool
    post_time: datetime
    update_time: datetime
    upvotes: int
    downvotes: int
    score: int
    user_vote: bool | None
    author: OwnerDict


def _format_comment(
    comment: Comment,
    ugc: Ugc,
    author: OwnerDict,
    upvotes: int = 0,
    downvotes: int = 0,
    user_vote: bool | None = None,
) -> CommentDict:
    return {
        "id": comment.id,
        "ugc_id": ugc.id,
        "post_id": comment.fk_post_id,
        "body": ugc.body,
        "edited": ugc.edited,
        "post_time": ugc.post_time,
        "update_time": ugc.update_time,
        "upvotes": upvotes,
        "downvotes": downvotes,
        "score": upvotes - downvotes,
        "user_vote": user_vote,
        "author": author,
    }


def create_comment(
    db: Session,
    *,
    post_id: int,
    owner_id: int,
    body: str,
) -> CommentDict:
    active_user = db.scalar(
        select(User.id).where(User.id == owner_id, User.deleted.is_(False))
    )
    if not active_user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authenticated user does not exist or is deactivated.",
        )

    community_id = db.scalar(
        select(DiscussionPost.fk_community_id).where(DiscussionPost.id == post_id)
    )
    if community_id is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Post not found.",
        )

    require_community_member(db, community_id=community_id, user_id=owner_id)

    new_ugc = Ugc(body=body, fk_owner_id=owner_id, edited=False)
    db.add(new_ugc)
    db.flush()

    new_comment = Comment(
        fk_post_id=post_id,
        fk_ugc_id=new_ugc.id,
    )
    db.add(new_comment)
    db.commit()
    db.refresh(new_ugc)
    db.refresh(new_comment)

    authors = fetch_owners(db, [owner_id])
    return _format_comment(new_comment, new_ugc, authors[owner_id])


def get_post_comments(
    db: Session,
    *,
    post_id: int,
    current_user_id: int,
    skip: int = 0,
    limit: int = 20,
) -> list[CommentDict]:
    community_id = db.scalar(
        select(DiscussionPost.fk_community_id).where(DiscussionPost.id == post_id)
    )
    if community_id is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Post not found.",
        )

    require_community_member(db, community_id=community_id, user_id=current_user_id)

    rows = db.execute(
        select(Comment, Ugc)
        .join(Ugc, Comment.fk_ugc_id == Ugc.id)
        .where(Comment.fk_post_id == post_id)
        .order_by(Ugc.post_time.asc(), Comment.id.asc())
        .offset(skip)
        .limit(limit)
    ).all()

    ugc_ids = [ugc.id for _, ugc in rows]
    authors = fetch_owners(db, list({ugc.fk_owner_id for _, ugc in rows}))
    vote_counts = fetch_vote_counts(db, ugc_ids)
    user_votes = fetch_user_votes(db, current_user_id, ugc_ids)
    return [
        _format_comment(
            comment,
            ugc,
            authors[ugc.fk_owner_id],
            *vote_counts.get(ugc.id, (0, 0)),
            user_vote=user_votes.get(ugc.id),
        )
        for comment, ugc in rows
    ]


def update_comment(
    db: Session,
    *,
    comment_id: int,
    current_user_id: int,
    body: str,
) -> CommentDict:
    row = db.execute(
        select(Comment, Ugc)
        .join(Ugc, Comment.fk_ugc_id == Ugc.id)
        .where(Comment.id == comment_id)
    ).first()
    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Comment not found.",
        )

    comment, ugc = row
    if ugc.fk_owner_id != current_user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only edit your own comments.",
        )

    ugc.body = body
    ugc.edited = True

    db.commit()
    db.refresh(comment)
    db.refresh(ugc)

    authors = fetch_owners(db, [ugc.fk_owner_id])
    upvotes, downvotes = fetch_vote_counts(db, [ugc.id]).get(ugc.id, (0, 0))
    user_vote = fetch_user_votes(db, current_user_id, [ugc.id]).get(ugc.id)
    return _format_comment(
        comment,
        ugc,
        authors[ugc.fk_owner_id],
        upvotes=upvotes,
        downvotes=downvotes,
        user_vote=user_vote,
    )


def delete_comment(
    db: Session,
    *,
    comment_id: int,
    current_user_id: int,
) -> None:
    row = db.execute(
        select(Comment, Ugc)
        .join(Ugc, Comment.fk_ugc_id == Ugc.id)
        .where(Comment.id == comment_id)
    ).first()
    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Comment not found.",
        )

    comment, ugc = row
    if ugc.fk_owner_id != current_user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only delete your own comments.",
        )

    db.execute(delete(Vote).where(Vote.fk_ugc_id == ugc.id))
    db.execute(delete(Comment).where(Comment.id == comment.id))
    db.execute(delete(Ugc).where(Ugc.id == ugc.id))
    db.commit()
