# Báo cáo Rà soát, Cải thiện và Đóng gói Triển khai Hệ thống OCR Web

Ngày thực hiện: 31/12/2026  
Phạm vi dự án: `d:\Workspaces\Project2\ocr_web` (Spring Boot Microservices + Python OCR Worker + React/Vite Frontend)

---

## 1. Các vấn đề tồn tại trước khi cải thiện

### 1.1. Backend & Cấu hình Docker
- `docker-compose.yml` ban đầu thiếu các service `user`, `document`, `ocr-service`, `frontend`, không có `healthcheck` và không có script khởi tạo 2 database `user` và `document` trong PostgreSQL.
- Sai tên biến môi trường `SPRING-PROFILES_ACTIVE=docker` (dùng dấu gạch ngang thay vì gạch dưới) và bị comment ở `apigw`.
- `apigw/src/main/resources/application-docker.yml` cấu hình sai đường dẫn `/api/document/**` (thiếu `s`), lệch với `/api/documents/**` của controller và frontend.
- `document/src/main/resources/application-docker.yml` vẫn trỏ RabbitMQ về `localhost:5672`, trỏ Eureka về `eureka_server` (lệch tên service `eureka-server`), thiếu khóa `rabbitmq.queue.document-processing`, thiếu cấu hình multipart upload và JWT.
- Module `user` chưa có `application-docker.yml`.
- Lỗi Maven khi build sạch trong Docker:
  - File `ocr/pom.xml` cha tự khai báo phụ thuộc `com.dkd:clients` gây vòng lặp phụ thuộc (circular dependency) cho module `clients` và khai báo thừa `<start-class>com.dkd.App</start-class>` không tồn tại.
  - Module `document` kéo thừa dependency `com.dkd:user` và các `import` không dùng tới (`User`, `UserService`, `OCSPReq`).

### 1.2. Python OCR Service (`ocr-service`)
- Hardcode `RABBITMQ_HOST = 'localhost'`, `USE_GPU = True` và ghi nhầm `RESULT_QUEUE = 'document-processing.queue'`.
- Không tự khai báo exchange/queue/binding, không có cơ chế tự động kết nối lại (reconnect) khi mất mạng, không cấu hình heartbeat đủ dài cho tác vụ OCR.
- Lỗi `UnboundLocalError` trong khối `except` của `model.py` khi `json.loads(body)` thất bại.
- Ghi đè file debug `cv2.imwrite("test.png", img)` lên ổ đĩa ở mỗi request.
- Chưa có `Dockerfile` để chạy đồng bộ cùng Docker Compose.

### 1.3. Frontend (`ocr-fe`)
- Proxy `/api -> http://localhost:8083` trong `vite.config.js` chỉ có tác dụng ở chế độ dev; khi build production (`dist/`) không có Nginx reverse proxy sẽ lỗi 404.
- `Login.jsx`: lỗi `ReferenceError` do dùng biến `result.message` chưa khai báo trong nhánh xử lý lỗi đăng ký.
- `OcrWorkspace.jsx`: vòng lặp polling `setInterval` không có giới hạn thời gian (timeout), không dừng khi backend trả về trạng thái `ERROR`/`FAILED`, không tắt trạng thái loading khi lỗi và không dọn dẹp interval khi rời trang.

### 1.4. Lưu trữ ảnh & Hiệu năng
- Toàn bộ ảnh upload trước đây được mã hóa Base64 và lưu thẳng vào cột `TEXT` của PostgreSQL (`base64FileData`), đồng thời đẩy nguyên chuỗi Base64 qua RabbitMQ và trả toàn bộ chuỗi ảnh trong API danh sách lịch sử (`getOcrHistoryByUserId`), gây phình database và chậm tải trang lịch sử.

---

## 2. Kiến trúc hệ thống sau khi cải thiện

```mermaid
flowchart LR
    Browser["Trình duyệt (localhost:3000)"] --> FE["ocr-frontend (Nginx + Vite dist)"]
    FE -->|"/api/*"| GW["ocr-apigw (:8083)"]
    GW -->|"/api/users/**, /api/auth/**"| USER["ocr-user (:8080)"]
    GW -->|"/api/documents/**"| DOC["ocr-document (:8081)"]
    USER --> PG["ocr-postgres (DB: user, document)"]
    DOC --> PG
    DOC -->|"Upload / Stream ảnh (S3 API)"| S3["ocr-rustfs (:9000 / Console :9001)"]
    DOC -->|"Publish {id, objectKey, bucket}"| MQ["ocr-rabbitmq (:5672 / UI :15672)"]
    MQ -->|"Consume processing queue"| OCR["ocr-worker (PaddleOCR + VietOCR)"]
    OCR -->|"Tải ảnh qua boto3"| S3
    OCR -->|"Publish kết quả OCR"| MQ
    MQ -->|"Consume result queue"| DOC
```

### Danh sách container trong `docker-compose.local.yml`

