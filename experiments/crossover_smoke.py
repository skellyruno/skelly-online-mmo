"""Local reward-ledger experiment. No HTTP, authentication or inventory integration."""
import hashlib
import re
import secrets
import sqlite3
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path


# Illustrative allowlist, not published lore or production item IDs.
REWARDS = {"underground:demo": "cosmetic:demo", "online:demo": "web:demo"}
TOKEN = re.compile(r"[A-Za-z0-9_-]{43}", re.ASCII)
SCHEMA = """
CREATE TABLE IF NOT EXISTS claims (
    digest TEXT PRIMARY KEY, account TEXT NOT NULL, reward TEXT NOT NULL,
    expires INTEGER NOT NULL, redeemed INTEGER,
    UNIQUE(account, reward)
);
CREATE TABLE IF NOT EXISTS grants (
    account TEXT NOT NULL, reward TEXT NOT NULL, granted_at INTEGER NOT NULL,
    PRIMARY KEY(account, reward)
);
"""


def connect(path):
    return sqlite3.connect(path, timeout=5, isolation_level=None)


def digest(code):
    return hashlib.sha256(code.encode("ascii")).hexdigest()


def issue(db, account, discovery, now, ttl=3600):
    """Trusted service only: authenticate account and verify discovery upstream."""
    if not account or discovery not in REWARDS or not 1 <= ttl <= 86400:
        raise ValueError("invalid issuance")
    code = secrets.token_urlsafe(32)
    db.execute("BEGIN IMMEDIATE")
    try:
        row = db.execute("SELECT redeemed, expires FROM claims WHERE account=? AND reward=?",
                         (account, REWARDS[discovery])).fetchone()
        if row and (row[0] is not None or row[1] > now):
            db.commit()
            return None  # no duplicate issuance; expired unredeemed claims may rotate
        db.execute("DELETE FROM claims WHERE account=? AND reward=?", (account, REWARDS[discovery]))
        db.execute("INSERT INTO claims VALUES (?,?,?,?,NULL)",
                   (digest(code), account, REWARDS[discovery], now + ttl))
        db.commit()
        return code
    except BaseException:
        db.rollback()
        raise


def redeem(db, account, code, now):
    """Caller supplies authenticated account and server time, never client time."""
    if not account or not isinstance(code, str) or TOKEN.fullmatch(code) is None:
        return "invalid"
    db.execute("BEGIN IMMEDIATE")
    try:
        row = db.execute("SELECT reward, expires, redeemed FROM claims WHERE digest=? AND account=?",
                         (digest(code), account)).fetchone()
        if not row:
            result = "invalid"
        elif row[2] is not None:
            result = "already_granted"
        elif now >= row[1]:
            result = "expired"
        else:
            db.execute("INSERT INTO grants VALUES (?,?,?)", (account, row[0], now))
            db.execute("UPDATE claims SET redeemed=? WHERE digest=?", (now, digest(code)))
            result = "granted"
        db.commit()
        return result
    except BaseException:
        db.rollback()
        raise


class LedgerTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.path = str(Path(self.tmp.name) / "ledger.db")
        self.db = connect(self.path)
        self.db.executescript(SCHEMA)
        self.addCleanup(self.tmp.cleanup)
        self.addCleanup(self.db.close)

    def count(self):
        return self.db.execute("SELECT count(*) FROM grants").fetchone()[0]

    def test_account_bound_and_replay(self):
        code = issue(self.db, "A", "underground:demo", 10)
        self.assertIsNone(issue(self.db, "A", "underground:demo", 11))
        self.assertEqual(redeem(self.db, "B", code, 12), "invalid")
        self.assertEqual(self.count(), 0)
        self.assertEqual(redeem(self.db, "A", code, 12), "granted")
        self.assertEqual(redeem(self.db, "A", code, 9999), "already_granted")
        self.assertIsNone(issue(self.db, "A", "underground:demo", 9999))
        self.assertEqual(self.count(), 1)
        self.assertEqual(self.db.execute("SELECT digest FROM claims").fetchone()[0], digest(code))

    def test_expiry_and_rotation(self):
        code = issue(self.db, "A", "underground:demo", 10, 2)
        self.assertEqual(redeem(self.db, "A", code, 12), "expired")
        fresh = issue(self.db, "A", "underground:demo", 12)
        self.assertNotEqual(fresh, code)
        self.assertEqual(redeem(self.db, "A", code, 12), "invalid")
        self.assertEqual(redeem(self.db, "A", fresh, 12), "granted")

    def test_reject_bad_input(self):
        for code in (None, "", "x" * 44, "é" * 43, "x" * 43):
            self.assertEqual(redeem(self.db, "A", code, 0), "invalid")
        with self.assertRaises(ValueError):
            issue(self.db, "A", "unknown", 0)
        with self.assertRaises(ValueError):
            issue(self.db, "A", "online:demo", 0, 0)
        self.assertEqual(self.count(), 0)

    def test_two_directions(self):
        for discovery in REWARDS:
            code = issue(self.db, "A", discovery, 0)
            self.assertEqual(redeem(self.db, "A", code, 1), "granted")
        self.assertEqual(self.count(), 2)

    def test_concurrent_and_durable(self):
        code = issue(self.db, "A", "online:demo", 0)
        def worker(_):
            db = connect(self.path)
            try:
                return redeem(db, "A", code, 1)
            finally:
                db.close()
        with ThreadPoolExecutor(max_workers=8) as pool:
            results = list(pool.map(worker, range(16)))
        self.assertEqual(results.count("granted"), 1)
        self.assertEqual(results.count("already_granted"), 15)
        self.assertEqual(self.count(), 1)
        self.db.close()
        self.db = connect(self.path)
        self.addCleanup(self.db.close)
        self.assertEqual(redeem(self.db, "A", code, 2), "already_granted")
        self.assertEqual(self.count(), 1)


if __name__ == "__main__":
    unittest.main(verbosity=2)
