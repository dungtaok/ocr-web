"""
Entry point cho Hugging Face Spaces (Gradio SDK).

Chạy RabbitMQ OCR worker ở background thread và mở giao diện Gradio nhẹ
để Hugging Face healthcheck và theo dõi trạng thái worker.
"""
import json
import os
import threading

import gradio as gr

from model import start_worker, worker_state


def _launch_worker_thread():
    t = threading.Thread(target=start_worker, name="ocr-rabbitmq-worker", daemon=True)
    t.start()
    return t


def get_status():
    return json.dumps(worker_state, indent=2, ensure_ascii=False)


# Khởi động RabbitMQ consumer ngay khi Space boot
_launch_worker_thread()

with gr.Blocks(title="OCR Worker Status") as demo:
    gr.Markdown("# OCR Service Worker (PaddleOCR + VietOCR)")
    gr.Markdown(
        "Worker đang kết nối tới RabbitMQ để xử lý ảnh OCR bất đồng bộ. "
        "Cấu hình biến môi trường `RABBITMQ_URL` trong **Settings -> Variables and secrets**."
    )
    status_box = gr.Code(value=get_status, language="json", label="Worker Status")
    refresh_btn = gr.Button("Refresh Status")
    refresh_btn.click(fn=get_status, outputs=status_box)


if __name__ == "__main__":
    demo.launch(
        server_name="0.0.0.0",
        server_port=int(os.getenv("PORT", "7860")),
    )
