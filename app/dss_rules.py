# app/dss_rules.py

def get_treatment_recommendation(disease_name: str, soil_condition: str) -> dict:
    """
    Trả về khuyến nghị xử lý và thuốc dựa trên bệnh và điều kiện đất.
    """
    
    # --- CÁC QUY TẮC CỨNG (RULE-BASED LOGIC) ---
    
    if disease_name == "Septoria_Blight":
        action = "Kiểm soát độ ẩm và loại bỏ lá bệnh."
        chemical = "Sử dụng thuốc diệt nấm có hoạt chất Chlorothalonil hoặc Mancozeb."
        if soil_condition == "Ngập úng":
            action += " (Ưu tiên thoát nước ngay lập tức để giảm lây lan)."
            chemical += " Cần phun nhắc lại sau 7-10 ngày."
    
    elif disease_name == "Downy_mildew":
        action = "Giảm độ ẩm không khí, tưới nước vào gốc, tránh tưới lên lá."
        chemical = "Sử dụng thuốc chuyên trị nấm mốc như Metalaxyl hoặc Fosetyl-Al."
        if soil_condition == "Khô hạn":
            action += " (Tuy nhiên, cần điều chỉnh lại lịch tưới vì khô hạn làm cây yếu)."
            chemical = "Dùng phương pháp tưới nhỏ giọt."
            
    elif disease_name == "Bacterial":
        action = "Cắt bỏ và tiêu hủy các lá bị bệnh nặng. Hạn chế tưới nước trực tiếp lên lá."
        chemical = "Sử dụng các chế phẩm kháng khuẩn chứa Copper (Đồng) hoặc Streptomycin."
        if soil_condition == "Ngập úng":
            action += " (Ngập úng tạo điều kiện hoàn hảo cho vi khuẩn). Cần bón vôi."
    
    elif disease_name == "Powdery_mildew":
        action = "Tăng cường lưu thông không khí. Dùng vòi nước mạnh xịt rửa bào tử nấm vào buổi sáng."
        chemical = "Sử dụng lưu huỳnh (Sulfur) hoặc thuốc có hoạt chất Myclobutanil."
        
    elif disease_name == "Lettuce Mosaic Virus":
        action = "Lập tức loại bỏ cây bệnh và kiểm soát rệp sáp (aphids) - vật trung gian truyền bệnh."
        chemical = "Không có thuốc chữa trị virus. Tập trung vào thuốc trừ sâu (ví dụ: dầu khoáng) để diệt rệp sáp."
    
    else:
        action = "Kiểm tra lại cây trồng. Có thể là trường hợp không bệnh hoặc bệnh hiếm."
        chemical = "Tiếp tục quan sát. Tư vấn chuyên gia."

    return {
        "disease_name": disease_name,
        "action_plan": action,
        "recommended_chemical": chemical,
        "soil_condition": soil_condition
    }