| Service | Container | Image / Build | Cổng Host | Vai trò |
| :--- | :--- | :--- | :--- | :--- |
| `frontend` | `ocr-frontend` | `../fe/ocr-fe/Dockerfile` | `3000:80` | Phục vụ SPA React/Vite và reverse proxy `/api/` |
| `apigw` | `ocr-apigw` | `./Dockerfile` (`MODULE=apigw`) | `8083:8083` | API Gateway, định tuyến và cấu hình CORS tập trung |
| `user` | `ocr-user` | `./Dockerfile` (`MODULE=user`) | Nội bộ (`8080`) | Quản lý tài khoản, đăng nhập/JWT |
| `document` | `ocr-document` | `./Dockerfile` (`MODULE=document`) | Nội bộ (`8081`) | Quản lý tài liệu OCR, lưu/đọc ảnh S3, giao tiếp RabbitMQ |
| `ocr-service` | `ocr-worker` | `./ocr-service/Dockerfile` | Nội bộ | Worker Python chạy PaddleOCR PP-Structure + VietOCR |
| `postgres` | `ocr-postgres` | `postgres:15-alpine` | `5432:5432` | Cơ sở dữ liệu (tự tạo 2 DB `user` và `document`) |
| `rabbitmq` | `ocr-rabbitmq` | `rabbitmq:3.12-management-alpine` | `5672`, `15672` | Hàng đợi bất đồng bộ giữa `document` và `ocr-worker` |
| `rustfs` | `ocr-rustfs` | `rustfs/rustfs:latest` | `9000`, `9001` | Lưu trữ đối tượng chuẩn S3 (thay thế MinIO) |

---

## 3. Chi tiết các thay đổi đã thực hiện

### 3.1. Backend Spring Boot (`ocr_web/ocr`)
- `pom.xml`: gỡ dependency `com.dkd:clients` khỏi POM cha để hết vòng lặp phụ thuộc; gỡ `<start-class>com.dkd.App</start-class>`.
- `document/pom.xml`: gỡ dependency thừa `com.dkd:user`; thêm AWS S3 SDK v2 (`software.amazon.awssdk:s3:2.25.60`).
- `clients/.../DataRequest.java`: bổ sung trường `objectKey` và `bucket` để truyền tham chiếu S3 qua RabbitMQ thay cho Base64.
- `clients/.../DocumentResponse.java`: bổ sung trường `imageUrl` (`/api/documents/{id}/image`).
- `document/.../S3StorageService.java` (mới): kết nối RustFS qua S3 API (`pathStyleAccessEnabled=true`), tự động tạo bucket `ocr-documents`, hỗ trợ `upload()` và `download()`.
- `document/.../Document.java`: thêm cột `objectKey`.
- `document/.../DocumentService.java` & `DocumentController.java`:
  - Upload ảnh lên RustFS thay vì lưu `base64FileData` vào PostgreSQL.
  - Gửi `{ id, objectKey, bucket }` qua RabbitMQ.
  - Bổ sung endpoint `GET /api/documents/{id}/image` trả ảnh trực tiếp từ RustFS (tương thích ngược với bản ghi cũ còn lưu Base64).
  - Xóa các `import` thừa (`User`, `UserService`, `OCSPReq`) và bỏ `"com.dkd.user"` khỏi `scanBasePackages` trong `DocumentApplication.java`.
- `apigw/src/main/resources/application-docker.yml`: sửa route `/api/documents/**`, bật cấu hình `globalcors`, hỗ trợ định tuyến trực tiếp qua DNS nội bộ Docker (`EUREKA_ENABLED=false`, `ZIPKIN_ENABLED=false`).
- `document/src/main/resources/application-docker.yml` & `application.yml`: bổ sung cấu hình `s3.*`, `rabbitmq.queue.document-processing`, `multipart`, `jwt`, nhận toàn bộ thông số qua biến môi trường.
- `user/src/main/resources/application-docker.yml` (mới): cấu hình profile Docker cho service `user`.
- `Dockerfile` & `.dockerignore` (mới): multi-stage build (Maven 3.9 + Temurin 17 JRE Alpine) tái sử dụng cho cả `apigw`, `user`, `document`.
- `docker-compose.local.yml` (mới): chạy toàn bộ hệ thống trên máy cá nhân bằng 1 lệnh duy nhất.
- `docker-compose.prod.yml`, `.env.example`, `init-db.sql` (mới): bộ cấu hình dự phòng tối ưu RAM khi cần tách lên VPS kết hợp Managed Postgres / CloudAMQP.
- `docker-compose.yml`: sửa lỗi typo `SPRING-PROFILES_ACTIVE` thành `SPRING_PROFILES_ACTIVE`.

### 3.2. Python OCR Worker (`ocr_web/ocr/ocr-service`)
- `config.py`: đọc toàn bộ cấu hình RabbitMQ (`RABBITMQ_URL`, `RABBITMQ_HOST`, ...), S3 (`S3_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_BUCKET`, `S3_REGION`), và GPU/Image từ biến môi trường; sửa `RESULT_QUEUE` thành `document-result.queue`.
- `model.py`:
  - Hỗ trợ tải ảnh từ RustFS/S3 bằng `boto3` qua `objectKey` (giữ fallback `base64Img`).
  - Tự khai báo `exchange`, `document-processing.queue`, `document-result.queue` và binding.
  - Thêm vòng lặp tự động reconnect RabbitMQ (exponential backoff), cấu hình `heartbeat=600` và `blocked_connection_timeout=300`.
  - Khắc phục lỗi `UnboundLocalError` khi parse JSON thất bại.
