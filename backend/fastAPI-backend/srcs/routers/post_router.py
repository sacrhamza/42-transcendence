from typing import Annotated

from crud.post_crud import (
    create_discussion_post,
    delete_discussion_post,
    get_community_posts,
    get_latest_posts,
    get_post_by_id,
    update_discussion_post,
)
from dependencies import CurrentUserId
from fastapi import APIRouter, Depends, Query, status
from schemas.post_schema import (
    DiscussionPostCreate,
    DiscussionPostResponse,
    DiscussionPostUpdate,
)
from sqlalchemy.orm import Session

from database import get_db

router = APIRouter(prefix="/api", tags=["Posts"])


@router.post(
    "/communities/{community_id}/posts",
    response_model=DiscussionPostResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_post_endpoint(
    community_id: int,
    payload: DiscussionPostCreate,
    current_user_id: CurrentUserId,
    db: Annotated[Session, Depends(get_db)],
):
    return create_discussion_post(
        db,
        community_id=community_id,
        owner_id=current_user_id,
        title=payload.title,
        body=payload.body,
    )


@router.get(
    "/communities/{community_id}/posts",
    response_model=list[DiscussionPostResponse],
)
def list_community_posts_endpoint(
    community_id: int,
    current_user_id: CurrentUserId,
    db: Annotated[Session, Depends(get_db)],
    skip: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    search: str | None = None,
):
    return get_community_posts(
        db,
        community_id=community_id,
        current_user_id=current_user_id,
        skip=skip,
        limit=limit,
        search=search,
    )


@router.get("/posts/latest", response_model=list[DiscussionPostResponse])
def list_latest_posts_endpoint(
    current_user_id: CurrentUserId,
    db: Annotated[Session, Depends(get_db)],
    skip: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    search: str | None = None,
):
    return get_latest_posts(
        db,
        current_user_id=current_user_id,
        skip=skip,
        limit=limit,
        search=search,
    )


@router.get("/posts/{post_id}", response_model=DiscussionPostResponse)
def get_post_endpoint(
    post_id: int,
    current_user_id: CurrentUserId,
    db: Annotated[Session, Depends(get_db)],
):
    return get_post_by_id(
        db,
        post_id=post_id,
        current_user_id=current_user_id,
    )


@router.patch("/posts/{post_id}", response_model=DiscussionPostResponse)
def update_post_endpoint(
    post_id: int,
    payload: DiscussionPostUpdate,
    current_user_id: CurrentUserId,
    db: Annotated[Session, Depends(get_db)],
):
    return update_discussion_post(
        db,
        post_id=post_id,
        current_user_id=current_user_id,
        title=payload.title,
        body=payload.body,
    )


@router.delete("/posts/{post_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_post_endpoint(
    post_id: int,
    current_user_id: CurrentUserId,
    db: Annotated[Session, Depends(get_db)],
):
    delete_discussion_post(
        db,
        post_id=post_id,
        current_user_id=current_user_id,
    )
