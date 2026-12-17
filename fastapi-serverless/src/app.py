from fastapi.exceptions import RequestValidationError;
from fastapi.middleware.cors import CORSMiddleware;
from fastapi.responses import JSONResponse;
from fastapi import FastAPI, Request;
from src.database import initDb;
from dotenv import load_dotenv;
from src.tasks import router;

load_dotenv();

app = FastAPI(
    title="FastAPI Serverless API",
    description="FastAPI Serverless API with AWS Lambda and RDS PostgreSQL.",
    version="1.0.0"
);

@app.on_event("startup")
def startup():

    initDb();

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
);

app.include_router(router, prefix="/api");

@app.get("/")
async def root():

    return { "message": "AWS FastAPI Lambda Serverless With RDS PostgreSQL API + CloudWatch!" };

@app.exception_handler(RequestValidationError)
async def validationExceptionHandler(request: Request, exc: RequestValidationError):

    errors = {};

    for error in exc.errors():

        field = str(error["loc"][-1]) if error["loc"] else "body";

        errors[field] = error["msg"].replace("Value error, ", "");

    return JSONResponse(
        status_code=422,
        content={
            "message": "Validation Error",
            "errors": errors
        }
    );

@app.exception_handler(404)
async def notFoundHandler(request: Request, exc):

    return JSONResponse(status_code=404, content={ "error": "Not Found" });