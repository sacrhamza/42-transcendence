import json
from pathlib import Path

from fastapi import Request

SUPPORTED_LANGUAGES = {"en", "fr", "ar"}
_I18N_DIR = Path(__file__).resolve().parent


def _load_translations(lang: str) -> dict[str, str]:
    path = _I18N_DIR / f"{lang}.json"
    if not path.is_file():
        return {}
    with path.open("r", encoding="utf-8") as f:
        data = json.load(f)
    return data if isinstance(data, dict) else {}


_TRANSLATIONS: dict[str, dict[str, str]] = {
    "fr": _load_translations("fr"),
    "ar": _load_translations("ar"),
}


def get_request_lang(request: Request) -> str:
    lang = (request.cookies.get("lang") or "").strip().lower()
    return lang if lang in SUPPORTED_LANGUAGES else "en"


def translate_message(message: str, lang: str) -> str:
    if lang == "en" or lang not in _TRANSLATIONS:
        return message
    return _TRANSLATIONS[lang].get(message, message)
