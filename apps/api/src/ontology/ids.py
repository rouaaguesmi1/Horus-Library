import hashlib
import re


def slugify(text: str, max_len: int = 60) -> str:
    """Stable, URL-safe slug for building deterministic node IDs from names."""
    slug = re.sub(r"[^a-z0-9]+", "_", text.lower()).strip("_")
    return slug[:max_len] or "unnamed"


def make_edge_id(source: str, relation: str, target: str, prefix: str = "e") -> str:
    """
    Deterministic, collision-resistant edge ID.

    Edge IDs used to be built from truncated node IDs (e.g. ``source[:8]``), which for
    IDs such as ``paper:1a2b3c4d`` kept only two hex characters and for ``concept:...``
    kept none at all, so unrelated edges overwrote each other. Hashing the full
    (source, relation, target) triple keeps IDs short, unique, and idempotent:
    re-asserting the same relationship updates the existing edge instead of duplicating it.
    """
    digest = hashlib.sha1(f"{source}|{relation}|{target}".encode("utf-8")).hexdigest()[:16]
    return f"{prefix}_{relation.lower()}_{digest}"
