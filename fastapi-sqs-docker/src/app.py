from sentry_sdk.integrations.starlette import StarletteIntegration;
from sentry_sdk.integrations.fastapi import FastApiIntegration;
from src.routes.message import router as message_router;
from src.config import SENTRY_DSN, SENTRY_ENVIRONMENT;
from fastapi.exceptions import RequestValidationError;
from fastapi.middleware.cors import CORSMiddleware;
from src.routes.api import router as api_router;
from fastapi.responses import JSONResponse;
from fastapi import FastAPI, Request;
import sentry_sdk;

sentry_sdk.init(
    dsn=SENTRY_DSN,
    environment=SENTRY_ENVIRONMENT,
    integrations=[
        StarletteIntegration(),
        FastApiIntegration(),
    ],
    traces_sample_rate=0.3
);

app = FastAPI(
    title="AWS FastAPI SQS EC2 Docker API",
    description="REST API built with FastAPI, Redis, Kafka, RabbitMQ and AWS SQS deployed on AWS EC2 with Docker.",
    version="1.0.0"
);

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
);

app.include_router(api_router);

app.include_router(message_router);

@app.get("/sentry-debug", tags=["Error API"])
def triggerSentryError():

    raise Exception("Sentry Test Error: XYFORA FastAPI");

@app.exception_handler(Exception)
async def unhandledExceptionHandler(request: Request, exc: Exception):

    sentry_sdk.capture_exception();
    
    sentry_sdk.flush(timeout=2);

    return JSONResponse(
        status_code=500,
        content={ "error": "Internal Server Error" }
    );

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

    return JSONResponse(
        status_code=404,
        content={ "error": "Not Found" }
    );