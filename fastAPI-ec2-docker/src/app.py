from src.routes.message import router as message_router;
from fastapi.exceptions import RequestValidationError;
from src.routes.api import router as api_router;
from fastapi.middleware.cors import CORSMiddleware;
from fastapi.responses import JSONResponse;
from fastapi import FastAPI, Request;

app = FastAPI(
    title="XYFORA FastAPI EC2 Docker API",
    description="FastAPI REST API with Redis, Kafka and RabbitMQ, running in Docker on AWS EC2.",
    version="1.0.0"
);

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
);

@app.get("/", tags=["Main Root API"])
async def root():

    return { "message": "AWS FastAPI EC2 Docker API!" };

app.include_router(api_router);

app.include_router(message_router);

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