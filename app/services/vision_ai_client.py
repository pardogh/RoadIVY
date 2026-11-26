import random
import time
from logging import error, warning
from os import getenv

from dotenv import load_dotenv
from google import genai
from google.genai import errors, types
from pydantic import BaseModel, Field

load_dotenv()

API_KEY = getenv("GEMINI_API_KEY")

AVAILABLE_MODELS = [
    "gemini-3.6-flash",
    "gemini-3.5-flash",
    "gemini-3.5-flash-lite",
]

MAX_RETRIES_PER_MODEL = 2
BASE_BACKOFF_SECONDS = 1.5
RETRYABLE_STATUS_CODES = {429, 503, 504}


class RoadConditionResult(BaseModel):
    condition_score: int = Field(ge=1, le=5)
    confidence: float = Field(ge=0.0, le=1.0)
    issues: list[str]


client = genai.Client(
    api_key=API_KEY,
    http_options={"timeout": 20000},
)


def _is_retryable_error(exc: Exception) -> bool:
    """Identifica errori temporanei (es. 504 DEADLINE_EXCEEDED, 503, 429)"""
    if isinstance(exc, errors.APIError) and exc.code in RETRYABLE_STATUS_CODES:
        return True
    msg = str(exc).upper()
    return any(token in msg for token in ("504", "DEADLINE_EXCEEDED", "503", "UNAVAILABLE", "429"))


def analyze_road_image(image_in_bytes: bytes, mime_type: str = "image/jpeg") -> RoadConditionResult:
    """Invia l'immagine Street View a Gemini AI con retry + backoff e fallback tra modelli"""
    prompt = """Evaluate the road surface in this image for driving safety/quality:
            - condition_score (1 to 5): 5=Perfect, 4=Good, 3=Fair, 2=Poor (potholes/cracks), 1=Very Bad.
            - confidence (0.0 to 1.0): Visibility clarity.
            - issues: List of visible road surface defects (e.g., ["potholes", "cracks"]). Empty list [] if none.

            Focus strictly on the road surface and overall quality"""

    response_config = types.GenerateContentConfig(
        response_mime_type="application/json",
        response_schema=RoadConditionResult,
        temperature=0.1,
    )

    for model in AVAILABLE_MODELS:
        for attempt in range(MAX_RETRIES_PER_MODEL + 1):
            try:
                response = client.models.generate_content(
                    model=model,
                    contents=[
                        types.Part.from_bytes(data=image_in_bytes, mime_type=mime_type),
                        prompt,
                    ],
                    config=response_config,
                )

                text = (response.text or "").strip()
                if not text.startswith("{"):
                    starting_index = text.find("{")
                    ending_index = text.rfind("}") + 1
                    text = text[starting_index:ending_index]

                return RoadConditionResult.model_validate_json(text)

            except Exception as e:
                is_last_attempt = attempt >= MAX_RETRIES_PER_MODEL
                if _is_retryable_error(e) and not is_last_attempt:
                    delay = BASE_BACKOFF_SECONDS * (2 ** attempt) + random.uniform(0.0, 0.5)
                    warning(
                        f"Transient error with {model} (attempt {attempt + 1}/{MAX_RETRIES_PER_MODEL + 1}): {e}. "
                        f"Retrying in {delay:.2f}s..."
                    )
                    time.sleep(delay)
                    continue

                warning(f"Error during image analysis with model {model}: {e}")
                break

    error("All AI models failed analysing the image, proceeding with standard fallback classification")

    return RoadConditionResult(
        condition_score=3,
        confidence=0.0,
        issues=["evaluation_fallback_api_unavailable"],
    )


def main():
    with open("/home/matteo/projects/enhanced-gmaps/tests/data/strada_percorso_0.png", "rb") as f:
        result = analyze_road_image(f.read())
        print(result)


if __name__ == "__main__":
    main()