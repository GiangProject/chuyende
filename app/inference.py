# app/inference.py

import numpy as np
import json
from PIL import Image
import torch
from torchvision import transforms
from io import BytesIO
import os 
import warnings

warnings.filterwarnings("ignore", category=torch.jit.TracerWarning)
warnings.filterwarnings("ignore", category=UserWarning)

# --- Cấu hình ---
MODEL_PATH = "data/model_traced.pt" 
METADATA_PATH = "data/model_metadata.json"
INPUT_SIZE = 224

# --- 1. ĐỊNH NGHĨA BIẾN ĐỔI ẢNH (Pre-compile Transforms) ---
PREPROCESS_TRANSFORMS = transforms.Compose([
    transforms.Resize((INPUT_SIZE, INPUT_SIZE)),
    transforms.ToTensor(), # KHÔNG DÙNG Normalize
])

# --- 2. TẢI METADATA & MÔ HÌNH (Lưu kết quả vào biến global) ---
CLASS_NAMES = []; NUM_CLASSES = 0; MODEL = None
current_dir = os.path.dirname(os.path.abspath(__file__))

try:
    # Tải Metadata
    metadata_full_path = os.path.join(current_dir, '..', METADATA_PATH)
    with open(metadata_full_path, 'r') as f:
        METADATA = json.load(f)
    CLASS_NAMES = METADATA.get('class_names', [])
    NUM_CLASSES = len(CLASS_NAMES)
    print(f"✅ Metadata loaded successfully: {NUM_CLASSES} classes.")

    # Tải Mô hình TorchScript
    device = torch.device('cpu') 
    model_full_path = os.path.join(current_dir, '..', MODEL_PATH)
    if os.path.exists(model_full_path):
        MODEL = torch.jit.load(model_full_path, map_location=device)
        MODEL.eval() 
        print("✅ Model TorchScript loaded successfully!")
    else:
        raise FileNotFoundError(f"Model file NOT found at: {model_full_path}")

except FileNotFoundError as fnf_e:
    print(f"FATAL ERROR: {fnf_e}")
except Exception as e:
    print(f"FATAL ERROR: Failed to load model. Details: {e}")


def preprocess_image(image: Image.Image) -> torch.Tensor:
    """Xử lý tiền đề hình ảnh bằng transforms đã định nghĩa sẵn."""
    image = image.convert("RGB")
    return PREPROCESS_TRANSFORMS(image).unsqueeze(0)


def predict_disease(image_bytes: bytes, temp_change: str, soil_condition: str):
    """
    Chạy dự đoán trên mô hình TorchScript và trả về kèm tham số môi trường.
    """
    if MODEL is None or not CLASS_NAMES:
        return {"error": "Model service unavailable or metadata missing.", "status_code": 503} 
    
    try:
        image = Image.open(BytesIO(image_bytes))
        input_tensor = preprocess_image(image)

        with torch.no_grad():
            outputs = MODEL(input_tensor)
            probabilities = torch.nn.functional.softmax(outputs[0], dim=0).cpu().numpy()

        top_3_indices = np.argsort(probabilities)[::-1][:3]
        top_3_preds = []
        
        for i in top_3_indices:
            top_3_preds.append({
                "class_name": CLASS_NAMES[i],
                "confidence": round(float(probabilities[i]) * 100, 2)
            })
            
        return {
            "predictions": top_3_preds,
            "temp_change": temp_change,
            "soil_condition": soil_condition
        }
            
    except Exception as e:
        print(f"Prediction Error: {e}")
        return {"error": str(e), "status_code": 500}