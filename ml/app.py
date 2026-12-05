"""OC Studio ML service: CLIP embeddings and ranking.

Phase 3 of the roadmap. Not called by the web app yet.

Endpoints (all need the header  x-api-key: <ML_API_KEY>):
  POST /embed/image  {"url": "..."}                          -> {"embedding": [512 floats]}
  POST /embed/text   {"text": "cozy autumn witch"}           -> {"embedding": [...]}
  POST /rank         {"target": [512 floats], "urls": [...]} -> {"scores": [{"url", "score"}], sorted high to low}

Never send face-claim images here: the app only embeds non-face-claim images.
"""
import io
import os
from functools import lru_cache

import httpx
import open_clip
import torch
from fastapi import Depends, FastAPI, Header, HTTPException
from PIL import Image
from pydantic import BaseModel, Field

MODEL_NAME = os.getenv("CLIP_MODEL", "ViT-B-32")          # 512-dim embeddings, matches vector(512)
PRETRAINED = os.getenv("CLIP_PRETRAINED", "laion2b_s34b_b79k")
API_KEY = os.getenv("ML_API_KEY", "")
MAX_BYTES = 10 * 1024 * 1024

app = FastAPI(title="OC Studio ML")


def require_key(x_api_key: str = Header(default="")) -> None:
    if not API_KEY or x_api_key != API_KEY:
        raise HTTPException(status_code=401, detail="bad api key")


@lru_cache(maxsize=1)
def model():
    m, _, preprocess = open_clip.create_model_and_transforms(MODEL_NAME, pretrained=PRETRAINED)
    m.eval()
    return m, preprocess, open_clip.get_tokenizer(MODEL_NAME)


async def fetch_image(url: str) -> Image.Image:
    if not url.startswith("https://"):
        raise HTTPException(400, "only https image URLs are allowed")
    async with httpx.AsyncClient(timeout=15, follow_redirects=True) as client:
        r = await client.get(url)
    if r.status_code != 200 or len(r.content) > MAX_BYTES:
        raise HTTPException(400, "could not fetch image")
    return Image.open(io.BytesIO(r.content)).convert("RGB")


def normalize(t: torch.Tensor) -> torch.Tensor:
    return t / t.norm(dim=-1, keepdim=True)


@torch.no_grad()
def embed_images(images: list[Image.Image]) -> torch.Tensor:
    m, preprocess, _ = model()
    batch = torch.stack([preprocess(i) for i in images])
    return normalize(m.encode_image(batch))


class ImageIn(BaseModel):
    url: str


class TextIn(BaseModel):
    text: str = Field(min_length=1, max_length=500)


class RankIn(BaseModel):
    target: list[float] = Field(min_length=512, max_length=512)
    urls: list[str] = Field(min_length=1, max_length=40)


@app.get("/health")
def health():
    return {"ok": True}


@app.post("/embed/image", dependencies=[Depends(require_key)])
async def embed_image(body: ImageIn):
    vec = embed_images([await fetch_image(body.url)])[0]
    return {"embedding": vec.tolist()}


@app.post("/embed/text", dependencies=[Depends(require_key)])
@torch.no_grad()
def embed_text(body: TextIn):
    m, _, tokenizer = model()
    vec = normalize(m.encode_text(tokenizer([body.text])))[0]
    return {"embedding": vec.tolist()}


@app.post("/rank", dependencies=[Depends(require_key)])
async def rank(body: RankIn):
    images, kept = [], []
    for url in body.urls:
        try:
            images.append(await fetch_image(url))
            kept.append(url)
        except HTTPException:
            continue
    if not images:
        return {"scores": []}
    target = normalize(torch.tensor(body.target).unsqueeze(0))
    sims = (embed_images(images) @ target.T).squeeze(1).tolist()
    scores = sorted(({"url": u, "score": round(s, 4)} for u, s in zip(kept, sims)), key=lambda x: -x["score"])
    return {"scores": scores}
