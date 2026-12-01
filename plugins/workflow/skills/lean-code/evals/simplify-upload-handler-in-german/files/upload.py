import os
from abc import ABC, abstractmethod

UPLOAD_DIR = "uploads"
MAX_BYTES = 5 * 1024 * 1024
ALLOWED = {".png", ".jpg", ".jpeg", ".pdf"}


class Validator(ABC):
    @abstractmethod
    def validate(self, name: str, data: bytes) -> None: ...


class SizeValidator(Validator):
    def validate(self, name, data):
        if len(data) > MAX_BYTES:
            raise ValueError("file too large")


class TypeValidator(Validator):
    def validate(self, name, data):
        if os.path.splitext(name)[1].lower() not in ALLOWED:
            raise ValueError("file type not allowed")


class PathValidator(Validator):
    def validate(self, name, data):
        if os.path.basename(name) != name or name.startswith("."):
            raise ValueError("invalid file name")


class ValidatorChain:
    def __init__(self, validators):
        self.validators = validators

    def run(self, name, data):
        for validator in self.validators:
            validator.validate(name, data)


class StorageBackend(ABC):
    @abstractmethod
    def save(self, name: str, data: bytes) -> str: ...


class LocalStorage(StorageBackend):
    def __init__(self, root=UPLOAD_DIR):
        self.root = root

    def save(self, name, data):
        os.makedirs(self.root, exist_ok=True)
        path = os.path.join(self.root, name)
        with open(path, "wb") as f:
            f.write(data)
        return path


class UploadHandlerFactory:
    @staticmethod
    def create(root=UPLOAD_DIR):
        chain = ValidatorChain([SizeValidator(), TypeValidator(), PathValidator()])
        return UploadHandler(chain, LocalStorage(root))


class UploadHandler:
    def __init__(self, chain, storage):
        self.chain = chain
        self.storage = storage

    def handle(self, name, data):
        self.chain.run(name, data)
        return self.storage.save(name, data)


def handle_upload(name: str, data: bytes, root: str = UPLOAD_DIR) -> str:
    return UploadHandlerFactory.create(root).handle(name, data)


def legacy_export(rows):
    # Old CSV export, no longer called anywhere.
    return "\n".join(";".join(str(c) for c in row) for row in rows)
