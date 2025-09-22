# filename: app.py
import os
import base64
import json
import re
from io import BytesIO
from typing import Optional

from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
import requests

# Image processing
from PIL import Image, ImageChops, ImageOps
import numpy as np
import cv2
from skimage.metrics import structural_similarity as ssim

# Optional PDF support
try:
    from pdf2image import convert_from_bytes
    _PDF_AVAILABLE = True
except ImportError:
    _PDF_AVAILABLE = False

# Google Gemini SDK
import google.generativeai as genai

# ---------- Load .env ----------
load_dotenv()
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
if not GEMINI_API_KEY:
    raise RuntimeError("GEMINI_API_KEY not set in .env")

NODE_BACKEND_URL = os.getenv("NODE_BACKEND_URL", "http://localhost:5000/verify")
TEMPLATES_DIR = os.getenv("TEMPLATES_DIR", "./templates")
SIGNATURES_DIR = os.getenv("SIGNATURES_DIR", "./signatures")

genai.configure(api_key=GEMINI_API_KEY)

# ---------- FastAPI app ----------
app = FastAPI(title="Certificate OCR & Forgery Check API", version="1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # restrict in production
    allow_methods=["*"],
    allow_headers=["*"],
)


def pil_from_bytes(b: bytes) -> Image.Image:
    return Image.open(BytesIO(b)).convert("RGB")


def image_to_b64_png_bytes(img: Image.Image) -> str:
    buf = BytesIO()
    img.save(buf, format="PNG")
    return base64.b64encode(buf.getvalue()).decode("utf-8")



def error_level_analysis(image: Image.Image, quality: int = 90) -> float:
    buf = BytesIO()
    image.save(buf, format="JPEG", quality=quality)
    recompressed = Image.open(BytesIO(buf.getvalue())).convert("RGB")
    diff = ImageChops.difference(image, recompressed)
    diff_gray = diff.convert("L")
    arr = np.asarray(diff_gray).astype(np.float32) / 255.0
    score = float(np.mean(arr))
    return max(0.0, min(1.0, score))


def compute_ssim_against_templates(image: Image.Image, templates_dir: str = TEMPLATES_DIR) -> Optional[float]:
    if not os.path.isdir(templates_dir):
        return None
    img_gray = np.array(image.convert("L"))
    best = None
    for fname in os.listdir(templates_dir):
        path = os.path.join(templates_dir, fname)
        try:
            tmpl = Image.open(path).convert("L")
        except Exception:
            continue
        h, w = img_gray.shape
        tmpl_arr = np.array(ImageOps.fit(tmpl, (w, h), Image.ANTIALIAS))
        try:
            s = ssim(img_gray, tmpl_arr, data_range=tmpl_arr.max() - tmpl_arr.min())
        except Exception:
            s = float(np.corrcoef(img_gray.flatten(), tmpl_arr.flatten())[0, 1] if img_gray.size == tmpl_arr.size else 0.0)
        if best is None or s > best:
            best = s
    return float(best) if best is not None else None


def signature_match_score(image: Image.Image, signatures_dir: str = SIGNATURES_DIR) -> Optional[float]:
    if not os.path.isdir(signatures_dir):
        return None
    img_cv = cv2.cvtColor(np.array(image), cv2.COLOR_RGB2GRAY)
    img_cv = cv2.resize(img_cv, (800, int(800 * img_cv.shape[0] / img_cv.shape[1])))
    orb = cv2.ORB_create(nfeatures=1000)
    kp1, des1 = orb.detectAndCompute(img_cv, None)
    if des1 is None:
        return 0.0
    bf = cv2.BFMatcher(cv2.NORM_HAMMING, crossCheck=True)
    best_ratio = 0.0
    for fname in os.listdir(signatures_dir):
        path = os.path.join(signatures_dir, fname)
        try:
            tmpl = Image.open(path).convert("RGB")
        except Exception:
            continue
        tmpl_cv = cv2.cvtColor(np.array(tmpl), cv2.COLOR_RGB2GRAY)
        tmpl_cv = cv2.resize(tmpl_cv, (800, int(800 * tmpl_cv.shape[0] / tmpl_cv.shape[1])))
        kp2, des2 = orb.detectAndCompute(tmpl_cv, None)
        if des2 is None:
            continue
        try:
            matches = bf.match(des1, des2)
        except Exception:
            continue
        matches = sorted(matches, key=lambda x: x.distance)
        if not matches:
            continue
        good = [m for m in matches if m.distance < 60]
        ratio = len(good) / len(matches)
        if ratio > best_ratio:
            best_ratio = ratio
    return float(best_ratio) if best_ratio is not None else None



def extract_with_gemini(image_bytes: bytes):
    image_b64 = base64.b64encode(image_bytes).decode("utf-8")
    prompt = """
You are an expert OCR and information extraction system.
Check if this is an educational certificate. If yes, extract:

- Name
- Seat Number
- PRN
- Course
- Branch
- Year
- Sem
- Grand Total
- SGPI
- Status
- Statement No
- College
- Date

Return strict JSON with these keys.
"""
    model = genai.GenerativeModel("gemini-2.5-flash")
    response = model.generate_content(
        contents=[{"role": "user", "parts": [{"text": prompt}, {"mime_type": "image/png", "data": image_b64}]}]
    )
    raw = response.text.strip()
    try:
        return json.loads(raw)
    except Exception:
        m = re.search(r"\{.*\}", raw, re.DOTALL)
        if m:
            try:
                return json.loads(m.group())
            except Exception:
                return {"error": "Failed to parse OCR response."}
        return {"error": "Gemini returned non-JSON output."}



