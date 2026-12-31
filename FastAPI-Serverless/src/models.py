from sqlalchemy import Boolean, Column, ForeignKey, String;
from src.database import Base;
import uuid;

class User(Base):

    __tablename__ = "users";

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()));

    fullname = Column(String, nullable=False);

    email = Column(String, unique=True, index=True, nullable=False);

    password = Column(String, nullable=False);

class Task(Base):

    __tablename__ = "tasks";

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()));

    userId = Column(String(36), ForeignKey("users.id"), index=True, nullable=False);

    task = Column(String, nullable=False);

    complete = Column(Boolean, nullable=False, default=False);