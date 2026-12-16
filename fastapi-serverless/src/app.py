from fastapi.exceptions import RequestValidationError;
from fastapi.middleware.cors import CORSMiddleware;
from fastapi.responses import JSONResponse;
from fastapi import FastAPI, Request;
from dotenv import load_dotenv;
import os;

load_dotenv();

app = FastAPI(
    title="FastAPI Serverless API",
    description="FastAPI Serverless API with AWS Lambda and RDS PostgreSQL.",
    version="1.0.0"
);

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
);

@app.get("/")
async def root():

    return { "message": "AWS FastAPI Lambda Serverless With RDS PostgreSQL API + CloudWatch!" };

@app.exception_handler(RequestValidationError)
async def validationExceptionHandler(request: Request, exc: RequestValidationError):

    errors = {};

    for error in exc.errors():

        field = error["loc"][-1];

        errors[field] = error["msg"];

    return JSONResponse(
        status_code=422,
        content={
            "message": "Validation Error",
            "errors": errors
        }
    );