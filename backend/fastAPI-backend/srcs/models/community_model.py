from datetime import date

from database import Base
from sqlalchemy import BigInteger, Date, ForeignKey, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column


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
