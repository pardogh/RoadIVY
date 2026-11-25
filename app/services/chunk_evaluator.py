from app.services.google_client import fetch_streetview_image 
from app.services.vision_ai_client import analyze_road_image, RoadConditionResult
from app.models import Coord, SegmentsChunk

def evaluate_coord(coordinate: Coord) -> RoadConditionResult:
    """Simply pass coordinates to google_client.fetch_streetview_image function"""
    image = fetch_streetview_image(coordinates=coordinate)

    if image == None:
        return RoadConditionResult(condition_score=3, confidence=0.0, issues=["evaluation_fallback_api_unavailable"])
    else: 
        return analyze_road_image(image) 

def evaluate_chunk(coordinates: list[Coord], chunk: SegmentsChunk): 
    """Evaluates chunk from sampled coordinates and update related ClassifiedSegments"""
    total_condition_score = 0.0
    total_confidence = 0.0 
    merged_issues = set()    

    if not coordinates:
        return 

    for coord in coordinates:
        evaluation = evaluate_coord(coord)
        total_condition_score += evaluation.condition_score
        total_confidence += evaluation.confidence
        merged_issues.update(evaluation.issues)

    coordinates_size = len(coordinates)

    #Aggiornamento dei segmenti facenti parte del chunk con la media score ottenuta dalla ai vision
    for class_seg in chunk.segments:
        class_seg.condition_score = round(total_condition_score / coordinates_size)
        class_seg.confidence = round(total_confidence / coordinates_size, 2)
        class_seg.source = "ai"
        class_seg.issues = list(merged_issues)



        
