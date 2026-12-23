from datetime import datetime

from sqlalchemy import BigInteger, Boolean, DateTime, ForeignKey, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from database import Base


class Ugc(Base):
    __tablename__ = "ugc"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    fk_owner_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id"), nullable=False
    )
    edited: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    post_time: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    update_time: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )


class DiscussionPost(Base):
    __tablename__ = "discussion_posts"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    fk_community_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("community.id"), nullable=False
    )
    fk_ugc_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("ugc.id"), nullable=False, unique=True
    )


class Comment(Base):
    __tablename__ = "comments"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    fk_post_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("discussion_posts.id"), nullable=False
    )
    fk_ugc_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("ugc.id"), unique=True, nullable=False
    )


class Vote(Base):
    __tablename__ = "votes"

    fk_user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id"), primary_key=True
    )
    fk_ugc_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("ugc.id"), primary_key=True
    )
    up: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    vote_time: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
