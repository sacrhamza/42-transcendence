from typing import Annotated

from crud.community_crud import (
    create_community,
    delete_community,
    get_communities,
    get_community_by_id,
    get_community_members,
    get_created_communities,
    get_popular_communities,
    get_subscribed_communities,
    join_community,
    leave_community,
    update_community,
)
from dependencies import CurrentUserId
from fastapi import APIRouter, Depends, Query, status
from i18n import RequestLang, translate_message
from schemas.community_schema import (
    CommunityCreate,
    CommunityMemberResponse,
    CommunityResponse,
    CommunityUpdate,
)
from sqlalchemy.orm import Session

from database import get_db

router = APIRouter(prefix="/api/communities", tags=["Communities"])


@router.post(
    "",
    response_model=CommunityResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_community_endpoint(
    payload: CommunityCreate,
    current_user_id: CurrentUserId,
    db: Annotated[Session, Depends(get_db)],
):
    return create_community(
        db,
        owner_id=current_user_id,
        name=payload.name,
        description=payload.description,
        image=payload.image,
    )


@router.get("", response_model=list[CommunityResponse])
def list_communities_endpoint(
    current_user_id: CurrentUserId,
    db: Annotated[Session, Depends(get_db)],
    skip: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    search: str | None = None,
):
    return get_communities(
        db,
        current_user_id=current_user_id,
        skip=skip,
        limit=limit,
        search=search,
    )


@router.get("/created", response_model=list[CommunityResponse])
def list_created_communities_endpoint(
    current_user_id: CurrentUserId,
    db: Annotated[Session, Depends(get_db)],
    skip: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
):
    return get_created_communities(
        db,
        current_user_id=current_user_id,
        skip=skip,
        limit=limit,
    )


@router.get("/subscribed", response_model=list[CommunityResponse])
def list_subscribed_communities_endpoint(
    current_user_id: CurrentUserId,
    db: Annotated[Session, Depends(get_db)],
    skip: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
):
    return get_subscribed_communities(
        db,
        current_user_id=current_user_id,
        skip=skip,
        limit=limit,
    )


@router.get("/popular", response_model=list[CommunityResponse])
def list_popular_communities_endpoint(
    current_user_id: CurrentUserId,
    db: Annotated[Session, Depends(get_db)],
    skip: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
):
    return get_popular_communities(
        db,
        current_user_id=current_user_id,
        skip=skip,
        limit=limit,
    )


@router.get("/{community_id}", response_model=CommunityResponse)
def get_community_endpoint(
    community_id: int,
    current_user_id: CurrentUserId,
    db: Annotated[Session, Depends(get_db)],
):
    return get_community_by_id(
        db,
        community_id=community_id,
        current_user_id=current_user_id,
    )


@router.patch("/{community_id}", response_model=CommunityResponse)
def update_community_endpoint(
    community_id: int,
    payload: CommunityUpdate,
    current_user_id: CurrentUserId,
    db: Annotated[Session, Depends(get_db)],
):
    return update_community(
        db,
        community_id=community_id,
        current_user_id=current_user_id,
        name=payload.name,
        description=payload.description,
        image=payload.image,
    )


@router.delete("/{community_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_community_endpoint(
    community_id: int,
    current_user_id: CurrentUserId,
    db: Annotated[Session, Depends(get_db)],
):
    delete_community(
        db,
        community_id=community_id,
        current_user_id=current_user_id,
    )


@router.post("/{community_id}/join", status_code=status.HTTP_201_CREATED)
def join_community_endpoint(
    community_id: int,
    current_user_id: CurrentUserId,
    lang: RequestLang,
    db: Annotated[Session, Depends(get_db)],
):
    join_community(db, community_id=community_id, user_id=current_user_id)
    return {"message": translate_message("Joined community", lang)}


@router.delete("/{community_id}/leave", status_code=status.HTTP_204_NO_CONTENT)
def leave_community_endpoint(
    community_id: int,
    current_user_id: CurrentUserId,
    db: Annotated[Session, Depends(get_db)],
):
    leave_community(db, community_id=community_id, user_id=current_user_id)


@router.get(
    "/{community_id}/members",
    response_model=list[CommunityMemberResponse],
)
def list_community_members_endpoint(
    community_id: int,
    current_user_id: CurrentUserId,
    db: Annotated[Session, Depends(get_db)],
    skip: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
):
    return get_community_members(
        db,
        community_id=community_id,
        current_user_id=current_user_id,
        skip=skip,
        limit=limit,
    )
