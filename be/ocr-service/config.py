"""
Cấu hình tập trung cho OCR Service.
Hỗ trợ đọc từ biến môi trường (Hugging Face Spaces, Docker, hoặc Local).
"""
import os


def _env_bool(name: str, default: bool = False) -> bool:
    val = os.getenv(name)
    if val is None:
        return default
    return val.strip().lower() in ("1", "true", "yes", "on")


# ==============================
# RabbitMQ
# ==============================
# Ưu tiên RABBITMQ_URL (dùng cho CloudAMQP: amqps://user:pass@host/vhost)
RABBITMQ_URL = os.getenv('RABBITMQ_URL', '').strip()
RABBITMQ_HOST = os.getenv('RABBITMQ_HOST', 'localhost')
RABBITMQ_PORT = int(os.getenv('RABBITMQ_PORT', '5672'))
RABBITMQ_USER = os.getenv('RABBITMQ_USER', 'guest')
RABBITMQ_PASSWORD = os.getenv('RABBITMQ_PASSWORD', 'guest')
RABBITMQ_VHOST = os.getenv('RABBITMQ_VHOST', '/')
RABBITMQ_HEARTBEAT = int(os.getenv('RABBITMQ_HEARTBEAT', '600'))

EXCHANGE_NAME = os.getenv('EXCHANGE_NAME', 'internal.exchange')
PROCESS_QUEUE = os.getenv('PROCESS_QUEUE', 'document-processing.queue')
RESULT_QUEUE = os.getenv('RESULT_QUEUE', 'document-result.queue')
ROUTING_KEY_PROCESS = os.getenv('ROUTING_KEY_PROCESS', 'internal.document.processing-key')
ROUTING_KEY_RESULT = os.getenv('ROUTING_KEY_RESULT', 'internal.document.result-key')

# ==============================
# S3 / RustFS Object Storage
# ==============================
S3_ENDPOINT = os.getenv('S3_ENDPOINT', 'http://localhost:9000')
S3_ACCESS_KEY = os.getenv('S3_ACCESS_KEY', 'rustfsadmin')
S3_SECRET_KEY = os.getenv('S3_SECRET_KEY', 'rustfsadmin123')
S3_BUCKET = os.getenv('S3_BUCKET', 'ocr-documents')
S3_REGION = os.getenv('S3_REGION', 'us-east-1')

# ==============================
# GPU / Device
# ==============================
# Mặc định True để tận dụng GPU trên máy cá nhân (tự fallback về CPU nếu không có CUDA).
USE_GPU = _env_bool('USE_GPU', True)
GPU_DEVICE = os.getenv('GPU_DEVICE', 'cuda:0')
GPU_MEM_LIMIT = int(os.getenv('GPU_MEM_LIMIT', '4000'))

# ==============================
# Image Preprocessing
# ==============================
MIN_IMAGE_SIZE = int(os.getenv('MIN_IMAGE_SIZE', '1000'))
MAX_IMAGE_SIZE = int(os.getenv('MAX_IMAGE_SIZE', '4000'))

# ==============================
# VietOCR
# ==============================
# 'vgg_transformer' chính xác cao hơn; 'vgg_seq2seq' nhẹ và nhanh hơn trên CPU
VIETOCR_MODEL = os.getenv('VIETOCR_MODEL', 'vgg_transformer')

# ==============================
# Layout Analysis
# ==============================
LAYOUT_SCORE_THRESHOLD = float(os.getenv('LAYOUT_SCORE_THRESHOLD', '0.5'))
TABLE_MAX_LEN = int(os.getenv('TABLE_MAX_LEN', '488'))
