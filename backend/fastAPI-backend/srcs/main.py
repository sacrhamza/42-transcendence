from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse
from routers import (
    comment_router,
    community_router,
    friend_router,
    post_router,
    vote_router,
)
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm.exc import StaleDataError

app = FastAPI(title="ft_transcendence FastAPI Backend", docs_url="/docs", root_path="/api/docs")


@app.exception_handler(IntegrityError)
def integrity_error_handler(request: Request, exc: IntegrityError):
    return JSONResponse(
        status_code=status.HTTP_409_CONFLICT,
        content={"detail": "Database conflict or invalid reference."},
    )


@app.exception_handler(StaleDataError)
def stale_data_error_handler(request: Request, exc: StaleDataError):
    return JSONResponse(
        status_code=status.HTTP_404_NOT_FOUND,
        content={"detail": "Resource was modified or deleted concurrently."},
    )


app.include_router(friend_router.router)
app.include_router(post_router.router)
app.include_router(community_router.router)
app.include_router(comment_router.router)
app.include_router(vote_router.router)


@app.get("/health")
def health_check():
    return {"status": "ok"}


# catch any exceptions connecting to the database
