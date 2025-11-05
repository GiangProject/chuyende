// frontend/app.js (Bản Hoàn thiện Cuối cùng - Đã Fix Triệt để)

document.addEventListener('DOMContentLoaded', () => {
    // --- CẤU HÌNH API URLs ---
    const API_URL = "http://127.0.0.1:8000/api/predict_disease";
    const TREATMENT_API_URL = "http://127.0.0.1:8000/api/get_treatment";
    const WEATHER_API_URL = "http://127.0.0.1:8000/api/get_weather";
    const CHAT_API_URL = "http://127.0.0.1:8000/api/chat";

    // --- LẤY CÁC PHẦN TỬ CHUNG (TRANG CHÍNH) ---
    const uploadForm = document.getElementById('uploadForm');
    const imageUpload = document.getElementById('imageUpload');
    const resultsContainer = document.getElementById('resultsContainer');
    const predictionsList = document.getElementById('predictionsList');
    const loadingOverlay = document.getElementById('loadingOverlay');
    const weatherInfo = document.getElementById('weatherInfo');
    const farmerNameInput = document.getElementById('farmerName');
    const predictBtn = document.getElementById('predictBtn');

    // --- LẤY CÁC PHẦN TỬ MODAL ---
    const weatherModal = document.getElementById('weatherModal');
    const modalLocationInput = document.getElementById('modalLocationInput');
    const modalGetWeatherBtn = document.getElementById('modalGetWeatherBtn');
    const modalUseCurrentLocationBtn = document.getElementById('modalUseCurrentLocationBtn');
    const modalApplyLocationBtn = document.getElementById('modalApplyLocationBtn');
    const modalWeatherResults = document.getElementById('modalWeatherResults');
    const modalWeatherInfo = document.getElementById('modalWeatherInfo');

    // --- LẤY CÁC PHẦN TỬ MODAL CHAT ---
    const chatModal = document.getElementById('chatModal');
    const chatInput = document.getElementById('chatInput');
    const chatSendBtn = document.getElementById('chatSendBtn');
    const chatMessagesContainer = document.getElementById('chatMessagesContainer');
    let chatHistory = [];


    // --- UTILITIES ---
    let searchTimeout;
    function debounce(func, delay) {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(func, delay);
    }

    function normalizeVietnamese(str) {
        if (!str) return '';
        str = str.toLowerCase().trim();
        str = str.replace(/^tp\s+/gi, ""); str = str.replace(/^tỉnh\s+/gi, ""); str = str.replace(/^thành phố\s+/gi, "");
        if (str.includes("hà nội") || str.includes("ha noi") || str === "hanoi") { return "Hanoi"; }
        if (str.includes("hồ chí minh") || str.includes("ho chi minh") || str === "tphcm" || str.includes("sài gòn") || str.includes("saigon")) { return "Ho Chi Minh City"; }
        if (str.includes("đà nẵng") || str.includes("da nang")) { return "Da Nang"; }
        if (str.includes("cần thơ") || str.includes("can tho")) { return "Can Tho"; }
        if (str.includes("hải phòng") || str.includes("hai phong")) { return "Hai Phong"; }
        if (str.includes("huế") || str === "hue") { return "Hue"; }
        if (str.includes("nha trang")) { return "Nha Trang"; }
        if (str.includes("vũng tàu") || str.includes("vung tau")) { return "Vung Tau"; }
        if (str.includes("buôn ma thuột") || str.includes("buon ma thuot")) { return "Buon Ma Thuot"; }
        if (str.includes("qui nhơn") || str.includes("quy nhon")) { return "Quy Nhon"; }

        str = str.replace(/á|à|ả|ã|ạ|ă|ắ|ằ|ẳ|ẵ|ặ|â|ấ|ầ|ẩ|ẫ|ậ/g, "a"); str = str.replace(/é|è|ẻ|ẽ|ẹ|ê|ế|ề|ể|ễ|ệ/g, "e");
        str = str.replace(/í|ì|ỉ|ĩ|ị/g, "i"); str = str.replace(/ó|ò|ỏ|õ|ọ|ô|ố|ồ|ổ|ỗ|ộ|ơ|ớ|ờ|ở|ỡ|ợ/g, "o");
        str = str.replace(/ú|ù|ủ|ũ|ụ|ư|ứ|ừ|ử|ữ|ự/g, "u"); str = str.replace(/ý|ỳ|ỷ|ỹ|ỵ/g, "y");
        str = str.replace(/đ/g, "d");

        str = str.split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');

        return str.trim();
    }

    const VIETNAM_PROVINCES = [
        "Hà Nội", "TP Hồ Chí Minh", "Đà Nẵng", "Hải Phòng", "Cần Thơ",
        "Huế", "Nha Trang", "Vũng Tàu", "Quảng Ninh", "Cao Bằng",
        "Lạng Sơn", "Lai Châu", "Điện Biên", "Sơn La", "Thanh Hóa",
        "Nghệ An", "Hà Tĩnh", "Tuyên Quang", "Lào Cai", "Thái Nguyên",
        "Phú Thọ", "Bắc Ninh", "Hưng Yên", "Ninh Bình", "Quảng Trị",
        "Quảng Ngãi", "Gia Lai", "Khánh Hòa", "Lâm Đồng", "Đắk Lắk",
        "Đồng Nai", "Tây Ninh", "Vĩnh Long", "Đồng Tháp", "Cà Mau",
        "An Giang", "Bình Dương"
    ];

    function initializeLocationDatalist() {
        const datalist = document.getElementById('locationSuggestions');
        if (!datalist) return;
        datalist.innerHTML = '';
        VIETNAM_PROVINCES.forEach(province => {
            const option = document.createElement('option');
            option.value = province;
            datalist.appendChild(option);
        });
    }

    if (imageUpload) {
        imageUpload.addEventListener('change', function (e) {
            const file = e.target.files[0];
            if (file) {
                preview.src = URL.createObjectURL(file);
                preview.style.display = 'block';
                document.getElementById('previewPlaceholder').style.display = 'none';
                resultsContainer.style.display = 'none';
            }
        });
    }

    // --- HÀM GỌI API THỜI TIẾT (TRỰC TIẾP) ---
    async function getWeatherByCityName(cityName) {
        try {
            const response = await fetch(WEATHER_API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ city_name: cityName })
            });

            const data = await response.json();

            if (response.ok && data.status === 'success') {
                return data;
            } else {
                console.error('❌ Weather API Error:', data.error);
                return null;
            }
        } catch (error) {
            console.error('❌ Weather Fetch Error:', error);
            alert('Lỗi kết nối server. Vui lòng kiểm tra backend.');
            return null;
        }
    }


    // ✅ HÀM FETCH WEATHER ĐÃ ĐƠN GIẢN HÓA
    async function fetchAndDisplayWeather(cityName) {
        loadingOverlay.style.display = 'flex';
        modalWeatherResults.style.display = 'none';

        try {
            const normalizedCity = normalizeVietnamese(cityName);
            const weatherData = await getWeatherByCityName(normalizedCity);

            if (weatherData) {
                weatherInfo.dataset.temp = weatherData.temp;
                weatherInfo.dataset.humidity = weatherData.humidity;
                weatherInfo.dataset.city = weatherData.city;

                modalWeatherInfo.innerHTML = `<div class="alert alert-success">
                        ✅ <strong>${weatherData.city}, ${weatherData.country}</strong><br>
                        🌡️ Nhiệt độ: <strong>${weatherData.temp}°C</strong><br>
                        💧 Độ ẩm: <strong>${weatherData.humidity}%</strong><br>
                        ☁️ Tình trạng: ${weatherData.description}
                    </div>`;
                modalWeatherResults.style.display = 'block';

                alert(`✅ Tra cứu thành công!\n${weatherData.city}: ${weatherData.temp}°C`);

            } else {
                modalWeatherInfo.innerHTML = `<div class="alert alert-danger">❌ Lỗi tra cứu. Vị trí không tìm thấy hoặc Khóa API không hợp lệ.</div>`;
                modalWeatherResults.style.display = 'block';
            }

        } catch (error) {
            console.error('❌ Fetch and Display Weather Error:', error);
            modalWeatherInfo.innerHTML = `<div class="alert alert-danger">❌ Lỗi kết nối Backend.</div>`;
            modalWeatherResults.style.display = 'block';
        } finally {
            loadingOverlay.style.display = 'none';
        }
        return null;
    }

    // --- LISTENERS MODAL THỜI TIẾT ---
    if (modalLocationInput) {
        // Lệnh removeEventListener (hoặc comment out) đã được loại bỏ vì nó không cần thiết khi hàm cũ bị xóa
    }

    if (weatherModal) {
        weatherModal.addEventListener('shown.bs.modal', function () {
            initializeLocationDatalist();
            if (modalLocationInput) modalLocationInput.focus();
        });
    }

    if (modalGetWeatherBtn) {
        modalGetWeatherBtn.addEventListener('click', async () => {
            const cityName = modalLocationInput?.value.trim();
            if (cityName) {
                await fetchAndDisplayWeather(cityName);
            } else {
                alert('Vui lòng nhập tên thành phố/tỉnh.');
            }
        });
    }

    if (modalUseCurrentLocationBtn) {
        alert("Tính năng vị trí hiện tại đã bị tắt để đơn giản hóa. Vui lòng nhập tên thành phố.");
    }

    if (modalApplyLocationBtn) {
        alert('Vị trí áp dụng đã bị xóa để đơn giản hóa. Vui lòng sử dụng kết quả tra cứu.');
    }

    // --- LOGIC GỬI DỰ ĐOÁN ẢNH ---
    async function handlePredictSubmit(e) {
        e.preventDefault();

        const file = imageUpload.files[0];
        if (!file) { alert("Vui lòng tải lên ảnh lá cây."); return; }

        const tempChange = document.querySelector('input[name="tempChange"]:checked')?.value || 'Không';
        const soilCondition = document.querySelector('input[name="soilCondition"]:checked')?.value || 'Bình thường';
        const farmerName = farmerNameInput.value.trim();

        loadingOverlay.style.display = 'flex';
        resultsContainer.style.display = 'none';

        const formData = new FormData();
        formData.append("file", file);
        formData.append("temp_change", tempChange);
        formData.append("soil_condition", soilCondition);
        formData.append("farmer_name", farmerName);

        try {
            const response = await fetch(API_URL, { method: 'POST', body: formData });
            const data = await response.json();

            if (response.ok && data.status === 'success' && data.predictions) {
                const topPrediction = data.predictions[0];

                const treatmentResponse = await fetch(TREATMENT_API_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        disease_name: topPrediction.class_name,
                        soil_condition: soilCondition
                    })
                });

                const treatmentData = await treatmentResponse.json();
                let treatmentRec = (treatmentResponse.ok && treatmentData.status === 'success') ? treatmentData.recommendations : null;

                displayResults(data.predictions, data.farmer_name, tempChange, soilCondition, treatmentRec);

            } else {
                alert('Lỗi Dự Đoán: ' + (data.error || 'Dự đoán thất bại.'));
                resultsContainer.style.display = 'block';
            }

        } catch (error) {
            console.error('Fetch Error:', error);
            alert('Không thể kết nối đến dịch vụ dự đoán (Backend Server). Vui lòng kiểm tra console.');
        } finally {
            loadingOverlay.style.display = 'none';
        }
    }

    if (uploadForm) { uploadForm.addEventListener('submit', handlePredictSubmit); }
    if (predictBtn && uploadForm) { predictBtn.addEventListener('click', handlePredictSubmit); }


    // --- HÀM HIỂN THỊ KẾT QUẢ (displayResults) ---
    function displayResults(predictions, farmerName, tempChange, soilCondition, treatmentRec) {
        predictionsList.innerHTML = '';
        resultsContainer.style.display = 'block';

        const topPrediction = predictions[0];
        const personalizedName = farmerName ? farmerName : 'Người dùng';

        let headerHtml = `
            <div class="col-md-12 mb-3">
                <div class="alert alert-success d-flex align-items-center" role="alert">
                    <i class="fas fa-check-circle me-2 fs-5"></i>
                    <div>Chào mừng ${personalizedName}, kết quả phân tích của bạn đã sẵn sàng.</div>
                </div>
                <div class="card p-3 shadow-sm border-info">
                    <h6 class="text-info fw-bold mb-2">Thông tin Môi trường:</h6>
                    <p class="mb-1 small">Thay đổi Nhiệt độ 24h: <strong>${tempChange}</strong></p>
                    <p class="mb-1 small">Độ ẩm Đất: <strong>${soilCondition}</strong></p>
                    <hr class="my-2">
                    <p class="mb-0 small text-dark fw-bold">Dự đoán Chính: ${topPrediction.class_name}</p>
                </div>
            </div>
        `;
        predictionsList.innerHTML += headerHtml;

        if (treatmentRec) {
            let treatmentHtml = `
                <div class="col-md-12 mb-4">
                    <h3 class="h5 fw-bold text-danger"><i class="fas fa-prescription-bottle-alt"></i> KHUYẾN NGHỊ XỬ LÝ (DSS)</h3>
                    <div class="card p-4 shadow-lg border-danger">
                        <p class="mb-2 fw-bold text-dark">Bệnh Dự Đoán: <span class="text-danger">${treatmentRec.disease_name}</span></p>
                        <h6 class="mt-3 fw-bold text-success">Kế hoạch Hành động:</h6>
                        <p class="mb-2 small">${treatmentRec.action_plan}</p>
                        <h6 class="mt-3 fw-bold text-primary">Thuốc/Chế phẩm Đề xuất:</h6>
                        <p class="mb-0 small fst-italic">${treatmentRec.recommended_chemical}</p>
                    </div>
                </div>
            `;
            predictionsList.innerHTML += treatmentHtml;
        } else {
            predictionsList.innerHTML += `
                <div class="col-md-12 mb-4">
                    <div class="alert alert-warning">
                        Cảnh báo: Không thể tải khuyến nghị xử lý. Vui lòng kiểm tra lại server.
                    </div>
                </div>
            `;
        }

        predictions.forEach((p, index) => {
            const isTop = index === 0;
            if (isTop && treatmentRec) return;

            const progressClass = isTop ? 'bg-success' : 'bg-primary';
            const confidence = p.confidence.toFixed(2);

            const html = `
                <div class="col-md-12">
                    <div class="card prediction-card shadow-sm ${isTop ? 'border-success border-3' : ''}">
                        <div class="card-body">
                            <h5 class="card-title ${isTop ? 'text-success' : 'text-dark'} fw-bold">
                                ${(index + 1) + '. Khả năng:'} 
                            </h5>
                            <p class="card-text mb-2 fs-4"><strong>${p.class_name}</strong></p>
                            <div class="progress" style="height: 30px;">
                                <div class="progress-bar ${progressClass}" role="progressbar" 
                                    style="width: ${confidence}%;" aria-valuenow="${confidence}" 
                                    aria-valuemin="0" aria-valuemax="100">
                                    ${confidence}%
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            `;
            predictionsList.innerHTML += html;
        });
    }

    // --- KHỐI LOGIC CHATBOT (Phải có) ---
    function displayChatMessage(sender, text) {
        if (!chatMessagesContainer) return;
        const isUser = sender === 'user';
        const messageDiv = document.createElement('div');
        messageDiv.className = `d-flex ${isUser ? 'justify-content-end' : 'justify-content-start'} mb-3`;
        messageDiv.innerHTML = `<div class="card p-2 shadow-sm ${isUser ? 'bg-success text-white' : 'bg-light'} message-bubble" style="max-width: 80%;">
                ${text}
            </div>`;
        chatMessagesContainer.appendChild(messageDiv);
        chatMessagesContainer.scrollTop = chatMessagesContainer.scrollHeight;
        return messageDiv;
    }

    async function sendChatMessage() {
        if (!chatInput || chatInput.value.trim() === "") return;

        const userMessage = chatInput.value.trim();
        displayChatMessage('user', userMessage);
        chatHistory.push({ sender: 'user', text: userMessage });
        chatInput.value = '';

        const topPredictionElement = predictionsList?.querySelector('.text-danger');
        const topPrediction = topPredictionElement ? topPredictionElement.textContent : 'Chưa có dự đoán bệnh.';
        const contextData = `Người dùng đang hỏi về nông nghiệp. Bệnh gần nhất được chẩn đoán là: ${topPrediction}`;

        const typingIndicator = displayChatMessage('model', '<i class="fas fa-spinner fa-spin"></i> Đang tư vấn...');

        try {
            const response = await fetch(CHAT_API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    messages: chatHistory,
                    context_data: contextData
                })
            });

            const data = await response.json();

            if (chatMessagesContainer && chatMessagesContainer.lastChild) {
                chatMessagesContainer.removeChild(chatMessagesContainer.lastChild);
            }

            if (response.ok && data.status === 'success') {
                const aiReply = data.reply;
                displayChatMessage('model', aiReply);
                chatHistory.push({ sender: 'model', text: aiReply });
            } else {
                displayChatMessage('model', `[Lỗi API AI]: ${data.error || 'Server không phản hồi.'}`);
            }

        } catch (error) {
            console.error('Chat API Error:', error);
            if (chatMessagesContainer && chatMessagesContainer.lastChild) {
                chatMessagesContainer.removeChild(chatMessagesContainer.lastChild);
            }
            displayChatMessage('model', 'Lỗi kết nối. Vui lòng kiểm tra API Key hoặc mạng.');
        }
    }

    function initializeChatListeners() {
        if (chatSendBtn) {
            chatSendBtn.addEventListener('click', sendChatMessage);
        }

        if (chatInput) {
            chatInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    sendChatMessage();
                }
            });
        }

        if (chatModal) {
            chatModal.addEventListener('hidden.bs.modal', function () {
                chatHistory = [];
                if (chatMessagesContainer) chatMessagesContainer.innerHTML = '';
            });
        }
    }

    // GỌI HÀM KHỞI TẠO TỔNG HỢP
    initializeLocationDatalist();
    initializeChatListeners();
});