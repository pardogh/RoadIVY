from datetime import date, datetime
from typing import Optional
from sqlalchemy import String, Integer, Float, Date, DateTime, BigInteger, Text, ForeignKey, func
from sqlalchemy.dialects.postgresql import ARRAY, JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship
from geoalchemy2 import Geometry, Geography
from app.db.session import Base

class ClassifiedSegmentModel(Base):
    __tablename__ = 'classified_segments'

    segment_key: Mapped[str] = mapped_column(String, primary_key=True)
    way_id: Mapped[int] = mapped_column(BigInteger, index=True)
    geom: Mapped[str] = mapped_column(Geometry(geometry_type="LINESTRING", srid=4326))
    road_type: Mapped[str] = mapped_column(String)
    surface_type: Mapped[str] = mapped_column(String)
    confidence: Mapped[float] = mapped_column(Float)
    condition_score: Mapped[float] = mapped_column(Float)
    source: Mapped[str] = mapped_column(String)
    issues: Mapped[list[str]] = mapped_column(ARRAY(Text), default=list)
    imagery_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

class UserModel(Base):
    __tablename__ = 'users'

    user_id: Mapped[str] = mapped_column(String, primary_key=True)
    name: Mapped[Optional[str]] = mapped_column(String)
    surname: Mapped[Optional[str]] = mapped_column(String)
    date_of_birth: Mapped[Optional[date]] = mapped_column(Date)
    email: Mapped[str] = mapped_column(String, nullable=False, unique=True, index=True)
    hashed_password: Mapped[str] = mapped_column(String, nullable=False)
    nickname: Mapped[Optional[str]] = mapped_column(String)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    routes: Mapped[list["SavedRouteModel"]] = relationship("SavedRouteModel", back_populates="user", cascade="all, delete-orphan")

class SavedRouteModel(Base):
    __tablename__ = 'saved_routes'

    route_key: Mapped[str] = mapped_column(String, primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.user_id"))
    starting_point: Mapped[Optional[str]] = mapped_column(String)
    destination_point: Mapped[Optional[str]] = mapped_column(String)
    title: Mapped[Optional[str]] = mapped_column(String)
    duration: Mapped[Optional[int]] = mapped_column(Integer)
    distance: Mapped[Optional[float]] = mapped_column(Float)
    polyline: Mapped[Optional[str]] = mapped_column(Text)
    quality_score: Mapped[Optional[float]] = mapped_column(Float)
    details: Mapped[Optional[dict]] = mapped_column(JSONB, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    user: Mapped["UserModel"] = relationship("UserModel", back_populates="routes")

class PoiModel(Base):
    __tablename__ = 'pois'

    poi_key: Mapped[str] = mapped_column(String, primary_key=True)
    name: Mapped[Optional[str]]
    category: Mapped[str] = mapped_column(String, index=True)
    subcategory: Mapped[Optional[str]] = mapped_column(String)
    brand: Mapped[Optional[str]] = mapped_column(String)
    opening_hours: Mapped[Optional[str]] = mapped_column(String)
    geom: Mapped[str] = mapped_column(Geography(geometry_type="POINT", srid=4326, spatial_index=True), nullable=False)
    