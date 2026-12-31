"""
OCR Service — RabbitMQ Worker.

Nhận ảnh văn bản từ RabbitMQ (CloudAMQP hoặc local), xử lý OCR giữ layout,
gửi kết quả structured về result queue.
"""
import base64
import json
import time
import traceback
from datetime import datetime, timezone

import pika

from config import (
    RABBITMQ_URL, RABBITMQ_HOST, RABBITMQ_PORT,
    RABBITMQ_USER, RABBITMQ_PASSWORD, RABBITMQ_VHOST,
    RABBITMQ_HEARTBEAT, EXCHANGE_NAME, PROCESS_QUEUE, RESULT_QUEUE,
    ROUTING_KEY_PROCESS, ROUTING_KEY_RESULT,
    S3_ENDPOINT, S3_ACCESS_KEY, S3_SECRET_KEY, S3_BUCKET, S3_REGION,
)
from ocr_engine import OCREngine
from layout_reconstructor import LayoutReconstructor


_s3_client = None


def _get_s3_client():
    global _s3_client
    if _s3_client is None:
        import boto3
        from botocore.config import Config as BotoConfig
        _s3_client = boto3.client(
            "s3",
            endpoint_url=S3_ENDPOINT,
            aws_access_key_id=S3_ACCESS_KEY,
            aws_secret_access_key=S3_SECRET_KEY,
            region_name=S3_REGION,
            config=BotoConfig(s3={"addressing_style": "path"}),
        )
    return _s3_client


worker_state = {
    "status": "initializing",
    "connected": False,
    "processed_count": 0,
    "error_count": 0,
    "last_document_id": None,
    "last_error": None,
    "updated_at": None,
}


def _update_state(**kwargs):
    worker_state.update(kwargs)
    worker_state["updated_at"] = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")


def _build_connection_params():
    if RABBITMQ_URL:
        params = pika.URLParameters(RABBITMQ_URL)
        params.heartbeat = RABBITMQ_HEARTBEAT
        params.blocked_connection_timeout = 300
        return params

    credentials = pika.PlainCredentials(RABBITMQ_USER, RABBITMQ_PASSWORD)
    return pika.ConnectionParameters(
        host=RABBITMQ_HOST,
        port=RABBITMQ_PORT,
        virtual_host=RABBITMQ_VHOST,
        credentials=credentials,
        heartbeat=RABBITMQ_HEARTBEAT,
        blocked_connection_timeout=300,
    )


def callback(ch, method, properties, body):
    """Callback xử lý message từ RabbitMQ."""
    request_data = None
    document_id = "unknown"
    try:
        request_data = json.loads(body)

        document_id = request_data.get('id')
        image_base64 = request_data.get('base64Img')
        object_key = request_data.get('objectKey')
        bucket_name = request_data.get('bucket') or S3_BUCKET

        if not document_id or (not object_key and not image_base64):
            raise ValueError("JSON bị thiếu trường 'id' hoặc 'objectKey'/'base64Img'!")

        print(f"\n{'='*60}")
        print(f"[Service] Nhận document: {document_id}")
        _update_state(status=f"processing:{document_id}", last_document_id=document_id)
        start = time.time()

        # Tải ảnh từ S3/RustFS (ưu tiên) hoặc decode base64 (tương thích ngược)
        if object_key:
            print(f"[Service] Đang tải ảnh từ S3: {bucket_name}/{object_key}")
            s3_obj = _get_s3_client().get_object(Bucket=bucket_name, Key=object_key)
            image_bytes = s3_obj["Body"].read()
        else:
            image_bytes = base64.b64decode(image_base64)
        print(f"[Service] Kích thước ảnh: {len(image_bytes):,} bytes")

        # OCR processing
        engine = OCREngine.get_instance()
        ocr_result = engine.process(image_bytes)

        # Tạo output 3 format
        reconstructor = LayoutReconstructor()
        plain_text = reconstructor.to_text(ocr_result)
        html_output = reconstructor.to_html(ocr_result)
        json_output = reconstructor.to_json(ocr_result)

        elapsed = time.time() - start

        response_data = {
            "id": document_id,
            "status": "SUCCESS",
            "result": plain_text,
            "html": html_output,
            "blocks": json_output['blocks'],
            "metadata": json_output['metadata'],
            "processingTime": round(elapsed, 2)
        }

        meta = json_output['metadata']
        print(
            f"[Service] OCR xong: "
            f"{meta['total_blocks']} blocks, "
            f"{meta['total_lines']} dòng, "
            f"confidence: {meta['avg_confidence']:.2f}, "
            f"thời gian: {elapsed:.1f}s"
        )
        print(f"{'='*60}")

        ch.basic_publish(
            exchange=EXCHANGE_NAME,
            routing_key=ROUTING_KEY_RESULT,
            body=json.dumps(response_data, ensure_ascii=False),
            properties=pika.BasicProperties(
                content_type='application/json',
                delivery_mode=2,
            )
        )

        ch.basic_ack(delivery_tag=method.delivery_tag)
        _update_state(
            status="listening",
            processed_count=worker_state["processed_count"] + 1,
            last_error=None,
        )

    except Exception as e:
        print(f"[Service] LỖI xử lý document {document_id}: {e}")
        traceback.print_exc()
        _update_state(
            status="listening",
            error_count=worker_state["error_count"] + 1,
            last_error=str(e),
        )

        try:
            doc_id = request_data.get('id', 'unknown') if isinstance(request_data, dict) else 'unknown'
            error_response = {
                "id": doc_id,
                "status": "ERROR",
                "result": "",
                "html": "",
                "error": str(e)
            }
            ch.basic_publish(
                exchange=EXCHANGE_NAME,
                routing_key=ROUTING_KEY_RESULT,
                body=json.dumps(error_response, ensure_ascii=False),
                properties=pika.BasicProperties(
                    content_type='application/json',
                    delivery_mode=2,
                )
            )
        except Exception:
            traceback.print_exc()

        ch.basic_nack(delivery_tag=method.delivery_tag, requeue=False)


