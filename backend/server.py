from fastapi import FastAPI, APIRouter, UploadFile, File, Form, HTTPException
from fastapi.responses import FileResponse, StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone
import PyPDF2
from pdf2image import convert_from_path
from PIL import Image
import io
import tempfile
import shutil
import base64

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")

TEMP_DIR = Path("/tmp/pdf_studio")
TEMP_DIR.mkdir(exist_ok=True)

class UnlockPDFRequest(BaseModel):
    password: str

class ConvertPDFResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    page_num: int
    image_data: str
    format: str

class CropRequest(BaseModel):
    image_data: str
    x: int
    y: int
    width: int
    height: int
    format: str = "png"

@api_router.get("/")
async def root():
    return {"message": "PDF Crop & Convert Studio API"}

@api_router.post("/upload_pdf")
async def upload_pdf(file: UploadFile = File(...)):
    try:
        if not file.filename.endswith('.pdf'):
            raise HTTPException(status_code=400, detail="Only PDF files are allowed")
        
        file_id = str(uuid.uuid4())
        file_path = TEMP_DIR / f"{file_id}.pdf"
        
        with open(file_path, "wb") as f:
            content = await file.read()
            f.write(content)
        
        try:
            pdf_reader = PyPDF2.PdfReader(str(file_path))
            is_encrypted = pdf_reader.is_encrypted
            page_count = len(pdf_reader.pages) if not is_encrypted else 0
        except Exception:
            is_encrypted = False
            page_count = 0
        
        return {
            "file_id": file_id,
            "filename": file.filename,
            "is_encrypted": is_encrypted,
            "page_count": page_count
        }
    except Exception as e:
        logging.error(f"Error uploading PDF: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.post("/unlock_pdf/{file_id}")
async def unlock_pdf(file_id: str, password: str = Form(...)):
    try:
        file_path = TEMP_DIR / f"{file_id}.pdf"
        if not file_path.exists():
            raise HTTPException(status_code=404, detail="File not found")
        
        pdf_reader = PyPDF2.PdfReader(str(file_path))
        
        if not pdf_reader.is_encrypted:
            return {"success": True, "message": "PDF is not encrypted", "page_count": len(pdf_reader.pages)}
        
        if pdf_reader.decrypt(password) == 0:
            raise HTTPException(status_code=400, detail="Invalid password")
        
        unlocked_path = TEMP_DIR / f"{file_id}_unlocked.pdf"
        pdf_writer = PyPDF2.PdfWriter()
        
        for page in pdf_reader.pages:
            pdf_writer.add_page(page)
        
        with open(unlocked_path, "wb") as output_file:
            pdf_writer.write(output_file)
        
        os.replace(unlocked_path, file_path)
        
        return {"success": True, "message": "PDF unlocked successfully", "page_count": len(pdf_reader.pages)}
    except HTTPException:
        raise
    except Exception as e:
        logging.error(f"Error unlocking PDF: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.post("/pdf_to_images/{file_id}")
async def pdf_to_images(
    file_id: str,
    format: str = Form("png"),
    dpi: int = Form(150),
    pages: Optional[str] = Form(None)
):
    try:
        file_path = TEMP_DIR / f"{file_id}.pdf"
        if not file_path.exists():
            raise HTTPException(status_code=404, detail="File not found")
        
        if dpi < 50 or dpi > 300:
            raise HTTPException(status_code=400, detail="DPI must be between 50 and 300")
        
        if format not in ["jpg", "png", "webp"]:
            raise HTTPException(status_code=400, detail="Format must be jpg, png, or webp")
        
        page_list = None
        if pages:
            page_list = [int(p) for p in pages.split(",")]
        
        images = convert_from_path(str(file_path), dpi=dpi, poppler_path='/usr/bin')
        
        results = []
        for idx, image in enumerate(images, start=1):
            if page_list and idx not in page_list:
                continue
            
            buffer = io.BytesIO()
            if format == "jpg":
                image.convert("RGB").save(buffer, format="JPEG", quality=90)
            elif format == "webp":
                image.save(buffer, format="WEBP", quality=90)
            else:
                image.save(buffer, format="PNG")
            
            buffer.seek(0)
            image_base64 = base64.b64encode(buffer.read()).decode("utf-8")
            
            results.append({
                "page_num": idx,
                "image_data": f"data:image/{format};base64,{image_base64}",
                "format": format
            })
        
        return {"images": results}
    except HTTPException:
        raise
    except Exception as e:
        logging.error(f"Error converting PDF to images: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.post("/crop_image")
async def crop_image(request: CropRequest):
    try:
        image_data = request.image_data.split(",")[1]
        image_bytes = base64.b64decode(image_data)
        
        image = Image.open(io.BytesIO(image_bytes))
        
        cropped_image = image.crop((request.x, request.y, request.x + request.width, request.y + request.height))
        
        buffer = io.BytesIO()
        if request.format == "jpg":
            cropped_image.convert("RGB").save(buffer, format="JPEG", quality=90)
        elif request.format == "webp":
            cropped_image.save(buffer, format="WEBP", quality=90)
        else:
            cropped_image.save(buffer, format="PNG")
        
        buffer.seek(0)
        cropped_base64 = base64.b64encode(buffer.read()).decode("utf-8")
        
        return {
            "image_data": f"data:image/{request.format};base64,{cropped_base64}",
            "format": request.format
        }
    except Exception as e:
        logging.error(f"Error cropping image: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.delete("/cleanup/{file_id}")
async def cleanup_file(file_id: str):
    try:
        file_path = TEMP_DIR / f"{file_id}.pdf"
        if file_path.exists():
            os.remove(file_path)
        return {"message": "File cleaned up successfully"}
    except Exception as e:
        logging.error(f"Error cleaning up file: {e}")
        raise HTTPException(status_code=500, detail=str(e))

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
    if TEMP_DIR.exists():
        shutil.rmtree(TEMP_DIR, ignore_errors=True)