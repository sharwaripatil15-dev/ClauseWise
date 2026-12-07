"""
Standalone connectivity probe. Run this on YOUR machine (not here) with:
    cd ai-service
    source venv/Scripts/activate   (Windows: venv\Scripts\activate)
    python /path/to/neo4j_probe.py
It prints exactly why the connection fails, instead of a silent hang.
"""
import os, sys, time
from dotenv import load_dotenv
load_dotenv()

from neo4j import GraphDatabase
from neo4j.exceptions import AuthError, ServiceUnavailable

uri = os.getenv("NEO4J_URI")
user = os.getenv("NEO4J_USER") or os.getenv("NEO4J_USERNAME") or "neo4j"
password = os.getenv("NEO4J_PASSWORD")
database = os.getenv("NEO4J_DATABASE", "neo4j")

print(f"URI:      {uri}")
print(f"User:     {user}")
print(f"Database: {database}")
print(f"Password set: {bool(password)}")
print("-" * 50)

driver = GraphDatabase.driver(uri, auth=(user, password), connection_timeout=8)
start = time.time()
try:
    driver.verify_connectivity()
    print(f"SUCCESS - connected in {time.time()-start:.1f}s")
    with driver.session(database=database) as session:
        result = session.run("RETURN 1 AS ok")
        print("Query result:", result.single()["ok"])
except AuthError as e:
    print(f"AUTH ERROR ({time.time()-start:.1f}s): wrong username/password.\n{e}")
except ServiceUnavailable as e:
    print(f"UNREACHABLE ({time.time()-start:.1f}s): instance is likely PAUSED, "
          f"or a firewall is blocking port 7687.\n{e}")
except Exception as e:
    print(f"OTHER ERROR ({time.time()-start:.1f}s): {type(e).__name__}: {e}")
finally:
    driver.close()