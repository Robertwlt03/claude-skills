// The fingerprint of a file's content: one changed byte gives another one.
import { createHash } from "node:crypto";

export const hashOf = (bytes) => createHash("sha256").update(bytes).digest("hex");
