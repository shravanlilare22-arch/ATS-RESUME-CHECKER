from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.api.deps import get_current_user
from app.api.routes.score import friendly_ai_error, get_india_date_key
from app.db.crud import release_chat_message, reserve_chat_message
from app.services.ai_analyzer import chat_about_resume

router = APIRouter()

MAX_RESUME_CHARS = 30000
MAX_ROLE_CHARS = 60
MAX_MESSAGE_CHARS = 1000
MAX_HISTORY_MESSAGES = 20
MAX_HISTORY_ITEM_CHARS = 4000


class ChatMessage(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    resume_text: str
    target_role: str
    chat_history: list[ChatMessage] = []
    new_message: str


@router.post("/chat")
def chat_endpoint(
    request: ChatRequest,
    current_user: dict = Depends(get_current_user),
):
    email = current_user.get("email", "").strip().lower()

    if not email:
        raise HTTPException(
            status_code=401,
            detail="Your session is invalid. Please verify your email again.",
        )

    resume_text = request.resume_text.strip()
    target_role = request.target_role.strip()
    new_message = request.new_message.strip()

    if not resume_text:
        raise HTTPException(
            status_code=400,
            detail="Please analyze your resume first.",
        )

    if len(resume_text) > MAX_RESUME_CHARS:
        raise HTTPException(status_code=400, detail="Resume text is too long.")

    if not target_role or len(target_role) > MAX_ROLE_CHARS:
        raise HTTPException(status_code=400, detail="Invalid target role.")

    if not new_message:
        raise HTTPException(status_code=400, detail="Please type a question.")

    if len(new_message) > MAX_MESSAGE_CHARS:
        raise HTTPException(
            status_code=400,
            detail="Your question is too long. Please keep it under 1000 characters.",
        )

    if len(request.chat_history) > MAX_HISTORY_MESSAGES:
        raise HTTPException(
            status_code=400,
            detail="This chat is too long. Please start a new analysis.",
        )

    history_as_dicts = []

    for message in request.chat_history:
        if message.role not in ("user", "ai"):
            raise HTTPException(status_code=400, detail="Invalid chat history.")

        if len(message.content) > MAX_HISTORY_ITEM_CHARS:
            raise HTTPException(status_code=400, detail="Invalid chat history.")

        history_as_dicts.append(
            {"role": message.role, "content": message.content}
        )

    # Roz ki chat limit (analysis ki tarah atomic)
    try:
        reservation = reserve_chat_message(email, get_india_date_key())

    except ValueError as exc:
        raise HTTPException(status_code=429, detail=str(exc)) from exc

    except Exception as exc:
        print("Chat reservation error:", str(exc))
        raise HTTPException(
            status_code=500,
            detail="Unable to verify your chat allowance.",
        ) from exc

    try:
        result = chat_about_resume(
            resume_text=resume_text,
            target_role=target_role,
            chat_history=history_as_dicts,
            new_message=new_message,
        )

        if isinstance(result, dict) and "error" in result:
            print("Chat AI error:", str(result["error"]))
            release_chat_message(reservation)
            raise HTTPException(
                status_code=502,
                detail=friendly_ai_error(result["error"]),
            )

        return result

    except HTTPException:
        raise

    except Exception as exc:
        print("Chat error:", str(exc))
        release_chat_message(reservation)
        raise HTTPException(
            status_code=502,
            detail=friendly_ai_error(exc),
        ) from exc