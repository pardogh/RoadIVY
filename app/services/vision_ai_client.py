import logging
import random
import threading
import time
from os import getenv
from pathlib import Path

from dotenv import load_dotenv
from google import genai
from google.genai import errors, types
from pydantic import BaseModel, Field, field_validator

load_dotenv()

logger = logging.getLogger(__name__)

API_KEY = getenv("GEMINI_API_KEY")

AVAILABLE_MODELS = [
    "gemini-3.6-flash",
    "gemini-3.5-flash-lite",
    "gemini-3.1-flash-lite",
]

MAX_RETRIES_PER_MODEL = 2
BASE_BACKOFF_SECONDS = 1.5
REQUEST_TIMEOUT_MS = 30_000
MODEL_COOLDOWN_SECONDS = 60.0
MAX_CONCURRENT_REQUESTS = 8

OVERLOAD_STATUS_CODES = {503, 504}
RETRYABLE_STATUS_CODES = {429, 500, 502}

_REQUEST_SEMAPHORE = threading.Semaphore(MAX_CONCURRENT_REQUESTS)
_COOLDOWN_LOCK = threading.Lock()
_MODEL_COOLDOWN_UNTIL: dict[str, float] = {}


class RoadConditionResult(BaseModel):
    condition_score: float = Field(ge=1.0, le=5.0)
    confidence: float = Field(ge=0.0, le=1.0)
    issues: list[str]

    @field_validator("condition_score")
    @classmethod
    def snap_to_half_point(cls, v: float) -> float:
        return max(1.0, min(5.0, round(v * 2) / 2))


PROMPT = """You are a balanced road quality inspector evaluating driving comfort and surface condition from a Street View photo.
Rate the road surface realistically for everyday driving using 0.5-point increments (1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0):
- condition_score (1.0 to 5.0, step 0.5):
  5.0 = Newly paved, very smooth, wide road with crisp lane markings and zero defects.
  4.0 = Good, comfortable road: wide with clear lane markings and even, intact asphalt in the driving lane; negligible wear.
  3.5 = Mostly good road: wide and marked with comfortable driving asphalt, but showing light wear, minor edge crumbling, or small isolated patches.
  3.0 = Fair/average: noticeably worn or rough asphalt, frequent patching/cracks in the driving lane, OR a decent narrow/unmarked road.
  2.5 = Below average: narrow/unmarked road with visible wear, cracks, or uneven edges, OR wider road with frequent rough patches.
  2.0 = Poor: potholes, deep cracks, heavy uneven patching, severely crumbling edges, or rough gravel/cobblestone.
  1.0 = Very bad: severely damaged road, unpaved dirt/mud, large potholes, unsafe surface.
- confidence (0.0 to 1.0): How clearly the road surface is visible (lower if obstructed by cars, shadows, blur, or bad angle).
- issues: List of visible defects from ["potholes", "cracks", "patching", "worn_asphalt", "crumbling_edges", "narrow_unmarked", "cobblestone", "gravel_dirt", "poor_visibility"]. Empty list [] if none.

Use half-points (e.g. 2.5, 3.5, 4.5) whenever a road sits between two anchors. Do not give 4.0+ to narrow unmarked rural roads or to roads with potholes."""

# TODO: Abbinare ai voti un +/- coefficiente decimale per indicare presenza di punti molto rovinati o punti a favore

RESPONSE_CONFIG = types.GenerateContentConfig(
    response_mime_type="application/json",
    response_schema=RoadConditionResult,
    temperature=0.1,
    thinking_config=types.ThinkingConfig(thinking_budget=0),
)

client = genai.Client(
    api_key=API_KEY,
    http_options={"timeout": REQUEST_TIMEOUT_MS},
)


def _is_overload_or_timeout(exc: Exception) -> bool:
    """Errori di sovraccarico o timeout: conviene passare subito al modello successivo"""
    if isinstance(exc, TimeoutError):
        return True
    if isinstance(exc, errors.APIError) and exc.code in OVERLOAD_STATUS_CODES:
        return True
    msg = str(exc).upper()
    return any(
        token in msg
        for token in ("503", "UNAVAILABLE", "504", "DEADLINE_EXCEEDED", "TIMED OUT", "TIMEOUT")
    )


