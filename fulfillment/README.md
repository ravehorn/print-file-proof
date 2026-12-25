# What happens if the printer never replies?

Reloading clears the browser sample. A real order must survive a refresh, two workers racing for the same job, or a server restart. This separate, offline Python example exercises those cases against a temporary SQLite database.

Run from this directory with Python 3.9 or newer. No packages, credentials or external services are required.

```sh
python3 -B -m unittest -v
```

A verified paid line with two identical copies becomes one logical dispatch with quantity two. A second customized line on the same order retains its own identity. The key is the shop, order and line ID, so a replay with a different event ID still reaches the same record.

1. Record a paid line. Wait for the preflight process to supply a 12-page manifest and two immutable file references.
2. Commit the claim to disk **before** calling a printer. Only one worker receives a dispatch. A printer job ID closes the dispatch.
3. If the printer might have accepted it, stop. A timeout stays in review and a crash stays in sending. Neither can be picked up automatically.
4. Stop the old worker, check the provider and record the evidence. Link a found job or, only after explicit confirmation that nothing was created, allow a new attempt. A stale response cannot finish a later attempt.

This illustrates a safety property, not an exactly-once guarantee from an external API. The example uses synthetic IDs and no customer data. It assumes verified payment and preflight inputs, one durable local database, an immutable design per line and one print item per dispatch. A live adapter would need to verify Shopify signatures, recheck changes and cancellations, protect files, group items for shared shipping when appropriate, validate the printer's format, reconcile tracking and alert an operator to exceptions. The sample never makes a purchase.
