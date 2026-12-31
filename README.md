# Vietnamese OCR Web System (Layout-Preserving Microservices)

Hệ thống web nhận dạng ký tự quang học (OCR) chuyên biệt cho tài liệu tiếng Việt có **giữ nguyên bố cục (layout & bảng biểu)**, xây dựng theo kiến trúc **Microservices** (Spring Boot + React/Vite + Python AI Worker), xử lý bất đồng bộ qua **RabbitMQ** và lưu trữ ảnh đối tượng chuẩn S3 với **RustFS**.

---

## 1. Tính năng chính

- **OCR tiếng Việt giữ nguyên bố cục:** Kết hợp **PaddleOCR PP-Structure** (phân tích layout, phát hiện vùng văn bản/tiêu đề/bảng biểu, nhận dạng cấu trúc bảng sang HTML) và **VietOCR (`vgg_transformer`)** (nhận dạng chữ tiếng Việt có dấu độ chính xác cao), kèm cơ chế vét chữ bị sót (Orphan Text Recovery) và tái tạo thứ tự đọc.
- **Xử lý bất đồng bộ (Async Queue):** Upload ảnh trả về `documentId` ngay lập tức, tác vụ AI chạy nền qua RabbitMQ không làm treo giao diện hay timeout HTTP.
- **Lưu trữ đối tượng chuẩn S3 (RustFS):** Ảnh gốc được lưu trên RustFS S3 thay vì nhét Base64 vào cơ sở dữ liệu; hỗ trợ chuyển đổi trực tiếp sang MinIO, AWS S3 hoặc Cloudflare R2 qua biến môi trường.
- **Quản lý lịch sử & chỉnh sửa kết quả:** Xem lại danh sách tài liệu đã quét, đối chiếu ảnh gốc song song với văn bản/HTML kết quả và lưu lại chỉnh sửa.
- **Quản lý tài khoản:** Đăng ký, đăng nhập (JWT), cập nhật thông tin cá nhân, đổi mật khẩu và ảnh đại diện.

---

## 2. Công nghệ sử dụng

| Lớp | Công nghệ |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, Tailwind CSS 4, React Router 7, Nginx (reverse proxy) |
| **API Gateway** | Spring Cloud Gateway (Java 17, Spring Boot) |
| **Backend Microservices** | Spring Boot (`user`, `document`, `clients`, `amqp`), Spring Data JPA, Spring AMQP |
| **AI / OCR Engine** | Python 3.10, PaddleOCR (PP-Structure), VietOCR (PyTorch), OpenCV, Pillow, `pika`, `boto3` |
| **Database** | PostgreSQL 15 (tách 2 database `user` và `document`) |
| **Message Broker** | RabbitMQ 3.12 (Topic Exchange `internal.exchange`) |
| **Object Storage** | RustFS (S3-compatible API + Web Console) |
| **Containerization** | Docker, Docker Compose (Multi-stage build cho Java, Frontend và Python Worker) |

---

## 3. Kiến trúc hệ thống

```mermaid
flowchart LR
    Client["Trình duyệt (localhost:3000)"] --> FE["ocr-frontend (Nginx + React SPA)"]
    FE -->|"/api/*"| GW["ocr-apigw (:8083)"]
    GW -->|"/api/users/**, /api/auth/**"| USER["ocr-user (:8080)"]
    GW -->|"/api/documents/**"| DOC["ocr-document (:8081)"]

    USER --> PG["ocr-postgres (:5432)"]
    DOC --> PG
    DOC -->|"PutObject / GetObject (S3)"| S3["ocr-rustfs (:9000 / :9001)"]
    DOC -->|"Publish {id, objectKey, bucket}"| MQ["ocr-rabbitmq (:5672 / :15672)"]
    MQ -->|"Consume document-processing.queue"| OCR["ocr-worker (PaddleOCR + VietOCR)"]
    OCR -->|"GetObject (boto3)"| S3
    OCR -->|"Publish kết quả OCR"| MQ
    MQ -->|"Consume document-result.queue"| DOC
```

---

## 4. Luồng hoạt động chi tiết

### 4.1. Luồng Xác thực & Người dùng
1. Người dùng gửi form đăng ký (`POST /api/users`) hoặc đăng nhập (`POST /api/auth/login`) từ giao diện React.
2. Nginx trong `ocr-frontend` chuyển tiếp `/api/*` tới `ocr-apigw:8083`.
3. `ocr-apigw` định tuyến `/api/auth/**` và `/api/users/**` tới `ocr-user:8080`.
4. `ocr-user` xác thực mật khẩu bằng BCrypt, sinh JWT ký bằng `HS256` (`jwt.signerKey`) và trả thông tin tài khoản + token về trình duyệt.

