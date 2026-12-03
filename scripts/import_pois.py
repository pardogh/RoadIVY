import osmium
from pathlib import Path
import sys 
import time 

from sqlalchemy import func
from sqlalchemy.dialects.postgresql import insert as pg_insert 
from app.db.schema import PoiModel
from app.db.session import Base, SessionLocal, engine
from sqlalchemy.orm import Session 


from typing import Optional

FOOD_AMENITIES = {
    "restaurant",
    "fast_food",
    "cafe",
    "bar",
    "pub",
}

MECHANIC_SHOPS = {
    "car_repair",
    "motorcycle_repair",
    "tyres",
}

CULTURE_TOURISM = {
    "museum",
    "gallery",
    "attraction",
}

CULTURE_HISTORIC = {
    "castle",
    "fort",
    "ruins",
    "archaeological_site",
    "monument",
    "palace",
}

NATURE_TOURISM = {
    "viewpoint",
    "picnic_site",
}

NATURE_NATURAL = {
    "peak",
    "cave_entrance",
    "spring",
    "beach",
}

NATURE_WATERWAY = {
    "waterfall",
}

BATCH_SIZE = 2000

def classify_poi_tags(tags) -> Optional[tuple[str,str]]:
    amenity = tags.get("amenity")
    if amenity == "fuel":
        return ("gas", "fuel")
    if amenity in FOOD_AMENITIES:
        return ("food", amenity)

    shop = tags.get("shop")
    if shop in MECHANIC_SHOPS:
        return ("mechanic", shop)

    if tags.get("craft") == "car_repair":
        return ("mechanic", "car_repair")

    if not tags.get("name"):
        return None

    tourism = tags.get("tourism")
    if tourism in CULTURE_TOURISM:
        return ("culture", tourism)
    if tourism in NATURE_TOURISM:
        return ("nature", tourism)

    historic = tags.get("historic")
    if historic in CULTURE_HISTORIC:
        return ("culture", historic)

    natural = tags.get("natural")
    if natural in NATURE_NATURAL:
        return ("nature", natural)

    waterway = tags.get("waterway")
    if waterway in NATURE_WATERWAY:
        return ("nature", waterway)

    return None


def flush_batch(session, batch: dict[str, dict]) -> int:
    if not batch:
        return 0

    rows = list(batch.values())
    stmt = pg_insert(PoiModel).values(rows)
    stmt = stmt.on_conflict_do_update(
        index_elements=["poi_key"],
        set_={
            "name": stmt.excluded.name,
            "category": stmt.excluded.category,
            "subcategory": stmt.excluded.subcategory,
            "brand": stmt.excluded.brand,
            "opening_hours": stmt.excluded.opening_hours,
            "geom": stmt.excluded.geom,
        },
    )
    session.execute(stmt)
    session.commit()

    count = len(rows)
    batch.clear()
    return count


class PoiImportHandler(osmium.SimpleHandler):
    def __init__(self,session):
        super().__init__()
        self.session = session
        self.batch = {}
        self.total_imported = 0 

    def __add_poi(self, poi_key, tags, lon, lat):
        res = classify_poi_tags(tags)

        if res is None:
            return 

        category, subcategory = res

        self.batch[poi_key] = {
            "poi_key": poi_key,
            "name": tags.get("name"),
            "category": category,
            "subcategory": subcategory,
            "brand": tags.get("brand") or tags.get("operator"),
            "opening_hours": tags.get("opening_hours"),
            "geom": f"SRID=4326;POINT({lon} {lat})",
        }

        if len(self.batch) >= BATCH_SIZE:
            self.total_imported = flush_batch(session=self.session, batch=self.batch)
    
    def node(self, n):
        if n.tags and n.location.valid():
            self.__add_poi(f"n{n.id}", n.tags, n.location.lon, n.location.lat)

    def way(self, w):
        if w.tags and classify_poi_tags(w.tags) != None:
            lons = [n.location.lon for n in w.nodes if n.location.valid()]
            lats = [n.location.lat for n in w.nodes if n.location.valid()]

            if not lons:
                return 
            
            lon_centroide = sum(lons) / len(lons)
            lat_centroide = sum(lats) / len(lats)

            self.__add_poi(f"w{w.id}", w.tags, lon_centroide, lat_centroide)

    def finalize(self):
        self.total_imported = flush_batch(self.session, self.batch)


def main():
    table = Base.metadata.create_all(bind=engine, tables=[PoiModel.__table__])  

    pbfs = sorted(Path("valhalla_data").glob("*.osm.pbf"))

    try:
        session = SessionLocal()

        for pbf in pbfs:
            start = time.time()

            handler = PoiImportHandler(session)
            handler.apply_file(str(pbf), locations=True, idx="flex_mem")
            handler.finalize()
            print(f"Processed POIs: {handler.total_imported}")
        
            end = time.time()

            print(f"Total runtime for POIs finding is {end - start} seconds applied to .pbf file '{str(pbf)}'")

            counts = (
                session.query(PoiModel.category, func.count(PoiModel.poi_key))
                .group_by(PoiModel.category)
                .all()
            )
            for cat, cnt in counts:
                print(f"  - {cat}: {cnt}")

    except Exception as e:
        print(f"Errore durante la creazione della sessione al db: {e}")
    finally:
        session.close()

    


if __name__=="__main__":
    main()