from fastapi import APIRouter

from app.services import portfolio

router = APIRouter(prefix="/api", tags=["dashboard"])


@router.get("/dashboard")
def get_dashboard():
    return portfolio.dashboard()
