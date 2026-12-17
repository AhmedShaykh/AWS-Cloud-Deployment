from sqlalchemy import Boolean, Column, String;
from src.database import Base;
import uuid;

class Task(Base):

    __tablename__ = "tasks";

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()));

    task = Column(String, nullable=False);

    complete = Column(Boolean, nullable=False, default=False);