def _is_retryable_error(exc: Exception) -> bool:
    """Errori transitori (rate limit, 500/502, reset connessione) su cui ha senso riprovare"""
    if isinstance(exc, errors.APIError) and exc.code in RETRYABLE_STATUS_CODES:
        return True
    msg = str(exc).upper()
    return any(
        token in msg
        for token in ("429", "RESOURCE_EXHAUSTED", "500", "502", "CONNECTION", "RESET")
    )


def _get_candidate_models() -> list[str]:
    """Restituisce i modelli non in cooldown; se tutti sono in cooldown, li riprova dal meno recente"""
    now = time.monotonic()
    with _COOLDOWN_LOCK:
        active = [m for m in AVAILABLE_MODELS if _MODEL_COOLDOWN_UNTIL.get(m, 0.0) <= now]
        if active:
            return active
        return sorted(AVAILABLE_MODELS, key=lambda m: _MODEL_COOLDOWN_UNTIL.get(m, 0.0))


def _mark_model_cooldown(model: str, seconds: float = MODEL_COOLDOWN_SECONDS) -> None:
    with _COOLDOWN_LOCK:
        _MODEL_COOLDOWN_UNTIL[model] = time.monotonic() + seconds


def _parse_response(response: types.GenerateContentResponse) -> RoadConditionResult:
    parsed = getattr(response, "parsed", None)
    if isinstance(parsed, RoadConditionResult):
        return parsed

    text = (response.text or "").strip()
    start = text.find("{")
    end = text.rfind("}") + 1
    if start == -1 or end <= start:
        raise ValueError(f"Risposta non JSON dal modello: {text[:200]!r}")

    return RoadConditionResult.model_validate_json(text[start:end])


def analyze_road_image(image_in_bytes: bytes, mime_type: str = "image/jpeg") -> RoadConditionResult:
    """Invia l'immagine Street View a Gemini AI con throttling, cooldown e fallback tra modelli."""
    image_part = types.Part.from_bytes(data=image_in_bytes, mime_type=mime_type)

    for model in _get_candidate_models():
        for attempt in range(MAX_RETRIES_PER_MODEL + 1):
            try:
                with _REQUEST_SEMAPHORE:
                    response = client.models.generate_content(
                        model=model,
                        contents=[image_part, PROMPT],
                        config=RESPONSE_CONFIG,
                    )
                return _parse_response(response)

            except Exception as e:
                if _is_overload_or_timeout(e):
                    _mark_model_cooldown(model)
                    logger.warning(
                        "Model %s overloaded/timed out (%s). Switching to fallback model for %.0fs.",
                        model,
                        e,
                        MODEL_COOLDOWN_SECONDS,
                    )
                    break

                is_last_attempt = attempt >= MAX_RETRIES_PER_MODEL
                if _is_retryable_error(e) and not is_last_attempt:
                    delay = BASE_BACKOFF_SECONDS * (2**attempt) + random.uniform(0.0, 0.5)
                    logger.warning(
                        "Transient error with %s (attempt %d/%d): %s. Retrying in %.2fs...",
                        model,
                        attempt + 1,
                        MAX_RETRIES_PER_MODEL + 1,
                        e,
                        delay,
                    )
                    time.sleep(delay)
                    continue

                logger.warning("Error during image analysis with model %s: %s", model, e)
                break

    logger.error("All AI models failed analysing the image, proceeding with standard fallback classification")

    return RoadConditionResult(
        condition_score=3,
        confidence=0.0,
        issues=["evaluation_fallback_api_unavailable"],
    )


def main() -> None:
    # Assume il file si trovi in app/services/<file>.py; regola parents[2] se la profondità è diversa
    sample_path = Path(__file__).resolve().parents[2] / "tests" / "data" / "strada_percorso_0.png"
    with sample_path.open("rb") as f:
        result = analyze_road_image(f.read(), mime_type="image/png")
        print(result)


if __name__ == "__main__":
    main()