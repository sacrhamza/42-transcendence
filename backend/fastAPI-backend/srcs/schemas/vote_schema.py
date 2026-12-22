from pydantic import BaseModel


class VoteRequest(BaseModel):
    up: bool = True


class VoteSummaryResponse(BaseModel):
    ugc_id: int
    upvotes: int
    downvotes: int
    score: int
    user_vote: bool | None
