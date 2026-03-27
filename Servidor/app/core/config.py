import os
from pydantic_settings import BaseSettings
from pathlib import Path
from functools import lru_cache

class Settings(BaseSettings):
    # Configuración general
    SECRET_KEY: str = "JUG2qkJfqP-q0Sx2lTeVQkJol9_5e-Gk-P8G9Q0KfmCz-qkeT88tljhj8KZPDvKHsp05Ya-hZpLmGqGsNM5zQQ"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 120
    
    # Base de datos - Railway usa PostgreSQL
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL", 
        "mysql+pymysql://root:@localhost/boletines_academicos"  # Fallback para desarrollo local
    )

    BOLETIN_TEMPLATE_PATH: str = os.getenv(
        "BOLETIN_TEMPLATE_PATH",
        str(Path(__file__).resolve().parent.parent.parent / "BOLETINES.docx")
    )

    INSTITUCION_NOMBRE: str = os.getenv("INSTITUCION_NOMBRE", "Centro Educativo Asambleas De Dios")
    INSTITUCION_SUBTITULO: str | None = os.getenv("INSTITUCION_SUBTITULO", '"Aprendiendo a hacer el bien"')
    INSTITUCION_RESOLUCION: str | None = os.getenv("INSTITUCION_RESOLUCION", "Aprobado por Resolución Nº 0275 del 01 de abril de 2017")
    INSTITUCION_IDENTIFICACION: str | None = os.getenv("INSTITUCION_IDENTIFICACION", "NIT: 901108702-6")
    INSTITUCION_DANE: str | None = os.getenv("INSTITUCION_DANE", "DANE: 327001800000")
    INSTITUCION_DIRECCION: str | None = os.getenv("INSTITUCION_DIRECCION", "Carrera 12 #12-32 barrio Payilla")
    INSTITUCION_TELEFONO: str | None = os.getenv("INSTITUCION_TELEFONO", "Tel 3146403572")
    INSTITUCION_CIUDAD: str | None = os.getenv("INSTITUCION_CIUDAD", "Quibdó – Chocó")
    INSTITUCION_LOGO_IZQUIERDO: str | None = os.getenv("INSTITUCION_LOGO_IZQUIERDO")
    INSTITUCION_LOGO_DERECHO: str | None = os.getenv("INSTITUCION_LOGO_DERECHO")

    FIRMA_DIRECTOR_NOMBRE: str | None = os.getenv("FIRMA_DIRECTOR_NOMBRE")
    FIRMA_DIRECTOR_CARGO: str = os.getenv("FIRMA_DIRECTOR_CARGO", "Director de Grupo")
    FIRMA_RECTOR_NOMBRE: str | None = os.getenv("FIRMA_RECTOR_NOMBRE")
    FIRMA_RECTOR_CARGO: str = os.getenv("FIRMA_RECTOR_CARGO", "Rector(a)")

    # Configuración de correo (SendGrid + SMTP)
    SENDGRID_API_KEY: str | None = None
    EMAIL_FROM: str | None = None
    EMAIL_PASSWORD: str | None = None
    SMTP_SERVER: str | None = None
    SMTP_PORT: str | None = None

    class Config:
        env_file = ".env"

@lru_cache()
def get_settings():
    return Settings()
