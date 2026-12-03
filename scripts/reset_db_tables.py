"""
Svuota le tabelle applicative del database PostgreSQL, escludendo sempre la tabella 'pois'.

Uso:
    python scripts/reset_db_tables.py                  # Svuota classified_segments, saved_routes, users
    python scripts/reset_db_tables.py --keep-users     # Svuota classified_segments e saved_routes (mantiene users)
    python scripts/reset_db_tables.py --segments-only  # Svuota solo classified_segments
    python scripts/reset_db_tables.py --yes            # Salta la conferma interattiva
"""

import argparse
from pathlib import Path
import sys

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from sqlalchemy import text

from app.db.session import engine

ALL_TARGET_TABLES = ["classified_segments", "saved_routes", "users"]


def resolve_tables(args: argparse.Namespace) -> list[str]:
    if args.segments_only:
        return ["classified_segments"]
    if args.keep_users:
        return ["classified_segments", "saved_routes"]
    return list(ALL_TARGET_TABLES)


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Svuota le tabelle del DB (esclusa sempre 'pois')."
    )
    group = parser.add_mutually_exclusive_group()
    group.add_argument(
        "--segments-only",
        action="store_true",
        help="Svuota solo la cache 'classified_segments'.",
    )
    group.add_argument(
        "--keep-users",
        action="store_true",
        help="Svuota 'classified_segments' e 'saved_routes', mantenendo 'users'.",
    )
    parser.add_argument(
        "-y",
        "--yes",
        action="store_true",
        help="Esegue senza chiedere conferma interattiva.",
    )
    args = parser.parse_args()

    tables = resolve_tables(args)

    print("Tabelle che verranno svuotate (la tabella 'pois' NON verra' toccata):")
    with engine.connect() as conn:
        for table in tables:
            count = conn.execute(text(f"SELECT COUNT(*) FROM {table}")).scalar()
            print(f"  - {table}: {count} righe")

        pois_count = conn.execute(text("SELECT COUNT(*) FROM pois")).scalar()
        print(f"Tabella preservata: pois ({pois_count} righe)")

    if not args.yes:
        answer = input("\nConfermi di voler svuotare le tabelle elencate? Scrivi 'SI' per procedere: ").strip()
        if answer != "SI":
            print("Operazione annullata.")
            return

    tables_sql = ", ".join(tables)
    with engine.begin() as conn:
        conn.execute(text(f"TRUNCATE TABLE {tables_sql} RESTART IDENTITY CASCADE;"))

    print(f"\nCompletato! Tabelle svuotate: {tables_sql}. Tabella 'pois' intatta.")


if __name__ == "__main__":
    main()
