from datetime import datetime, timedelta, timezone;
from src.schemas import UserRegister, UserLogin;
from fastapi.responses import JSONResponse;
from sqlalchemy.exc import IntegrityError;
from fastapi import APIRouter, Depends;
from sqlalchemy.orm import Session;
from src.database import getDb;
from src.models import User;
import bcrypt;
import jwt;
import os;

router = APIRouter(tags=["Users"]);

@router.post("/register")
def register(body: UserRegister, db: Session = Depends(getDb)):

    passwordHash = bcrypt.hashpw(body.password.encode(), bcrypt.gensalt(12)).decode();

    user = User(fullname=body.fullname, email=body.email, password=passwordHash);

    try:

        db.add(user);

        db.commit();

        db.refresh(user);

    except IntegrityError:

        db.rollback();

        return JSONResponse(
            status_code=409, 
            content={ 
                "error": "Email Already Registered!" 
            });

    return JSONResponse(
        status_code=201,
        content={
            "message": "User Registered Successfully",
            "user": { 
                "id": user.id, 
                "fullname": user.fullname, 
                "email": user.email 
            }
        }
    );

@router.post("/login")
def login(body: UserLogin, db: Session = Depends(getDb)):

    user = db.query(User).filter(User.email == body.email).first();

    if not user or not bcrypt.checkpw(body.password.encode(), user.password.encode()):

        return JSONResponse(
            status_code=401, 
            content={ 
                "error": "Invalid Email Or Password!" 
            });

    token = jwt.encode(
        {
            "sub": user.id,
            "email": user.email,
            "exp": datetime.now(timezone.utc) + timedelta(days=1)
        },
        os.getenv("JWT_SECRET"),
        algorithm="HS256"
    );

    return JSONResponse(
        status_code=200,
        content={
            "message": "Login Successful",
            "token": token,
            "user": { 
                "id": user.id, 
                "fullname": user.fullname, 
                "email": user.email 
            }
        }
    );