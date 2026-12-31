"""
OCR Engine — Core pipeline xử lý OCR giữ layout.

Pipeline:
    1. Preprocessing nhẹ (resize nếu cần)
    2. PP-Structure: Layout Analysis + Text Detection + Table Recognition  
    3. VietOCR: Re-recognize text regions cho tiếng Việt chính xác
    4. Trả về structured result (blocks + coordinates)

Sử dụng Singleton pattern — models chỉ load 1 lần khi service khởi động.
"""

import numpy as np
from PIL import Image
import re
import time
import traceback
import cv2

from config import (
    USE_GPU, GPU_DEVICE, MIN_IMAGE_SIZE, MAX_IMAGE_SIZE,
    VIETOCR_MODEL, LAYOUT_SCORE_THRESHOLD, TABLE_MAX_LEN
)


class OCREngine:
    """
    Singleton OCR Engine.
    
    Load PaddleOCR (layout + detection + table) và VietOCR (recognition)
    một lần duy nhất, tái sử dụng cho tất cả requests.
    """
    
    _instance = None
    
    @classmethod
    def get_instance(cls):
        """Lấy singleton instance. Tạo mới nếu chưa có."""
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance
    
    def __init__(self):
        """Khởi tạo tất cả models. Chỉ gọi 1 lần qua get_instance()."""
        self._init_models()
    
    def _init_models(self):
        """Load PaddleOCR PP-Structure và VietOCR."""
        import torch  # Bắt buộc import torch trước để nạp các DLL CUDA dùng chung
        from paddleocr import  PPStructure
        from vietocr.tool.config import Cfg
        from vietocr.tool.predictor import Predictor
        
        print("=" * 60)
        print("[OCR Engine] Đang khởi tạo models...")
        start = time.time()
        
        # ---- PaddleOCR PP-Structure ----
        # Layout Analysis: phát hiện vùng text/title/table/figure/list
        # Text Detection: phát hiện bounding box từng dòng chữ  
        # Table Recognition: nhận dạng cấu trúc bảng → HTML <table>
        # OCR: nhận dạng text (sẽ được re-recognize bởi VietOCR)
        use_cuda = USE_GPU and torch.cuda.is_available()

        print("[OCR Engine] Loading PaddleOCR PP-Structure...")
        self.structure_engine = PPStructure(
            layout=True,
            table=True,
            ocr=True,
            show_log=True,
            lang='en',  # PPStructure chỉ hỗ trợ layout model cho 'en' hoặc 'ch'. Việc nhận dạng tiếng Việt sẽ do VietOCR đảm nhận.
            use_gpu=use_cuda,
            table_max_len=TABLE_MAX_LEN,
        )
        
        # ---- VietOCR ----
        # Model VGG-Transformer, train riêng cho tiếng Việt
        # Accuracy cao hơn PaddleOCR recognition cho dấu tiếng Việt
        print(f"[OCR Engine] Loading VietOCR ({VIETOCR_MODEL}) on {'GPU' if use_cuda else 'CPU'}...")
        vietocr_config = Cfg.load_config_from_name(VIETOCR_MODEL)
        vietocr_config['device'] = GPU_DEVICE if use_cuda else 'cpu'
        vietocr_config['predictor']['beamsearch'] = False  # Greedy search nhanh hơn
        self.vietocr = Predictor(vietocr_config)
        
        elapsed = time.time() - start
        print(f"[OCR Engine] Sẵn sàng! (load trong {elapsed:.1f}s)")
        print("=" * 60)
    
    # ================================================================
    # PUBLIC API
    # ================================================================
    
    def process(self, image_bytes):
        """
        Main OCR pipeline — xử lý ảnh và trả về kết quả có layout.
        
        Args:
            image_bytes: Ảnh dạng bytes (decode từ base64)
            
        Returns:
            dict: {
                'blocks': [
                    {
                        'type': 'text'|'title'|'table'|'list'|'figure',
                        'bbox': [x1, y1, x2, y2],
                        'text': str,
                        'lines': [{'text': str, 'bbox': [...], 'confidence': float}],
                        'html': str  (chỉ có ở table)
                    }
                ],
                'page_width': int,
                'page_height': int
            }
        """
        total_start = time.time()
        
        # Step 1: Preprocessing
        img = self._preprocess(image_bytes)
        h, w = img.shape[:2]
        print(f"[OCR] Ảnh: {w}x{h}")
        
        # Step 2: PP-Structure — Layout + Detection + Table
        print("[OCR] Phân tích layout...")
        t = time.time()
        structure_result = self.structure_engine(img)
        
        # Lọc bỏ các vùng hình ảnh (figure) theo yêu cầu.
        # Hệ thống tập trung OCR chữ, việc bỏ qua figure giúp các đoạn văn bản 
        # bị nhận nhầm thành hình ảnh sẽ được cơ chế vét chữ (orphan text recovery) bên dưới quét lại.
        structure_result = [r for r in structure_result if r.get('type', '').lower() != 'figure']
        
        print(f"[OCR] Layout xong: {len(structure_result)} vùng ({time.time()-t:.1f}s)")
        
        # --- CƠ CHẾ VÉT CHỮ (ORPHAN TEXT RECOVERY) ---
        # Nếu mô hình Layout bỏ sót vùng nào, ta dùng text_system để vớt lại
        try:
            print("[OCR] Đang quét vét chữ trên toàn bộ ảnh...")
            if hasattr(self.structure_engine, 'text_system') and self.structure_engine.text_system is not None:
                ocr_res = self.structure_engine.text_system(img)
                dt_boxes, rec_res = None, None
                if isinstance(ocr_res, tuple) and len(ocr_res) >= 2:
                    dt_boxes = ocr_res[0]
                    rec_res = ocr_res[1]
                    
                if dt_boxes is not None and len(dt_boxes) > 0:
                    orphaned_boxes = []
                    orphaned_recs = []
                    
                    # Kiểm tra xem box có nằm ngoài tất cả các region đã tìm thấy không
                    for box, rec in zip(dt_boxes, rec_res):
                        box_pts = np.array(box, dtype=np.float32)
                        bx_center = box_pts[:, 0].mean()
                        by_center = box_pts[:, 1].mean()
                        
                        is_inside = False
                        for region in structure_result:
                            # region bbox format: [x1, y1, x2, y2]
                            r_bbox = region.get('bbox', [])
                            if len(r_bbox) == 4:
                                rx1, ry1, rx2, ry2 = r_bbox
                                if rx1 <= bx_center <= rx2 and ry1 <= by_center <= ry2:
                                    is_inside = True
                                    break
                                    
                        if not is_inside:
                            orphaned_boxes.append(box)
                            orphaned_recs.append(rec)
                            
                    if orphaned_boxes:
                        for box, rec in zip(orphaned_boxes, orphaned_recs):
                            # Tính toán bounding box chuẩn xác cho từng dòng mồ côi
                            box_pts = np.array(box, dtype=np.float32)
                            lx1 = int(box_pts[:, 0].min())
                            ly1 = int(box_pts[:, 1].min())
                            lx2 = int(box_pts[:, 0].max())
                            ly2 = int(box_pts[:, 1].max())
                            
                            res_formatted = [{
                                'text_region': box.tolist() if hasattr(box, 'tolist') else box,
                                'text': rec[0] if isinstance(rec, (list, tuple)) else str(rec),
                                'confidence': float(rec[1]) if isinstance(rec, (list, tuple)) and len(rec)>1 else 0.99
                            }]
                            
                            # Thêm MỖI dòng thành một block riêng biệt để thuật toán sort hoạt động đúng
                            structure_result.append({
                                'type': 'text',
                                'bbox': [lx1, ly1, lx2, ly2],
                                'res': res_formatted
                            })
                        print(f"[OCR] Vét thành công: cứu được {len(orphaned_boxes)} dòng chữ bị Layout bỏ sót!")
        except Exception as e:
            print(f"[OCR] Lỗi khi chạy quét vét chữ: {e}")
            traceback.print_exc()
        # ----------------------------------------------
                    
        # Step 3: Process từng vùng
        blocks = []
        for i, region in enumerate(structure_result):
            region_type = region.get('type', 'text').lower()
            
            print(f"[OCR] Vùng {i+1}/{len(structure_result)}: {region_type}")
            
            try:
                if region_type == 'table':
                    block = self._process_table(region, img)
                elif region_type == 'figure':
                    block = self._process_figure(region)
                else:
                    block = self._process_text_region(region, img)
                
                if block:
                    blocks.append(block)
            except Exception as e:
                print(f"[OCR] Lỗi xử lý vùng {i+1}: {e}")
                traceback.print_exc()
        
        # Step 4: Sắp xếp theo thứ tự đọc
        blocks = self._sort_reading_order(blocks)
        
        elapsed = time.time() - total_start
        print(f"[OCR] Hoàn tất: {len(blocks)} blocks, {elapsed:.1f}s")
        
        return {
            'blocks': blocks,
            'page_width': w,
            'page_height': h
        }
    
    # ================================================================
    # PREPROCESSING
    # ================================================================
    
    def _preprocess(self, image_bytes):
        """
        Preprocessing nhẹ.
        
        Deep learning models (PaddleOCR, VietOCR) tự xử lý noise tốt,
        nên KHÔNG cần sharpening, thresholding, hay morphology.
        Chỉ resize nếu ảnh quá nhỏ hoặc quá lớn.
        """
        np_arr = np.frombuffer(image_bytes, np.uint8)
        img = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
        
        if img is None:
            raise ValueError("Không thể decode ảnh từ bytes đầu vào")
        
        h, w = img.shape[:2]
        
        if max(h, w) < MIN_IMAGE_SIZE:
            scale = MIN_IMAGE_SIZE / max(h, w)
            img = cv2.resize(img, None, fx=scale, fy=scale, 
                           interpolation=cv2.INTER_CUBIC)
            print(f"[OCR] Resize lên: {w}x{h} → {img.shape[1]}x{img.shape[0]}")
        
        elif max(h, w) > MAX_IMAGE_SIZE:
            scale = MAX_IMAGE_SIZE / max(h, w)
            img = cv2.resize(img, None, fx=scale, fy=scale, 
                           interpolation=cv2.INTER_AREA)
            print(f"[OCR] Resize xuống: {w}x{h} → {img.shape[1]}x{img.shape[0]}")
        
        return img
    
    # ================================================================
    # REGION PROCESSORS
    # ================================================================
    
    def _process_text_region(self, region, full_img):
        """
        Xử lý vùng text/title/list.
        
        PP-Structure đã detect các text lines + bounding boxes.
        Ta lấy bounding boxes đó, crop từng dòng, rồi re-recognize 
        bằng VietOCR để có accuracy tiếng Việt cao hơn.
        """
        bbox = self._to_float_list(region.get('bbox', []))
        rx1, ry1, rx2, ry2 = [int(x) for x in bbox]
        region_type = region.get('type', 'text').lower()
        region_img = region.get('img', None)  # Ảnh đã crop của vùng này
        
        res = region.get('res', [])
        if not res:
            return None
        
        lines = []
        for line_info in res:
            line = self._extract_line(line_info, region_img, full_img, rx1, ry1)
            if line:
                lines.append(line)
        
        if not lines:
            return None
        
        # Sort dòng trên → dưới trong vùng
        lines.sort(key=lambda l: (l['bbox'][1], l['bbox'][0]))
        
        return {
            'type': region_type,
            'bbox': bbox,
            'lines': lines,
            'text': '\n'.join(l['text'] for l in lines)
        }
    
    def _extract_line(self, line_info, region_img, full_img, offset_x, offset_y):
        """
        Trích xuất 1 dòng text từ kết quả PP-Structure.
        Crop ảnh dòng → VietOCR recognize → trả về text + bbox.
        """
        try:
            # Parse PP-Structure result format
            text_region, paddle_text, confidence = self._parse_line_info(line_info)
            
            if text_region is None:
                return None
            
            # Bounding rect từ 4 điểm polygon (Tọa độ do PaddleOCR PP-Structure trả về mặc định đã là absolute)
            pts = np.array(text_region, dtype=np.float32)
            abs_lx1 = max(0, int(pts[:, 0].min()))
            abs_ly1 = max(0, int(pts[:, 1].min()))
            abs_lx2 = int(pts[:, 0].max())
            abs_ly2 = int(pts[:, 1].max())
            
            # Thêm Padding (mở rộng ảnh ra vài pixel) để VietOCR không bị mất dấu ở sát mép
            PAD = 3
            fh, fw = full_img.shape[:2]
            crop_x1 = max(0, abs_lx1 - PAD)
            crop_y1 = max(0, abs_ly1 - PAD)
            crop_x2 = min(fw, abs_lx2 + PAD)
            crop_y2 = min(fh, abs_ly2 + PAD)
            
            # Crop text line trực tiếp từ full_img bằng tọa độ đã có padding
            line_crop = full_img[crop_y1:crop_y2, crop_x1:crop_x2]
            
            # Validate crop
            if line_crop.size == 0 or line_crop.shape[0] < 3 or line_crop.shape[1] < 3:
                if paddle_text and paddle_text.strip():
                    return {
                        'text': paddle_text.strip(),
                        'bbox': [abs_lx1, abs_ly1, abs_lx2, abs_ly2],
                        'confidence': confidence
                    }
                return None
            
            # Re-recognize với VietOCR cho tiếng Việt chính xác
            try:
                pil_img = Image.fromarray(cv2.cvtColor(line_crop, cv2.COLOR_BGR2RGB))
                text = self.vietocr.predict(pil_img)
            except Exception as e:
                print(f"[OCR] VietOCR lỗi, dùng PaddleOCR fallback: {e}")
                text = paddle_text
            
            if not text or not text.strip():
                return None
            
            return {
                'text': text.strip(),
                'bbox': [abs_lx1, abs_ly1, abs_lx2, abs_ly2],
                'confidence': confidence
            }
            
        except Exception as e:
            print(f"[OCR] Lỗi extract line: {e}")
            return None
    
    def _parse_line_info(self, line_info):
        """
        Parse kết quả text line từ PP-Structure.
        
        PP-Structure trả về 2 format tùy version:
        - Format A (dict): {'text_region': [...], 'text': '...', 'confidence': 0.9}
        - Format B (list): [[[x1,y1],[x2,y2],[x3,y3],[x4,y4]], ('text', 0.9)]
        """
        text_region = None
        paddle_text = ''
        confidence = 0.0
        
        if isinstance(line_info, dict):
            text_region = line_info.get('text_region')
            paddle_text = line_info.get('text', '')
            confidence = float(line_info.get('confidence', 0))
            
        elif isinstance(line_info, (list, tuple)) and len(line_info) >= 2:
            text_region = line_info[0]
            text_data = line_info[1]
            
            if isinstance(text_data, (list, tuple)) and len(text_data) >= 2:
                paddle_text = str(text_data[0])
                confidence = float(text_data[1])
            elif isinstance(text_data, str):
                paddle_text = text_data
        
        return text_region, paddle_text, confidence
    
    def _process_table(self, region, full_img):
        """
        Xử lý vùng bảng.
        Sử dụng cell_bbox để lấy tọa độ từng ô (cell) trong bảng, cắt ảnh và dùng VietOCR đọc lại chữ để có dấu.
        """
        bbox = self._to_float_list(region.get('bbox', []))
        rx1, ry1, rx2, ry2 = [int(x) for x in bbox]
        res = region.get('res', {})
        
        table_html = ''
        cell_bboxes = []
        if isinstance(res, dict):
            table_html = res.get('html', '')
            cell_bboxes = res.get('cell_bbox', [])
            
        # Re-recognize table cells with VietOCR
        if table_html and cell_bboxes:
            print(f"[OCR] Đang dịch lại {len(cell_bboxes)} ô trong bảng sang Tiếng Việt...")
            # Tìm tất cả các cặp thẻ <td>...</td> hoặc <th>...</th>
            pattern = r'(<(?:td|th)[^>]*>)(.*?)(</(?:td|th)>)'
            matches = list(re.finditer(pattern, table_html))
            
            if len(matches) == len(cell_bboxes):
                new_html = ""
                last_idx = 0
                for i, match in enumerate(matches):
                    new_html += table_html[last_idx:match.start(1)]
                    open_tag = match.group(1)
                    old_text = match.group(2)
                    close_tag = match.group(3)
                    
                    c_bbox = cell_bboxes[i]
                    new_text = old_text
                    
                    if c_bbox is not None and len(c_bbox) >= 4:
                        pts = np.array(c_bbox, dtype=np.float32)
                        if pts.shape == (4, 2): # Polygon 4 điểm
                            cx1 = int(pts[:, 0].min())
                            cy1 = int(pts[:, 1].min())
                            cx2 = int(pts[:, 0].max())
                            cy2 = int(pts[:, 1].max())
                        else: # [x1, y1, x2, y2]
                            cx1, cy1, cx2, cy2 = int(pts[0]), int(pts[1]), int(pts[2]), int(pts[3])
                            
                        # Tọa độ cell_bbox của PP-Structure thường là relative so với ảnh của Bảng. 
                        # Hoặc absolute. Ta tự động phát hiện:
                        if cx2 <= (rx2 - rx1) + 10 and cy2 <= (ry2 - ry1) + 10:
                            # Tọa độ là Relative -> Chuyển thành Absolute
                            cx1 += rx1
                            cy1 += ry1
                            cx2 += rx1
                            cy2 += ry1
                            
                        # Thêm Padding và Crop
                        PAD = 2
                        fh, fw = full_img.shape[:2]
                        crop_x1 = max(0, cx1 - PAD)
                        crop_y1 = max(0, cy1 - PAD)
                        crop_x2 = min(fw, cx2 + PAD)
                        crop_y2 = min(fh, cy2 + PAD)
                        
                        cell_crop = full_img[crop_y1:crop_y2, crop_x1:crop_x2]
                        
                        # Chạy VietOCR
                        if cell_crop.size > 0 and cell_crop.shape[0] >= 3 and cell_crop.shape[1] >= 3:
                            try:
                                pil_img = Image.fromarray(cv2.cvtColor(cell_crop, cv2.COLOR_BGR2RGB))
                                v_text = self.vietocr.predict(pil_img)
                                if v_text and v_text.strip():
                                    new_text = v_text.strip()
                            except Exception:
                                pass
                                
                    new_html += f"{open_tag}{new_text}{close_tag}"
                    last_idx = match.end(3)
                
                new_html += table_html[last_idx:]
                table_html = new_html
            else:
                print(f"[OCR] Cảnh báo: Số thẻ HTML ({len(matches)}) khác số lượng bbox ({len(cell_bboxes)}). Giữ nguyên tiếng Anh.")
        
        # Thêm CSS class cho table
        if table_html:
            table_html = table_html.replace(
                '<table>', 
                '<table class="ocr-table-content">', 
                1
            )
        
        # Trích xuất plain text từ HTML table
        plain_text = self._html_to_plain_text(table_html)
        
        return {
            'type': 'table',
            'bbox': bbox,
            'lines': [],
            'text': plain_text,
            'html': table_html
        }
    
    def _process_figure(self, region):
        """Xử lý vùng hình ảnh — chỉ ghi nhận vị trí."""
        bbox = self._to_float_list(region.get('bbox', []))
        return {
            'type': 'figure',
            'bbox': bbox,
            'lines': [],
            'text': '[Hình ảnh]'
        }
    
    # ================================================================
    # READING ORDER
    # ================================================================
    
    def _sort_reading_order(self, blocks):
        """
        Sắp xếp blocks theo thứ tự đọc tự nhiên.
        
        Thuật toán:
        1. Nhóm blocks cùng "dòng" (y center gần nhau)
        2. Trong mỗi dòng: sort trái → phải
        3. Giữa các dòng: sort trên → dưới
        """
        if len(blocks) <= 1:
            return blocks
        
        # Tính chiều cao trung bình để xác định ngưỡng "cùng dòng"
        heights = [b['bbox'][3] - b['bbox'][1] for b in blocks]
        avg_height = np.mean(heights) if heights else 30
        line_threshold = avg_height * 0.4  # Giảm từ 0.6 xuống 0.4 để không bị gộp sai các dòng đứng gần nhau
        
        # Sort sơ bộ theo y
        blocks.sort(key=lambda b: b['bbox'][1])
        
        # Nhóm thành các dòng
        lines = []
        current_line = [blocks[0]]
        current_y = (blocks[0]['bbox'][1] + blocks[0]['bbox'][3]) / 2
        
        for block in blocks[1:]:
            block_y = (block['bbox'][1] + block['bbox'][3]) / 2
            
            if abs(block_y - current_y) < line_threshold:
                # Cùng dòng
                current_line.append(block)
            else:
                # Dòng mới
                current_line.sort(key=lambda b: b['bbox'][0])
                lines.append(current_line)
                current_line = [block]
                current_y = block_y
        
        # Dòng cuối
        current_line.sort(key=lambda b: b['bbox'][0])
        lines.append(current_line)
        
        # Flatten theo thứ tự đọc
        return [block for line in lines for block in line]
    
    # ================================================================
    # HELPERS
    # ================================================================
    
    @staticmethod
    def _to_float_list(arr):
        """Convert numpy array hoặc list thành list of float."""
        if hasattr(arr, 'tolist'):
            return [float(x) for x in arr.tolist()]
        return [float(x) for x in arr]
    
    @staticmethod
    def _html_to_plain_text(html_str):
        """Loại bỏ HTML tags, trả về plain text."""
        if not html_str:
            return ''
        text = re.sub(r'</t[dh]>', '\t', html_str)     # Tab giữa các cell
        text = re.sub(r'</tr>', '\n', text)              # Newline giữa các hàng
        text = re.sub(r'<[^>]+>', '', text)              # Bỏ tất cả tags
        text = re.sub(r'\t+', '\t', text)                # Clean tabs
        text = re.sub(r' +', ' ', text)                  # Clean spaces
        return text.strip()