- `ocr_engine.py`: xóa dòng ghi file debug `cv2.imwrite("test.png", img)`; tự kiểm tra `torch.cuda.is_available()` để fallback an toàn sang CPU cho cả PaddleOCR và VietOCR.
- `Dockerfile` & `.dockerignore` (mới): đóng gói `ocr-service` chạy trên `python:3.10-slim` kèm `boto3`, `pika`, `paddlepaddle==2.6.2`, `paddleocr<3.0.0`, `vietocr`, `torch` CPU; mount volume cache model để không phải tải lại khi restart.
- `requirements.txt`, `app.py`, `packages.txt`: cập nhật phụ thuộc và giữ sẵn entry point Gradio nếu cần deploy riêng sau này.

### 3.3. Frontend (`ocr_web/fe/ocr-fe`)
- `Dockerfile` & `nginx.conf` (mới): multi-stage build React/Vite -> Nginx phục vụ static files, xử lý SPA fallback (`try_files $uri $uri/ /index.html`) và proxy `/api/` sang `http://apigw:8083/api/` với giới hạn upload `10M`.
- `vercel.json` (mới): cấu hình rewrite `/api/*` và SPA fallback dự phòng nếu triển khai Frontend lên Vercel.
- `src/pages/Login.jsx`: sửa lỗi `ReferenceError` biến `result` khi đăng ký thất bại.
- `src/pages/OcrWorkspace.jsx`: thêm giới hạn số lần polling (tối đa 3 phút), dừng ngay khi nhận trạng thái `ERROR`/`FAILED`, tắt loading khi lỗi và dọn dẹp `clearInterval` khi unmount.
- `src/pages/OcrHistoryDetail.jsx` & `src/pages/OcrHistoryElement.jsx`: ưu tiên hiển thị ảnh từ `imageUrl` (`/api/documents/{id}/image`), giữ fallback Base64 cho dữ liệu cũ và bảo vệ `.slice()` khi `result` rỗng.

---

## 4. Kết quả kiểm tra xác minh

- Kiểm tra cú pháp Python (`python -m py_compile`) trên `config.py`, `model.py`, `app.py`, `ocr_engine.py`: thành công (0 lỗi).
- Kiểm tra build production Frontend (`npm run build` trong `ocr_web/fe/ocr-fe`): thành công (`dist/` build trong ~1.2s).
- Build và khởi chạy thành công các container `ocr-postgres`, `ocr-rabbitmq`, `ocr-user`, `ocr-document`, `ocr-apigw`, `ocr-frontend` qua Docker Compose.

---

## 5. Hướng dẫn chạy và vận hành trên máy cá nhân

### 5.1. Khởi động toàn bộ hệ thống
```cmd
cd d:\Workspaces\Project2\ocr_web\ocr
docker compose -f docker-compose.local.yml up -d --build
```

### 5.2. Các địa chỉ truy cập
- **Ứng dụng Web OCR:** `http://localhost:3000`
- **API Gateway:** `http://localhost:8083`
- **RustFS S3 Console:** `http://localhost:9001` (Tài khoản: `rustfsadmin` / `rustfsadmin123`)
- **RabbitMQ Management:** `http://localhost:15672` (Tài khoản: `guest` / `guest`)

### 5.3. Theo dõi log và dừng hệ thống
```cmd
:: Xem trạng thái toàn bộ container
docker compose -f docker-compose.local.yml ps

:: Xem log OCR worker (đợi thấy "Đang lắng nghe queue: document-processing.queue")
docker logs -f ocr-worker

:: Dừng hệ thống (giữ nguyên dữ liệu DB, ảnh S3 và cache model)
docker compose -f docker-compose.local.yml down
```

### 5.4. Chia sẻ demo online tạm thời (tùy chọn)
```cmd
cloudflared tunnel --url http://localhost:3000
```

---

## 6. Đề xuất cải thiện tiếp theo (nếu mở rộng ra Internet/Production)
1. **Bật xác thực JWT end-to-end:** triển khai `GlobalFilter` kiểm tra JWT tại `apigw`, chuyển tiếp `X-User-Id` xuống `user`/`document`, và đính kèm header `Authorization: Bearer <token>` từ Frontend (hiện `SecurityConfig` đang mở `permitAll()`).
2. **Chuyển Avatar của `user` sang RustFS:** tương tự `document`, đưa ảnh đại diện từ cột Base64 sang lưu object trên RustFS.
3. **Quản lý schema DB bằng Flyway/Liquibase** thay cho `hibernate.ddl-auto: update`.
4. **Đưa toàn bộ mật khẩu và `JWT_SIGNER_KEY` ra file `.env`** không commit lên Git.
