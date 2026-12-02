# Product page is slow

The product service reads from Postgres on every request (p95 420 ms).

Option A, cache-aside: the product service checks Redis first; on a miss it reads Postgres and
writes the result to Redis with a 5 minute TTL. On a product update the admin service deletes the
Redis key.

Option B, read-through: the product service only talks to a caching proxy, which reads Postgres
on a miss. On a product update the admin service publishes ProductChanged to the event bus and the
proxy drops its entry. The product service no longer knows about the cache.
