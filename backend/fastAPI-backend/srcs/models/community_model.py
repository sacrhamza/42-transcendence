from datetime import date, datetime

from sqlalchemy import BigInteger, Date, DateTime, ForeignKey, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from database import Base


class Community(Base):
    __tablename__ = "community"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    community_name: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    fk_owner_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id"), nullable=False
    )
    creation_date: Mapped[date] = mapped_column(
        Date, server_default=func.current_date(), nullable=False,
    )
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    image: Mapped[str] = mapped_column(String(256), nullable=False, default="something")


class CommunityMember(Base):
    __tablename__ = "community_members"

    members_since: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    fk_community_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("community.id"), primary_key=True
    )
    fk_user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id"), primary_key=True
    )
