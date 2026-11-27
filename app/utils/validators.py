import re
from datetime import date
from typing import Optional

SPECIAL_CHAR_PATTERN = re.compile(r"""[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>/?~`₹]""")

PASSWORD_MIN_LENGTH = 8
PASSWORD_MAX_LENGTH = 16


def validate_password_strength(password: str) -> list[str]:
    """
    Verifica i requisiti della password replicando i controlli di frontend/js/auth.js.
    Restituisce la lista dei requisiti non soddisfatti (vuota se la password e' valida)
    """
    errors: list[str] = []

    if len(password) < PASSWORD_MIN_LENGTH or len(password) > PASSWORD_MAX_LENGTH:
        errors.append(
            f"La password deve contenere tra {PASSWORD_MIN_LENGTH} e {PASSWORD_MAX_LENGTH} caratteri"
        )

    if not any("a" <= ch <= "z" for ch in password):
        errors.append("La password deve contenere almeno 1 lettera minuscola (a-z)")

    if not any("A" <= ch <= "Z" for ch in password):
        errors.append("La password deve contenere almeno 1 lettera maiuscola (A-Z)")

    if not any("0" <= ch <= "9" for ch in password):
        errors.append("La password deve contenere almeno 1 numero (0-9)")

    if not SPECIAL_CHAR_PATTERN.search(password):
        errors.append("La password deve contenere almeno 1 carattere speciale")

    return errors


def validate_password(password: str) -> str:
    """
    Valida la password secondo le regole di registrazione del frontend.
    Solleva ValueError con il dettaglio dei requisiti mancanti se non valida.
    """
    errors = validate_password_strength(password)
    if errors:
        raise ValueError("; ".join(errors))
    return password


def validate_birth_date(date_of_birth: Optional[date]) -> Optional[date]:
    """Verifica che la data di nascita (se presente) non sia nel futuro."""
    if date_of_birth is not None and date_of_birth >= date.today():
        raise ValueError("La data di nascita deve essere precedente alla data odierna")
    return date_of_birth


def validate_non_blank_text(value: Optional[str], field_name: str) -> Optional[str]:
    """
    Se il campo opzionale e' valorizzato, fa strip e verifica che non sia solo spazi.
    """
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        raise ValueError(f"Il campo '{field_name}' non puo' essere vuoto")
    return cleaned


def validate_registration_data(
    password: str,
    name: Optional[str] = None,
    surname: Optional[str] = None,
    date_of_birth: Optional[date] = None,
    nickname: Optional[str] = None,
) -> None:
    """
    Esegue tutti i controlli sui dati di registrazione.
    Solleva ValueError se uno o piu' campi non sono validi.
    """
    validate_password(password)
    validate_non_blank_text(name, "name")
    validate_non_blank_text(surname, "surname")
    validate_birth_date(date_of_birth)
    validate_non_blank_text(nickname, "nickname")
