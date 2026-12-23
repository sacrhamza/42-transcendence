import logging
from typing import Annotated

from fastapi import Depends, FastAPI, Request, status
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from i18n import get_request_lang, translate_message
from routers import (
    comment_router,
    community_router,
    friend_router,
    post_router,
    vote_router,
)
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError, OperationalError, SQLAlchemyError
from sqlalchemy.orm import Session
from sqlalchemy.orm.exc import StaleDataError
from starlette.exceptions import HTTPException as StarletteHTTPException

from database import get_db

app = FastAPI(title="ft_transcendence FastAPI Backend", docs_url="/docs", root_path="/api/docs")
logger = logging.getLogger(__name__)


@app.exception_handler(StarletteHTTPException)
def http_exception_handler(request: Request, exc: StarletteHTTPException):
    lang = get_request_lang(request)
    detail = (
        translate_message(exc.detail, lang)
        if isinstance(exc.detail, str)
        else exc.detail
    )
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": detail},
        headers=exc.headers,
    )


@app.exception_handler(RequestValidationError)
def validation_exception_handler(request: Request, exc: RequestValidationError):
    lang = get_request_lang(request)
    errors = jsonable_encoder(exc.errors())
    if lang != "en":
        prefix = "Value error, "
        for err in errors:
            msg = err.get("msg")
            if isinstance(msg, str) and msg.startswith(prefix):
                err["msg"] = translate_message(msg[len(prefix):], lang)
    return JSONResponse(
        status_code=422,
        content={"detail": errors},
    )


@app.exception_handler(IntegrityError)
def integrity_error_handler(request: Request, exc: IntegrityError):
    lang = get_request_lang(request)
    return JSONResponse(
        status_code=status.HTTP_409_CONFLICT,
        content={
            "detail": translate_message(
                "Database conflict or invalid reference.", lang
            )
        },
    )


@app.exception_handler(StaleDataError)
def stale_data_error_handler(request: Request, exc: StaleDataError):
    lang = get_request_lang(request)
    return JSONResponse(
        status_code=status.HTTP_404_NOT_FOUND,
        content={
            "detail": translate_message(
                "Resource was modified or deleted concurrently.", lang
            )
        },
    )


@app.exception_handler(OperationalError)
def operational_error_handler(request: Request, exc: OperationalError):
    lang = get_request_lang(request)
    return JSONResponse(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        content={"detail": translate_message("Database temporarily unavailable.", lang)},
    )


@app.exception_handler(SQLAlchemyError)
def sqlalchemy_error_handler(request: Request, exc: SQLAlchemyError):
    logger.exception("Unhandled SQLAlchemy error on %s %s", request.method, request.url.path)
    lang = get_request_lang(request)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": translate_message("Database error occurred.", lang)},
    )


@app.exception_handler(Exception)
def unhandled_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled exception on %s %s", request.method, request.url.path)
    lang = get_request_lang(request)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": translate_message("An unexpected error occurred.", lang)},
    )


app.include_router(friend_router.router)
app.include_router(post_router.router)
app.include_router(community_router.router)
app.include_router(comment_router.router)
app.include_router(vote_router.router)


@app.get("/health")
def health_check(db: Annotated[Session, Depends(get_db)]):
    try:
        db.execute(text("SELECT 1"))
    except SQLAlchemyError:
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={"status": "unhealthy"},
        )
    return {"status": "ok"}
