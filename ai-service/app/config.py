import os
from dotenv import load_dotenv

load_dotenv()


class Settings:
    PORT = int(os.getenv("PORT", 8000))

    NEO4J_URI = os.getenv("NEO4J_URI", "")
    # Aura's downloaded credentials file uses NEO4J_USERNAME; the README uses
    # NEO4J_USER. Accept either so a copy-pasted Aura .env just works.
    NEO4J_USER = os.getenv("NEO4J_USER") or os.getenv("NEO4J_USERNAME") or "neo4j"
    NEO4J_PASSWORD = os.getenv("NEO4J_PASSWORD", "")
    NEO4J_DATABASE = os.getenv("NEO4J_DATABASE", "neo4j")
    NEO4J_TIMEOUT = float(os.getenv("NEO4J_TIMEOUT", "5"))

    LLM_PROVIDER = os.getenv("LLM_PROVIDER", "stub")
    OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")
    ANTHROPIC_API_KEY = os.getenv("ANTHROPIC_API_KEY", "")

    TESSERACT_CMD = os.getenv("TESSERACT_CMD", "tesseract")

    @property
    def neo4j_configured(self) -> bool:
        return bool(self.NEO4J_URI and self.NEO4J_PASSWORD)


settings = Settings()