### 4.2. Luồng Upload & Xử lý OCR bất đồng bộ
1. Người dùng chọn hoặc kéo-thả ảnh tại trang **OCR Workspace** (`POST /api/documents/ocr/id`, dạng `multipart/form-data`).
2. `ocr-document` nhận file ảnh:
   - Upload binary ảnh lên **RustFS S3** vào bucket `ocr-documents` với khóa `documents/<uuid>.<ext>`.
   - Lưu metadata bản ghi vào PostgreSQL (`status = "pending"`, `objectKey`, `fileName`, `fileSize`, `contentType`).
   - Đẩy message nhẹ `{ "id": "<docId>", "objectKey": "documents/<uuid>.png", "bucket": "ocr-documents" }` vào RabbitMQ (`internal.exchange`, routing key `internal.document.processing-key`).
   - Trả ngay `{ "id": "<docId>" }` về Frontend.
3. Frontend bắt đầu polling `GET /api/documents/ocr/data/{id}` định kỳ mỗi 3 giây (tự dừng khi có kết quả, khi trạng thái `ERROR`/`FAILED`, quá thời gian chờ 3 phút, hoặc khi người dùng rời trang).
4. `ocr-worker` (Python) nhận message từ hàng đợi `document-processing.queue`:
   - Tải ảnh gốc từ RustFS bằng `boto3`.
   - Chạy pipeline AI: tiền xử lý ảnh -> phân tích bố cục & bảng (PP-Structure) -> vét chữ bị bỏ sót -> nhận dạng tiếng Việt bằng VietOCR -> tái tạo bố cục thành Plain Text, HTML và JSON blocks.
   - Đẩy kết quả `{ id, status, result, html, blocks, metadata, processingTime }` về RabbitMQ (routing key `internal.document.result-key`).
5. `DocumentConsumer` trong `ocr-document` lắng nghe `document-result.queue`, cập nhật kết quả OCR và `status = "SUCCESS"` (hoặc `"ERROR"`) vào PostgreSQL.
6. Lượt polling tiếp theo của Frontend nhận được `html`/`result` và hiển thị ngay lên trình soạn thảo.

### 4.3. Luồng Lịch sử OCR, Hiển thị ảnh & Chỉnh sửa
1. Trang **Lịch sử OCR** gọi `GET /api/documents/ocr/history/{userId}` nhận danh sách tài liệu kèm `imageUrl = "/api/documents/{id}/image"` (không truyền Base64 nặng).
2. Trình duyệt tải ảnh qua `GET /api/documents/{id}/image` -> `ocr-document` đọc ảnh từ RustFS S3 và stream trực tiếp về với đúng `Content-Type` và `Cache-Control`.
3. Khi người dùng chỉnh sửa nội dung HTML và bấm Lưu, Frontend gửi `POST /api/documents/{id}` để cập nhật bản ghi trong PostgreSQL.

---

## 5. Cấu trúc thư mục

```text
ocr_web/
├── README.md
├── DEPLOYMENT_REPORT.md
├── fe/
│   └── ocr-fe/                     # React + Vite + Tailwind Frontend
│       ├── Dockerfile              # Multi-stage build (Node -> Nginx)
│       ├── nginx.conf              # SPA fallback + reverse proxy /api/
│       ├── vercel.json             # Cấu hình dự phòng khi deploy Vercel
│       └── src/pages/              # Login, OcrWorkspace, OcrHistory, OcrHistoryDetail, UserProfile
└── ocr/                            # Backend Microservices + AI Worker
    ├── pom.xml                     # Parent Maven POM
    ├── Dockerfile                  # Multi-stage build dùng chung cho apigw, user, document
    ├── docker-compose.local.yml    # Triển khai đầy đủ toàn hệ thống trên máy cá nhân
    ├── docker-compose.prod.yml     # Triển khai tối ưu RAM cho VPS + Managed DB/AMQP
    ├── .env.example                # Mẫu biến môi trường cho production
    ├── init-db.sql                 # Tự tạo 2 DB "user" và "document" trong PostgreSQL
    ├── apigw/                      # Spring Cloud API Gateway
    ├── user/                       # User & Auth Service
    ├── document/                   # Document, RabbitMQ & RustFS S3 Service
    ├── clients/                    # Shared DTOs & Feign Clients
    ├── amqp/                       # Shared RabbitMQ Config
    └── ocr-service/                # Python OCR Worker (PaddleOCR + VietOCR + boto3)
        ├── Dockerfile
        ├── config.py
        ├── model.py
        ├── ocr_engine.py
        └── layout_reconstructor.py
```

---

## 6. Hướng dẫn cài đặt và chạy nhanh