def start_worker():
    """
    Khởi tạo model một lần và chạy vòng lặp tiêu thụ RabbitMQ có tự động reconnect.
    """
    print("[Service] ========================================")
    print("[Service] OCR Service đang khởi động...")
    print("[Service] ========================================")
    _update_state(status="loading_models", connected=False)
    OCREngine.get_instance()

    retry_delay = 5
    while True:
        connection = None
        try:
            target = "RABBITMQ_URL (AMQP)" if RABBITMQ_URL else f"{RABBITMQ_HOST}:{RABBITMQ_PORT}"
            print(f"\n[Service] Kết nối RabbitMQ tại {target}...")
            _update_state(status="connecting_rabbitmq", connected=False)

            connection = pika.BlockingConnection(_build_connection_params())
            channel = connection.channel()

            # Đảm bảo exchange và queues tồn tại kể cả khi OCR worker chạy trước backend
            channel.exchange_declare(
                exchange=EXCHANGE_NAME,
                exchange_type='topic',
                durable=True,
            )
            channel.queue_declare(queue=PROCESS_QUEUE, durable=True)
            channel.queue_bind(
                exchange=EXCHANGE_NAME,
                queue=PROCESS_QUEUE,
                routing_key=ROUTING_KEY_PROCESS,
            )
            channel.queue_declare(queue=RESULT_QUEUE, durable=True)
            channel.queue_bind(
                exchange=EXCHANGE_NAME,
                queue=RESULT_QUEUE,
                routing_key=ROUTING_KEY_RESULT,
            )

            channel.basic_qos(prefetch_count=1)
            channel.basic_consume(
                queue=PROCESS_QUEUE,
                on_message_callback=callback,
                auto_ack=False,
            )

            retry_delay = 5
            _update_state(status="listening", connected=True, last_error=None)
            print(f"[Service] Đang lắng nghe queue: {PROCESS_QUEUE}")
            channel.start_consuming()

        except KeyboardInterrupt:
            print("\n[Service] Đang dừng...")
            _update_state(status="stopped", connected=False)
            if connection and connection.is_open:
                connection.close()
            break
        except Exception as e:
            print(f"[Service] Mất kết nối RabbitMQ: {e}. Thử lại sau {retry_delay}s...")
            _update_state(status="reconnecting", connected=False, last_error=str(e))
            if connection and connection.is_open:
                try:
                    connection.close()
                except Exception:
                    pass
            time.sleep(retry_delay)
            retry_delay = min(retry_delay * 2, 60)


if __name__ == '__main__':
    start_worker()
