from typing import Annotated

from crud.comment_crud import (
    create_comment,
    delete_comment,
    get_post_comments,
    update_comment,
)
from dependencies import CurrentUserId
from fastapi import APIRouter, Depends, Query, status
from schemas.comment_schema import (
    CommentCreate,
    CommentResponse,
    CommentUpdate,
)
from sqlalchemy.orm import Session

from database import get_db

router = APIRouter(prefix="/api", tags=["Comments"])


@router.post(
    "/posts/{post_id}/comments",
    response_model=CommentResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_comment_endpoint(
    post_id: int,
    payload: CommentCreate,
    current_user_id: CurrentUserId,
    db: Annotated[Session, Depends(get_db)],
):
    return create_comment(
        db,
        post_id=post_id,
        owner_id=current_user_id,
        body=payload.body,
    )


@router.get(
    "/posts/{post_id}/comments",
    response_model=list[CommentResponse],
)
def list_post_comments_endpoint(
    post_id: int,
    current_user_id: CurrentUserId,
    db: Annotated[Session, Depends(get_db)],
    skip: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
):
    return get_post_comments(
        db,
        post_id=post_id,
        current_user_id=current_user_id,
        skip=skip,
        limit=limit,
    )


@router.patch("/comments/{comment_id}", response_model=CommentResponse)
def update_comment_endpoint(
    comment_id: int,
    payload: CommentUpdate,
    current_user_id: CurrentUserId,
    db: Annotated[Session, Depends(get_db)],
):
    return update_comment(
        db,
        comment_id=comment_id,
        current_user_id=current_user_id,
        body=payload.body,
    )


@router.delete("/comments/{comment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_comment_endpoint(
    comment_id: int,
    current_user_id: CurrentUserId,
    db: Annotated[Session, Depends(get_db)],
):
    delete_comment(
        db,
        comment_id=comment_id,
        current_user_id=current_user_id,
    )