def gemini_forgery_assessment(image_bytes: bytes):
    image_b64 = base64.b64encode(image_bytes).decode("utf-8")
    prompt = """
You are a forensic visual-analysis assistant. Analyze certificate image.
Return STRICT JSON:
{
  "overall_verdict": "likely_authentic" | "likely_forged" | "uncertain",
  "scores": {
    "text_clarity": 0.0-1.0,
    "pixel_consistency": 0.0-1.0,
    "signature_integrity": 0.0-1.0,
    "stamp_integrity": 0.0-1.0,
    "layout_alignment": 0.0-1.0,
    "logical_consistency": 0.0-1.0
  },
  "explanation": "1-2 sentence summary"
}
"""
    model = genai.GenerativeModel("gemini-2.5-flash")
    response = model.generate_content(
        contents=[{"role": "user", "parts": [{"text": prompt}, {"mime_type": "image/png", "data": image_b64}]}]
    )
    raw = response.text.strip()
    try:
        return json.loads(raw)
    except Exception:
        m = re.search(r"\{.*\}", raw, re.DOTALL)
        if m:
            try:
                return json.loads(m.group())
            except Exception:
                return {"overall_verdict": "uncertain", "scores": {}, "explanation": "Failed to parse Gemini output"}
        return {"overall_verdict": "uncertain", "scores": {}, "explanation": "Gemini returned non-JSON"}



def verify_in_node_db(extracted_data: dict):
    payload = {
        "name": extracted_data.get("Name"),
        "seatNumber": extracted_data.get("Seat Number"),
        "prn": extracted_data.get("PRN")
    }
    try:
        r = requests.post(NODE_BACKEND_URL, json=payload, timeout=10)
        try:
            return r.json()
        except Exception:
            return {"error": "Node returned non-JSON", "status_code": r.status_code}
    except Exception as e:
        return {"error": f"Failed to connect Node backend: {str(e)}"}



@app.post("/extract/")
async def extract_certificate(file: UploadFile = File(...)):
    content_type = file.content_type or ""
    raw_bytes = await file.read()

  
    if content_type == "application/pdf":
        if not _PDF_AVAILABLE:
            raise HTTPException(status_code=500, detail="PDF support missing")
        pages = convert_from_bytes(raw_bytes)
        if not pages:
            raise HTTPException(status_code=400, detail="PDF empty")
        pil_img = pages[0].convert("RGB")
        image_bytes = BytesIO()
        pil_img.save(image_bytes, format="PNG")
        image_bytes = image_bytes.getvalue()
    elif content_type.startswith("image/"):
        image_bytes = raw_bytes
        try:
            pil_img = pil_from_bytes(image_bytes)
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Invalid image: {str(e)}")
    else:
        raise HTTPException(status_code=400, detail="File must be image or PDF")

    # 1) OCR extraction
    extracted = extract_with_gemini(image_bytes)
    if isinstance(extracted, dict) and extracted.get("error"):
        return JSONResponse(content={"extracted_data": extracted})

    # 2) Local forensic checks
    pil_img = pil_from_bytes(image_bytes)
    ela_score = error_level_analysis(pil_img)
    ssim_score = compute_ssim_against_templates(pil_img)
    sig_score = signature_match_score(pil_img)
    local_checks = {
        "ela_score": ela_score,
        "ssim_score_vs_templates": ssim_score,
        "signature_match_score": sig_score
    }

    # 3) Gemini forgery
    forgery_assessment = gemini_forgery_assessment(image_bytes)

    # 4) Node DB check
    db_result = verify_in_node_db(extracted if isinstance(extracted, dict) else {})

    # 5) Combined suspicion heuristic
    suspicion_components = []
    suspicion_components.append(min(1.0, ela_score * 1.0))
    if ssim_score is not None:
        suspicion_components.append(max(0.0, 1.0 - ssim_score))
    if sig_score is not None:
        suspicion_components.append(max(0.0, 1.0 - sig_score))
    gem_ver = str(forgery_assessment.get("overall_verdict", "")).lower()
    if "forged" in gem_ver:
        suspicion_components.append(1.0)
    elif "uncertain" in gem_ver:
        suspicion_components.append(0.6)
    elif "authentic" in gem_ver:
        suspicion_components.append(0.0)

    if suspicion_components:
        combined_suspicion = float(sum(suspicion_components) / len(suspicion_components))
        combined_verdict = "likely_forged" if combined_suspicion >= 0.5 else "likely_authentic"
    else:
        combined_suspicion = 0.0
        combined_verdict = "uncertain"

    result = {
        "extracted_data": extracted,
        "local_checks": local_checks,
        "forgery_assessment_gemini": forgery_assessment,
        "combined": {
            "suspicion_score": combined_suspicion,
            "verdict": combined_verdict,
            "components_used": len(suspicion_components)
        },
        "db_result": db_result
    }

    return JSONResponse(content=result)
