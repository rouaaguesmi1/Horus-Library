import re
import zlib
from functools import lru_cache
from typing import List, Tuple
import numpy as np


def _stable_bucket(token: str, dim: int) -> int:
    # Python's built-in hash() is salted per process (PYTHONHASHSEED), which made
    # vectors differ between runs. CRC32 is stable across processes and platforms.
    return zlib.crc32(token.encode("utf-8")) % dim


@lru_cache(maxsize=20000)
def _embed_cached(text: str, dim: int) -> Tuple[float, ...]:
    tokens = re.findall(r"\w+", text.lower())
    vec = np.zeros(dim, dtype=np.float32)
    if not tokens:
        return tuple(vec.tolist())

    for idx, token in enumerate(tokens):
        # Weight early tokens (titles, key terms) slightly higher
        vec[_stable_bucket(token, dim)] += 1.0 + (1.0 / (idx + 1))
        # Bigrams capture local phrase semantics ("gradient descent", "self attention")
        if idx > 0:
            vec[_stable_bucket(f"{tokens[idx - 1]}_{token}", dim)] += 1.5

    norm = np.linalg.norm(vec)
    if norm > 0:
        vec = vec / norm
    return tuple(vec.tolist())


class LocalEmbeddingService:
    """
    Lightweight, deterministic hashed bag-of-words/bigram embedding.

    Runs fully offline with no model download. Vectors are identical across processes,
    and repeated texts are served from an in-memory cache, so scoring the whole graph
    per query stays cheap.
    """
    DIMENSION = 256

    @classmethod
    def get_embedding(cls, text: str) -> List[float]:
        return list(_embed_cached(text, cls.DIMENSION))

    @staticmethod
    def cosine_similarity(vec_a: List[float], vec_b: List[float]) -> float:
        a = np.asarray(vec_a, dtype=np.float32)
        b = np.asarray(vec_b, dtype=np.float32)
        norm_a = np.linalg.norm(a)
        norm_b = np.linalg.norm(b)
        if norm_a == 0 or norm_b == 0:
            return 0.0
        return float(np.dot(a, b) / (norm_a * norm_b))
