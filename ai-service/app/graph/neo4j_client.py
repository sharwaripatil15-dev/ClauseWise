import logging
from neo4j import GraphDatabase

from ..config import settings

logger = logging.getLogger(__name__)

_driver = None


def get_driver():
    global _driver
    if _driver is None:
        if not settings.neo4j_configured:
            raise RuntimeError("Neo4j is not configured (set NEO4J_URI / NEO4J_PASSWORD in .env)")
        _driver = GraphDatabase.driver(
            settings.NEO4J_URI,
            auth=(settings.NEO4J_USER, settings.NEO4J_PASSWORD),
            # Without these the driver waits ~60s+ per attempt. If Aura is
            # paused or the network is blocked, that hangs FastAPI's startup
            # event forever and the server never binds a port.
            connection_timeout=settings.NEO4J_TIMEOUT,
            connection_acquisition_timeout=settings.NEO4J_TIMEOUT,
            max_transaction_retry_time=settings.NEO4J_TIMEOUT,
        )
    return _driver


def close_driver():
    global _driver
    if _driver is not None:
        _driver.close()
        _driver = None


def run_write(query: str, **params):
    driver = get_driver()
    with driver.session(database=settings.NEO4J_DATABASE) as session:
        return session.execute_write(lambda tx: list(tx.run(query, **params)))


def run_read(query: str, **params):
    driver = get_driver()
    with driver.session(database=settings.NEO4J_DATABASE) as session:
        return session.execute_read(lambda tx: list(tx.run(query, **params)))


def ensure_constraints():
    """Call once at startup. Safe to call repeatedly (IF NOT EXISTS)."""
    statements = [
        "CREATE CONSTRAINT document_id IF NOT EXISTS FOR (d:Document) REQUIRE d.id IS UNIQUE",
        "CREATE CONSTRAINT clause_id IF NOT EXISTS FOR (c:Clause) REQUIRE c.id IS UNIQUE",
        "CREATE CONSTRAINT impact_name IF NOT EXISTS FOR (i:Impact) REQUIRE i.name IS UNIQUE",
        "CREATE CONSTRAINT persona_name IF NOT EXISTS FOR (p:Persona) REQUIRE p.name IS UNIQUE",
    ]
    driver = get_driver()
    with driver.session(database=settings.NEO4J_DATABASE) as session:
        for stmt in statements:
            session.run(stmt)
    logger.info("Neo4j constraints ensured")