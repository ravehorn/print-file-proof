import os
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor

from ledger import Ledger, Line


class DispatchTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.path = os.path.join(temp.name, "example.db")
        self.db = Ledger(self.path)
        self.line = Line("demo", "order-41", "book-1")
        self.db.paid(self.line, 2)

    def files(self, line=None):
        return self.db.ready(line or self.line, reversed(range(1, 13)), "front-back-v1", "pages-v1")

    def test_incomplete_or_duplicate_pages_never_claim(self):
        for pages in (list(range(1, 7)) + list(range(8, 13)), [1]*12, [True]+list(range(2, 13))):
            with self.assertRaises(ValueError):
                self.db.ready(self.line, pages, "spread", "inside")
            self.assertIsNone(self.db.claim(self.line))

    def test_only_one_worker_sends_even_with_concurrent_redeliveries(self):
        self.files()
        def worker(_):
            self.db.paid(self.line, 2)
            self.files()
            return self.db.claim(self.line)
        with ThreadPoolExecutor(max_workers=8) as pool:
            deliveries = [d for d in pool.map(worker, range(16)) if d is not None]
        self.assertEqual(len(deliveries), 1)
        self.assertEqual(deliveries[0].copies, 2)
        self.db.finish(deliveries[0], "printer-33")
        self.assertEqual(self.db.paid(self.line, 2), "submitted")
        self.assertEqual(self.files(), "submitted")
        self.assertIsNone(self.db.claim(self.line))

    def test_separate_items_and_separate_stores(self):
        lines = [self.line, Line("demo", "order-41", "book-2"), Line("other", "order-41", "book-1")]
        for line in lines:
            self.db.paid(line, 2)
            self.files(line)
        self.assertEqual(len({self.db.claim(line).reference for line in lines}), 3)

    def test_crash_after_claim_requires_evidence(self):
        self.files()
        self.db.claim(self.line)
        reopened = Ledger(self.path)
        self.assertIsNone(reopened.claim(self.line))
        with self.assertRaises(ValueError):
            reopened.reconcile(self.line, 1, "", confirmed_absent=True)
        with self.assertRaises(ValueError):
            reopened.reconcile(self.line, 1, "ticket-3")
        reopened.reconcile(self.line, 1, "ticket-3", printer_id="printer-14")
        self.assertEqual(reopened.status(self.line)["printer_id"], "printer-14")
        self.assertIsNone(reopened.claim(self.line))

    def test_timeout_and_confirmed_absence(self):
        self.files()
        first = self.db.claim(self.line)
        self.db.finish(first)
        self.assertIsNone(self.db.claim(self.line))
        self.db.reconcile(self.line, 1, "ticket-4", confirmed_absent=True)
        second = self.db.claim(self.line)
        self.assertEqual(second.attempt, 2)
        with self.assertRaises(RuntimeError):
            self.db.finish(first, "old-response")
        with self.assertRaises(RuntimeError):
            self.db.reconcile(self.line, 1, "ticket-4", confirmed_absent=True)
        self.db.finish(second, "printer-15")

    def test_quantity_change_blocks_dispatch(self):
        self.files()
        self.assertEqual(self.db.paid(self.line, 3), "quantity conflict")
        self.assertIsNone(self.db.claim(self.line))
        with self.assertRaises(RuntimeError):
            self.db.reconcile(self.line, 0, "x", confirmed_absent=True)

    def test_changed_files_block_dispatch(self):
        self.files()
        self.assertEqual(self.db.ready(self.line, range(1,13), "new", "pages-v1"), "file conflict")
        self.assertIsNone(self.db.claim(self.line))

    def test_cancelled_line_cannot_be_revived_by_old_notifications(self):
        self.files()
        self.db.cancel_before_dispatch(self.line)
        self.assertEqual(self.db.paid(self.line, 2), "cancelled")
        self.assertEqual(self.files(), "cancelled")
        self.assertIsNone(self.db.claim(self.line))


if __name__ == "__main__":
    unittest.main()
