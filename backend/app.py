# filename: app.py
import base64
import json
import re
from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
import os
import google.generativeai as genai
from pdf2image import convert_from_bytes
from io import BytesIO
import requests  # ✅ Add this import

# ---------- CORS Setup ----------
allow_origins = ["*"]  # ✅ allow all origins (development). Restrict in production.

# ---------- Load environment variables ----------
load_dotenv()
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
if not GEMINI_API_KEY:
    raise RuntimeError("❌ GEMINI_API_KEY not set in .env")

genai.configure(api_key=GEMINI_API_KEY)

# ---------- Node.js backend URL ----------
NODE_BACKEND_URL = "http://localhost:5000/verify"

# ---------- FastAPI App ----------
app = FastAPI(
    title="Gemini OCR API",
    description="Extract certificate info from images or PDFs",
    version="1.1"
)

# ---------- Add CORS Middleware ----------
app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------- Core Function ----------
def extract_with_gemini(image_bytes: bytes):
    """Send image bytes to Gemini and extract structured JSON."""
    image_data = base64.b64encode(image_bytes).decode("utf-8")

    prompt = """
You are an expert OCR and information extraction system.
First, carefully check whether the given document is an educational marksheet or certificate.

If it is NOT an educational certificate/marksheet, return exactly:

{
  "error": "Please enter an educational certificate."
}

If it IS valid, extract the following fields:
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

Return strictly JSON only.
"""

    model = genai.GenerativeModel("gemini-2.5-flash")
    response = model.generate_content(
        contents=[
            {
                "role": "user",
                "parts": [prompt, {"mime_type": "image/png", "data": image_data}]
            }
        ]
    )

    try:
        data = json.loads(response.text.strip())
    except json.JSONDecodeError:
        match = re.search(r"\{.*\}", response.text, re.DOTALL)
        if match:
            data = json.loads(match.group())
        else:
            data = {"error": "Failed to parse OCR response."}

    return data

# ---------- Send extracted data to Node.js backend ----------
def verify_in_node_db(extracted_data: dict):
    """Send extracted data to Node.js backend for verification."""
    payload = {
        "name": extracted_data.get("Name"),
        "seatNumber": extracted_data.get("Seat Number"),
        "prn": extracted_data.get("PRN")
    }
    try:
        response = requests.post(NODE_BACKEND_URL, json=payload)
        return response.json()
    except Exception as e:
        return {"error": f"Failed to connect to Node backend: {str(e)}"}

# ---------- API Endpoint ----------
@app.post("/extract/")
async def extract_certificate(file: UploadFile = File(...)):
    """Accepts an image or PDF, extracts structured certificate info, then verifies it in Node.js DB."""
    # ✅ Handle image directly
    if file.content_type.startswith("image/"):
        image_bytes = await file.read()
        extracted_data = extract_with_gemini(image_bytes)

    # ✅ Handle PDF (convert first page only)
    elif file.content_type == "application/pdf":
        pdf_bytes = await file.read()
        try:
            pages = convert_from_bytes(pdf_bytes)
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"PDF conversion failed: {str(e)}")

        if not pages:
            raise HTTPException(status_code=400, detail="No pages found in PDF")

        buf = BytesIO()
        pages[0].save(buf, format="PNG")
        image_bytes = buf.getvalue()
        extracted_data = extract_with_gemini(image_bytes)

    else:
        raise HTTPException(status_code=400, detail="File must be an image or PDF")

    # ✅ If OCR returned error, return it immediately
    if "error" in extracted_data:
        return JSONResponse(content=extracted_data)

    # ✅ Verify extracted data in Node.js backend
    db_result = verify_in_node_db(extracted_data)

    # ✅ Return both extracted data and verification result
    return JSONResponse(content={
        "extracted_data": extracted_data,
        "db_result": db_result
    })
