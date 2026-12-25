"""Offline demonstration of a paid print line's dispatch boundary. No network I/O."""

from contextlib import contextmanager, closing
from dataclasses import dataclass
import sqlite3


@dataclass(frozen=True)
class Line:
    shop: str
    order: str
    item: str

    def key(self):
        key = self.shop, self.order, self.item
        if not all(isinstance(s, str) and s.strip() for s in key):
            raise ValueError("A shop, order and line ID are required")
        return key


@dataclass(frozen=True)
class Delivery:
    reference: int
    copies: int
    cover: str
    interior: str
    attempt: int


SCHEMA = """
CREATE TABLE IF NOT EXISTS jobs (
  id INTEGER PRIMARY KEY,
  shop TEXT NOT NULL, order_id TEXT NOT NULL, item TEXT NOT NULL,
  copies INTEGER NOT NULL CHECK(copies > 0),
  state TEXT NOT NULL CHECK(state IN ('waiting','ready','sending','review','submitted','cancelled')),
  cover TEXT, interior TEXT, attempt INTEGER NOT NULL DEFAULT 0, printer_id TEXT UNIQUE,
  UNIQUE(shop, order_id, item)
);
CREATE TABLE IF NOT EXISTS reconciliation (
  job INTEGER NOT NULL REFERENCES jobs(id), attempt INTEGER NOT NULL,
  outcome TEXT NOT NULL, evidence TEXT NOT NULL, PRIMARY KEY(job, attempt)
);
"""


class Ledger:
    """One local SQLite database. Only the claim winner may contact the printer."""

    def __init__(self, path):
        self.path = path
        with closing(sqlite3.connect(path)) as con:
            con.executescript(SCHEMA)

    @contextmanager
    def _transaction(self):
        with closing(sqlite3.connect(self.path, timeout=10)) as con:
            con.row_factory = sqlite3.Row
            with con:
                con.execute("BEGIN IMMEDIATE")
                yield con

    @staticmethod
    def _job(con, line):
        row = con.execute(
            "SELECT * FROM jobs WHERE shop=? AND order_id=? AND item=?", line.key()
        ).fetchone()
        if row is None:
            raise KeyError("Unknown paid line")
        return row

    def paid(self, line, copies):
        """Call only for a verified paid order. Replays can have new event IDs."""
        if type(copies) is not int or copies < 1:
            raise ValueError("Expected a positive copy count")
        with self._transaction() as con:
            con.execute(
                """INSERT INTO jobs(shop,order_id,item,copies,state)
                VALUES (?,?,?,?,'waiting') ON CONFLICT(shop,order_id,item) DO NOTHING""",
                (*line.key(), copies),
            )
            row = self._job(con, line)
            if row["copies"] != copies:
                # A changed order needs human review. Never silently send the old quantity.
                con.execute("UPDATE jobs SET state='review' WHERE id=? AND state IN ('waiting','ready')",
                            (row["id"],))
                return "quantity conflict"
            return row["state"]

    def ready(self, line, page_numbers, cover, interior):
        """Receive opaque, immutable PDF references from a successful preflight."""
        pages = list(page_numbers)
        if (not all(type(n) is int for n in pages) or sorted(pages) != list(range(1, 13))
                or not all(isinstance(x, str) and x.strip() for x in (cover, interior))
                or cover == interior):
            raise ValueError("Need pages 1–12 exactly once and two distinct PDF references")
        with self._transaction() as con:
            row = self._job(con, line)
            if row["state"] == "waiting":
                con.execute("UPDATE jobs SET state='ready',cover=?,interior=? WHERE id=?",
                            (cover, interior, row["id"]))
                return "ready"
            if row["cover"] != cover or row["interior"] != interior:
                con.execute("UPDATE jobs SET state='review' WHERE id=? AND state='ready'", (row["id"],))
                return "file conflict"
            return row["state"]

    def cancel_before_dispatch(self, line):
        with self._transaction() as con:
            row = self._job(con, line)
            if row["state"] not in ("waiting", "ready", "cancelled"):
                raise RuntimeError("Check printer status and resolve this order manually")
            con.execute("UPDATE jobs SET state='cancelled' WHERE id=?", (row["id"],))

    def claim(self, line):
        """Commit BEFORE the external call. A crash leaves 'sending' for review."""
        with self._transaction() as con:
            row = self._job(con, line)
            if row["state"] != "ready":
                return None
            con.execute("UPDATE jobs SET state='sending',attempt=attempt+1 WHERE id=?", (row["id"],))
            return Delivery(row["id"], row["copies"], row["cover"], row["interior"], row["attempt"] + 1)

    def finish(self, delivery, printer_id=None):
        """Timeout or ambiguous response? Omit the printer ID to block retries."""
        if printer_id is not None and (not isinstance(printer_id, str) or not printer_id.strip()):
            raise ValueError("Invalid printer ID")
        with self._transaction() as con:
            changed = con.execute(
                """UPDATE jobs SET state=?,printer_id=?
                WHERE id=? AND state='sending' AND attempt=?""",
                ("submitted" if printer_id else "review", printer_id,
                 delivery.reference, delivery.attempt),
            ).rowcount
            if changed != 1:
                raise RuntimeError("Stale delivery or already resolved")

    def reconcile(self, line, attempt, evidence, *, printer_id=None, confirmed_absent=False):
        """Human-only resolution after the old worker has stopped and the provider has checked."""
        if not isinstance(evidence, str) or not evidence.strip() or type(confirmed_absent) is not bool:
            raise ValueError("A provider evidence reference is required")
        if printer_id is not None and (not isinstance(printer_id, str) or not printer_id.strip()):
            raise ValueError("Invalid printer ID")
        if confirmed_absent == (printer_id is not None):
            raise ValueError("Record either a printer ID or explicit confirmation of absence")
        with self._transaction() as con:
            row = self._job(con, line)
            if (row["state"] not in ("sending", "review") or row["attempt"] == 0
                    or row["attempt"] != attempt):
                raise RuntimeError("No matching uncertain dispatch")
            outcome = "ready" if confirmed_absent else "submitted"
            con.execute("INSERT INTO reconciliation VALUES(?,?,?,?)",
                        (row["id"], attempt, outcome, evidence))
            con.execute("UPDATE jobs SET state=?,printer_id=? WHERE id=?", (outcome, printer_id, row["id"]))

    def status(self, line):
        with self._transaction() as con:
            return dict(self._job(con, line))
