FROM python:3.10-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    libgl1 \
    libglib2.0-0 \
    libgomp1 \
    && rm -rf /var/lib/apt/lists/*

# Cài PyTorch CPU + PaddlePaddle CPU + các thư viện OCR
RUN pip install --upgrade pip && \
    pip install --extra-index-url https://download.pytorch.org/whl/cpu \
        torch torchvision && \
    pip install \
        paddlepaddle==2.6.2 \
        "paddleocr>=2.7.0,<3.0.0" \
        "vietocr>=0.3.5" \
        "pika>=1.3.0" \
        "boto3>=1.34.0" \
        "opencv-python-headless>=4.8.0" \
        "numpy>=1.24.0,<2.0.0" \
        "Pillow>=10.0.0"

COPY config.py model.py ocr_engine.py layout_reconstructor.py ./

CMD ["python", "model.py"]
