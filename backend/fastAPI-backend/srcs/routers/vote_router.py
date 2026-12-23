from typing import Annotated

from crud.vote_crud import cast_vote, remove_vote
from dependencies import CurrentUserId
from fastapi import APIRouter, Depends
from schemas.vote_schema import VoteRequest, VoteSummaryResponse
from sqlalchemy.orm import Session

from database import get_db

router = APIRouter(prefix="/api/ugc", tags=["Votes"])


@router.put("/{ugc_id}/vote", response_model=VoteSummaryResponse)
def vote_endpoint(
    ugc_id: int,
    payload: VoteRequest,
    current_user_id: CurrentUserId,
    db: Annotated[Session, Depends(get_db)],
):
    return cast_vote(
        db,
        ugc_id=ugc_id,
        user_id=current_user_id,
        up=payload.up,
    )


@router.delete("/{ugc_id}/vote", response_model=VoteSummaryResponse)
def unvote_endpoint(
    ugc_id: int,
    current_user_id: CurrentUserId,
    db: Annotated[Session, Depends(get_db)],
):
    return remove_vote(
        db,
        ugc_id=ugc_id,
        user_id=current_user_id,
    )
