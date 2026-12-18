from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer;
from fastapi import Depends;
import jwt;
import os;

bearer = HTTPBearer(auto_error=False);

class AuthError(Exception):

    def __init__(self, message: str):

        self.message = message;

def authenticate(credentials: HTTPAuthorizationCredentials = Depends(bearer)):

    if not credentials:

        raise AuthError("Authentication Required!");

    try:

        return jwt.decode(
            credentials.credentials, 
            os.getenv("JWT_SECRET"), 
            algorithms=["HS256"]
        );

    except Exception:

        raise AuthError("Invalid Or Expired Token!");