from sqlalchemy import Column, Integer, String, Float, Date, DateTime, ForeignKey, Index
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.db.base import Base


class Sale(Base):
    __tablename__ = "sales"

    id = Column(Integer, primary_key=True, index=True)
    dataset_id = Column(Integer, ForeignKey("datasets.id"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)

    order_id = Column(String(100), nullable=True)
    order_date = Column(Date, nullable=True, index=True)
    product_name = Column(String(255), nullable=True, index=True)
    category = Column(String(100), nullable=True, index=True)
    quantity = Column(Float, nullable=True)
    unit_price = Column(Float, nullable=True)
    revenue = Column(Float, nullable=True)
    cost = Column(Float, nullable=True)
    profit = Column(Float, nullable=True)
    customer_id = Column(String(100), nullable=True)
    customer_name = Column(String(255), nullable=True)
    region = Column(String(100), nullable=True, index=True)
    payment_method = Column(String(100), nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())

    dataset = relationship("Dataset", back_populates="sales")
    user = relationship("User", back_populates="sales")

    __table_args__ = (
        Index("ix_sales_user_date", "user_id", "order_date"),
        Index("ix_sales_dataset_product", "dataset_id", "product_name"),
    )
