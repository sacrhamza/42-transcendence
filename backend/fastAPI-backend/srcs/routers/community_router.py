from typing import Annotated

from crud.community_crud import (
    create_community,
    delete_community,
    get_communities,
    get_community_by_id,
    update_community,
)
from database import get_db
from dependencies import CurrentUserId
from fastapi import APIRouter, Depends, Query, status
from schemas.community_schema import (
    CommunityCreate,
    CommunityResponse,
    CommunityUpdate,
)
from sqlalchemy.orm import Session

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
    db: Annotated[Session, Depends(get_db)],
    skip: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    search: str | None = None,
):
    return get_communities(db, skip=skip, limit=limit, search=search)


@router.get("/{community_id}", response_model=CommunityResponse)
def get_community_endpoint(
    community_id: int,
    db: Annotated[Session, Depends(get_db)],
):
    return get_community_by_id(db, community_id)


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
