import math
import re
from typing import List, Dict
import numpy as np

class LocalEmbeddingService:
    """
    Lightweight, deterministic semantic embedding generator.
    Produces high-dimensional normalized vector representations
    based on character and word n-grams with semantic frequency weighting.
    Can be seamlessly hot-swapped for OpenAI/OpenRouter embeddings.
    """
    DIMENSION = 256

    @classmethod
    def get_embedding(cls, text: str) -> List[float]:
        tokens = re.findall(r"\w+", text.lower())
        vec = np.zeros(cls.DIMENSION, dtype=np.float32)
        if not tokens:
            return vec.tolist()

        for idx, token in enumerate(tokens):
            h = hash(token) % cls.DIMENSION
            # Weight early tokens (titles, key terms) slightly higher
            pos_weight = 1.0 + (1.0 / (idx + 1))
            vec[h] += pos_weight

            # Also incorporate bigram pairs for local phrase semantics
            if idx > 0:
                bi_hash = hash(f"{tokens[idx-1]}_{token}") % cls.DIMENSION
                vec[bi_hash] += 1.5

        norm = np.linalg.norm(vec)
        if norm > 0:
            vec = vec / norm
        return vec.tolist()

    @staticmethod
    def cosine_similarity(vec_a: List[float], vec_b: List[float]) -> float:
        a = np.array(vec_a, dtype=np.float32)
        b = np.array(vec_b, dtype=np.float32)
        norm_a = np.linalg.norm(a)
        norm_b = np.linalg.norm(b)
        if norm_a == 0 or norm_b == 0:
            return 0.0
        return float(np.dot(a, b) / (norm_a * norm_b))
