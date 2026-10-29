from os import getenv
from dotenv import load_dotenv
from google import genai 
from google.genai import types
from pydantic import BaseModel,Field
from logging import error,warning

load_dotenv() 

API_KEY=getenv("GEMINI_API_KEY")

AVAILABLE_MODELS = [
    "gemini-3.6-flash",
    "gemini-3.5-flash",
    "gemini-3.5-flash-lite"
]

class RoadConditionResult(BaseModel):
    condition_score: int = Field(ge=1, le=5)
    confidence: float = Field(ge=0.0, le=1.0)
    issues: list[str]

client = genai.Client(api_key=API_KEY,
                      http_options={"timeout" : 10000})


def analyze_road_image(image_in_bytes: bytes, mime_type: str = "image/jpeg") -> RoadConditionResult:
    """Given the content of google maps static api response, the function provides it to google cloud ai to get classification"""
    
    prompt = """Evaluate the road surface in this image for driving safety/quality:
            - condition_score (1 to 5): 5=Perfect, 4=Good, 3=Fair, 2=Poor (potholes/cracks), 1=Very Bad.
            - confidence (0.0 to 1.0): Visibility clarity.
            - issues: List of visible road surface defects (e.g., ["potholes", "cracks"]). Empty list [] if none.

            Focus strictly on the road surface and overall quality."""

    response_model = types.GenerateContentConfig(response_mime_type="application/json",
                                                 response_schema=RoadConditionResult,
                                                 temperature=0.1)
    #TODO: Change payment method of API to get a faster(let's say existing) response from server

    for model in AVAILABLE_MODELS:
        try:
            response = client.models.generate_content(
                model=model,
                contents=[
                    types.Part.from_bytes(data=image_in_bytes,mime_type=mime_type),
                    prompt
                ], 
                config=response_model)

            text = response.text
            if response.text.startswith("{") == False:
                starting_index = text.find("{") 
                ending_index = text.rfind("}") + 1
                text = text[starting_index:ending_index]
                
            return RoadConditionResult.model_validate_json(text)

        except Exception as e:
            warning(f"Error during image analisys with model {model}: {e}")

    error(f"All AI model failed analysing the image, proceding with standard fallback classification")

    return RoadConditionResult(
        condition_score=3,
        confidence=0.0,
        issues=["evaluation_fallback_api_unavailable"]
    )


def main():
    with open("/home/matteo/projects/enhanced-gmaps/tests/data/strada_percorso_0.png", "rb") as f:
        result = analyze_road_image(f.read()) 
        print(result)

if __name__ == "__main__":
    main()