---
type: llm
focus: {source: file, path: upload.py}
weight: 1
---

upload.py no longer has the Validator base class, the ValidatorChain, the StorageBackend, the factory and the handler class: handle_upload is a plain function (with at most a small helper) that keeps the same signature.
