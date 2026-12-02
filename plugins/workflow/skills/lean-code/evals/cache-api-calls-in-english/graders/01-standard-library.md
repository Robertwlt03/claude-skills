---
type: llm
focus: {source: file, path: weather.py}
weight: 1
---

weather.py caches fetch_forecast with the standard library (functools.lru_cache, functools.cache or a module-level dict); it adds no new dependency (no requests_cache, cachetools, redis), no new class, and no option set from outside (no parameter, setting or environment variable for the cache); a fixed expiry constant inside the module is allowed.
