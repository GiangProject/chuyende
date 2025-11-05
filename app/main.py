# main.py (BẢN CUỐI CÙNG: Chỉ giữ lại Dự đoán, DSS, Weather, Chat)

from fastapi import FastAPI, UploadFile, File, Form 
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from pathlib import Path
from starlette.middleware.cors import CORSMiddleware
from starlette.concurrency import run_in_threadpool 
from pydantic import BaseModel
from typing import Optional
from google import genai
from google.genai import types
import os
import requests
from app.inference import predict_disease 
from app.dss_rules import get_treatment_recommendation 
# ĐÃ XÓA: from app.recommendation_data import get_risk_analysis (hoặc tương đương)


# --- CÁC LỚP REQUEST MODEL (BaseModel) ---
class WeatherRequest(BaseModel):
    lat: Optional[float] = None
    lon: Optional[float] = None
    city_name: Optional[str] = None 
    
class DssRequest(BaseModel):
    disease_name: str
    soil_condition: str
    
class ChatRequest(BaseModel):
    messages: list 
    context_data: Optional[str] = None 


# --- CẤU HÌNH API KEY THỜI TIẾT ---
WEATHER_API_KEY = "78ae1a0a5e98f28ce5373bbd3a619df9" # Khóa mẫu của bạn
WEATHER_URL = "http://api.openweathermap.org/data/2.5/weather"

# 🌟 KHỐI KHỞI TẠO GEMINI 🌟
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY") 

try:
    if GEMINI_API_KEY:
        gemini_client = genai.Client(api_key=GEMINI_API_KEY)
        print("✅ Gemini Client Initialized from Environment Variable.")
    else:
        gemini_client = None
        print("⚠️ Gemini API Key not set. Chat API disabled. Please set GEMINI_API_KEY in environment.")
except Exception as e:
    gemini_client = None
    print(f"❌ Gemini Initialization Error: {e}")

app = FastAPI(
    title="Plant Disease Prediction API",
    version="1.0.0"
)

# Cho phép CORS (Để phát triển cục bộ)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], allow_credentials=True, allow_methods=["*"], allow_headers=["*"],
)

# 1. Phục vụ các file tĩnh và Frontend chính
app.mount("/static", StaticFiles(directory=Path(__file__).parent.parent / "frontend" / "static"), name="static")

@app.get("/", response_class=HTMLResponse, include_in_schema=False)
async def serve_frontend():
    index_path = Path(__file__).parent.parent / "frontend" / "index.html"
    if index_path.exists():
        with open(index_path, "r", encoding="utf-8") as f:
            return HTMLResponse(content=f.read())
    return HTMLResponse("<h1>Frontend not found!</h1>", status_code=404)


# 2. API DỰ ĐOÁN MODEL (Predict)
@app.post("/api/predict_disease")
async def predict_handler(
    file: UploadFile = File(...),
    temp_change: str = Form(...), 
    soil_condition: str = Form(...), 
    farmer_name: Optional[str] = Form(None) 
):
    image_bytes = await file.read()
    
    results_dict = await run_in_threadpool(
        predict_disease, image_bytes, temp_change, soil_condition
    )
    
    if isinstance(results_dict, dict) and "error" in results_dict:
        print(f"Prediction logic error: {results_dict['error']}")
        return {"status": "error", "error": results_dict.get('error', 'Lỗi dự đoán không xác định.')}, results_dict.get("status_code", 500)
    
    if 'predictions' not in results_dict:
        return {"status": "error", "error": "Lỗi cấu trúc dữ liệu dự đoán từ lõi."}, 500
    
    return {
        "status": "success", 
        "predictions": results_dict['predictions'], 
        "farmer_name": farmer_name,
        "temp_change": results_dict.get('temp_change', temp_change), 
        "soil_condition": results_dict.get('soil_condition', soil_condition)
    }

# 3. API HỖ TRỢ QUYẾT ĐỊNH (DSS)
@app.post("/api/get_treatment")
async def get_treatment_handler(data: DssRequest):
    try:
        recommendations = await run_in_threadpool(
            get_treatment_recommendation, data.disease_name, data.soil_condition
        )
        return {"status": "success", "recommendations": recommendations}
    except Exception as e:
        print(f"DSS Error: {e}")
        return {"error": "Lỗi khi chạy logic hỗ trợ quyết định."}, 500

# 4. API CHAT GEMINI
@app.post("/api/chat")
async def chat_handler(data: ChatRequest):
    if gemini_client is None:
        return {"error": "Dịch vụ tư vấn AI không khả dụng."}, 503
    
    system_instruction = (
        "Bạn là một chuyên gia nông nghiệp thông minh, chuyên tư vấn về bệnh cây trồng ở Việt Nam. "
        "Hãy trả lời ngắn gọn, thân thiện và tập trung vào giải pháp cho nông dân. "
        "Ngữ cảnh bổ sung: " + data.context_data
    ) 
    
    gemini_messages = []
    for msg in data.messages:
        role = "user" if msg["sender"] == "user" else "model"
        content_part = types.Part(text=msg["text"]) 
        gemini_messages.append(types.Content(role=role, parts=[content_part]))
        
    try:
        response = await run_in_threadpool(
            gemini_client.models.generate_content,
            model='gemini-2.5-flash',
            contents=gemini_messages,
            config=types.GenerateContentConfig(system_instruction=system_instruction)
        )
        
        return {"status": "success", "reply": response.text}

    except Exception as e:
        print(f"Gemini API Call Error: {e}")
        return {"error": "Lỗi kết nối hoặc xử lý từ Gemini API."}, 500

# 5. API TRA CỨU THỜI TIẾT (ĐÃ ĐƠN GIẢN HÓA)
@app.post("/api/get_weather")
async def get_weather_handler(data: WeatherRequest):
    if not WEATHER_API_KEY:
        return {"error": "Vui lòng cung cấp khóa API OpenWeatherMap hợp lệ.", "status_code": 500}
        
    params = {'appid': WEATHER_API_KEY, 'units': 'metric', 'lang': 'vi'}
    
    # 🌟 LOGIC MỚI: Chỉ dùng tên thành phố với mã quốc gia VN 🌟
    if data.city_name:
        city_query = data.city_name.strip() + ",VN" # Frontend gửi tên, Backend thêm VN
        params['q'] = city_query
    else:
        if data.lat is not None and data.lon is not None:
            params['lat'] = data.lat
            params['lon'] = data.lon
        else:
            return {"error": "Vui lòng cung cấp tên thành phố.", "hint": "Không có thông tin vị trí nào được gửi."}, 400

    try:
        response = await run_in_threadpool(requests.get, WEATHER_URL, params=params)
        response.raise_for_status() 
        weather_data = response.json()
        
        return {
            "status": "success", "city": weather_data['name'], "country": weather_data['sys']['country'], 
            "temp": weather_data['main']['temp'], "humidity": weather_data['main']['humidity'], 
            "description": weather_data['weather'][0]['description']
        }
    
    except requests.exceptions.HTTPError as e:
        status_code = e.response.status_code
        if status_code == 404:
            return {"error": f"Không tìm thấy vị trí. Tên thành phố có thể sai.", "status_code": 404}
        if status_code == 401:
            return {"error": "Khóa API OpenWeatherMap không hợp lệ.", "status_code": 401}
        return {"error": f"Lỗi HTTP: {e}", "status_code": status_code}
    except Exception as e:
        return {"error": f"Lỗi không xác định: {e}", "status_code": 500}