### Yêu cầu
- Đã cài **Docker** và **Docker Compose** (Docker Desktop trên Windows/macOS hoặc Docker Engine trên Linux).

### Cách 1: Chạy toàn bộ hệ thống bằng 1 lệnh (Khuyên dùng)
```bash
cd ocr_web/ocr
docker compose -f docker-compose.local.yml up -d --build
```

Sau khi các container khởi động xong:
- **Web App (Frontend):** `http://localhost:3000`
- **API Gateway:** `http://localhost:8083`
- **RustFS S3 Console:** `http://localhost:9001` (`rustfsadmin` / `rustfsadmin123`)
- **RabbitMQ Management:** `http://localhost:15672` (`guest` / `guest`)

Kiểm tra tiến độ nạp model của OCR Worker (lần đầu chạy sẽ tự tải weights vào Docker volume để tái sử dụng cho các lần sau):
```bash
docker logs -f ocr-worker
```
Khi thấy dòng `[Service] Đang lắng nghe queue: document-processing.queue` là hệ thống đã sẵn sàng nhận ảnh OCR.

Dừng hệ thống (vẫn giữ nguyên dữ liệu PostgreSQL, ảnh RustFS và cache model):
```bash
docker compose -f docker-compose.local.yml down
```

### Cách 2: Chạy `ocr-service` bằng Python local để tận dụng GPU NVIDIA
Nếu muốn tăng tốc OCR bằng GPU trên máy cá nhân thay vì CPU trong container:
```bash
# Dừng container ocr-worker để tránh nhận trùng job
docker stop ocr-worker

# Kích hoạt môi trường Python đã cài PyTorch CUDA + PaddlePaddle GPU + pika + boto3
cd ocr_web/ocr/ocr-service
python model.py
```

### Triển khai lên VPS (Production)
Sao chép file mẫu biến môi trường, điền thông tin PostgreSQL, RabbitMQ (ví dụ CloudAMQP), S3 và `JWT_SIGNER_KEY`, sau đó chạy:
```bash
cd ocr_web/ocr
cp .env.example .env
docker compose -f docker-compose.prod.yml --env-file .env up -d --build
```

---

## 7. Danh sách API chính (qua API Gateway `:8083`)

| Method | Endpoint | Mô tả |
| :--- | :--- | :--- |
| `POST` | `/api/users` | Đăng ký tài khoản mới |
| `POST` | `/api/auth/login` | Đăng nhập và nhận JWT |
| `POST` | `/api/auth/logout` | Đăng xuất (vô hiệu hóa token) |
| `GET` / `POST` | `/api/users/{userId}` | Xem / cập nhật thông tin người dùng |
| `GET` / `POST` | `/api/users/avatar/{userId}` | Lấy / cập nhật ảnh đại diện |
| `POST` | `/api/users/change-password/{userId}` | Đổi mật khẩu |
| `POST` | `/api/documents/ocr/id` | Upload ảnh lên RustFS S3 và đưa vào hàng đợi OCR |
| `GET` | `/api/documents/ocr/data/{id}` | Polling trạng thái và kết quả OCR |
| `GET` | `/api/documents/ocr/history/{userId}` | Lấy danh sách lịch sử OCR của người dùng |
| `GET` | `/api/documents/ocr/history/detail/{id}` | Lấy chi tiết 1 bản quét OCR |
| `GET` | `/api/documents/{id}/image` | Stream ảnh gốc của tài liệu từ RustFS S3 |
| `POST` | `/api/documents/{id}` | Lưu nội dung HTML đã chỉnh sửa |

---

## 8. Biến môi trường chính

| Biến | Mô tả | Mặc định (Local) |
| :--- | :--- | :--- |
| `USER_DB_URL` / `DOCUMENT_DB_URL` | JDBC URL của PostgreSQL | `jdbc:postgresql://postgres:5432/user` (`.../document`) |
| `RABBITMQ_URL` / `RABBITMQ_HOST` | Chuỗi kết nối AMQP/AMQPS hoặc host RabbitMQ | `rabbitmq:5672` |
| `S3_ENDPOINT` | Endpoint RustFS / MinIO / S3 | `http://rustfs:9000` |
| `S3_ACCESS_KEY` / `S3_SECRET_KEY` | Khóa truy cập S3 | `rustfsadmin` / `rustfsadmin123` |
| `S3_BUCKET` | Tên bucket lưu ảnh OCR | `ocr-documents` |
| `JWT_SIGNER_KEY` | Khóa ký JWT (tối thiểu 32 ký tự ở production) | *(xem `.env.example`)* |
| `USE_GPU` | Bật/tắt GPU cho `ocr-service` | `false` (Docker) / `true` (Local Python) |
