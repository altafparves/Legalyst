"""Embedding-only KBLI matcher accuracy on data/kbli_eval.csv.

Run from the repo root with GEMINI_API_KEY set (it is read from the environment or a .env file):
    python scripts/eval_embedding.py
"""
import csv
import os

import numpy as np

try:
    from dotenv import load_dotenv

    load_dotenv()
except ImportError:
    pass

from google import genai
from google.genai import types

MODEL = os.environ.get("GEMINI_EMBED_MODEL", "gemini-embedding-001")
DIM = int(os.environ.get("GEMINI_EMBED_DIM", "1536"))

with open("data/kbli_eval.csv", encoding="utf-8") as f:
    evals = list(csv.DictReader(f))
with open("data/kbli_2025.csv", encoding="utf-8") as f:
    codes = [row[0] for row in list(csv.reader(f))[1:]]

vectors = np.load("data/kbli_vectors.npy")
assert vectors.shape[0] == len(codes), "kbli_vectors.npy is out of date with kbli_2025.csv"

client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])
res = client.models.embed_content(
    model=MODEL,
    contents=[e["description"] for e in evals],
    config=types.EmbedContentConfig(task_type="RETRIEVAL_QUERY", output_dimensionality=DIM),
)
queries = np.array([e.values for e in res.embeddings], dtype=np.float32)
queries /= np.linalg.norm(queries, axis=1, keepdims=True)

top3 = np.argsort(-(queries @ vectors.T), axis=1)[:, :3]
expected = [e["expected_kode"] for e in evals]
top1 = sum(codes[t[0]] == x for t, x in zip(top3, expected))
hit3 = sum(x in [codes[i] for i in t] for t, x in zip(top3, expected))
n = len(evals)
print(f"rows={n}  top1={top1}/{n} ({top1 / n:.0%})  top3={hit3}/{n} ({hit3 / n:.0%})")
