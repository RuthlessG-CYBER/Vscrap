"""Keep FastAPI error details readable by existing VScrap APKs."""
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.utils import is_body_allowed_for_status_code
from starlette.exceptions import HTTPException
from starlette.requests import Request
from starlette.responses import JSONResponse, Response


async def http_error_response(_: Request, exc: HTTPException) -> Response:
    if not is_body_allowed_for_status_code(exc.status_code):
        return Response(status_code=exc.status_code, headers=exc.headers)
    message = exc.detail if isinstance(exc.detail, str) else "The backend could not complete this request."
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.detail, "error": message},
        headers=exc.headers,
    )


async def validation_error_response(_: Request, exc: RequestValidationError) -> JSONResponse:
    details = exc.errors()
    messages = []
    for item in details:
        location = ".".join(str(part) for part in item.get("loc", ()) if part != "body")
        message = item.get("msg", "Invalid value")
        messages.append(f"{location}: {message}" if location else message)
    return JSONResponse(
        status_code=422,
        content={
            "detail": jsonable_encoder(details),
            "error": "Invalid download request: " + "; ".join(messages),
        },
    )
