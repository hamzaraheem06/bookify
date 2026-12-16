"""Authentication routes: register, login, and "who am I".

These are the first dynamic feature: user registration and login backed by the
database, with server-side validation and hashed passwords.
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..auth import create_token, get_current_user, hash_password, verify_password
from ..database import get_db
from ..models import User
from ..schemas import AuthOut, LoginIn, RegisterIn, UpdateMeIn

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/register", response_model=AuthOut, status_code=201)
def register(payload: RegisterIn, db: Session = Depends(get_db)):
    existing = db.scalar(select(User).where(User.email == payload.email))
    if existing:
        raise HTTPException(status_code=409, detail="An account with that email already exists")

    user = User(
        email=payload.email,
        password_hash=hash_password(payload.password),
        display_name=payload.display_name or "BookPilot listener",
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return AuthOut(
        token=create_token(user),
        user_id=user.id,
        email=user.email,
        display_name=user.display_name,
    )


@router.post("/login", response_model=AuthOut)
def login(payload: LoginIn, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == payload.email.strip().lower()))
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    return AuthOut(
        token=create_token(user),
        user_id=user.id,
        email=user.email,
        display_name=user.display_name,
    )


@router.get("/me", response_model=AuthOut)
def me(user: User = Depends(get_current_user)):
    # Token is empty here; the client already has it stored.
    return AuthOut(token="", user_id=user.id, email=user.email, display_name=user.display_name)


@router.put("/me", response_model=AuthOut)
def update_me(
    payload: UpdateMeIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user.display_name = payload.display_name
    db.commit()
    db.refresh(user)
    return AuthOut(token="", user_id=user.id, email=user.email, display_name=user.display_name)