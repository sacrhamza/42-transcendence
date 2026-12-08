from datetime import datetime

from database import Base
from sqlalchemy import BigInteger, Boolean, DateTime, ForeignKey, Text, func
from sqlalchemy.orm import Mapped, mapped_column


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
        BigInteger, ForeignKey("ugc.id"), nullable=False#, unique=True
    )
