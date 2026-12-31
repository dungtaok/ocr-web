"""
Layout Reconstructor — tái tạo layout văn bản từ kết quả OCR.

Cung cấp 3 format output:
    1. to_text()  → Plain text giữ thứ tự đọc (backward compatible)
    2. to_html()  → HTML giữ layout gốc (frontend hiển thị)  
    3. to_json()  → Structured JSON (backend xử lý)

Cách giữ layout trong HTML:
    - Mỗi block (title, text, table) có vị trí percentage-based
    - position:absolute + left/top theo % → responsive trên mọi màn hình
    - Table dùng HTML <table> native → dễ style
    - Tỷ lệ khung hình giữ nguyên bằng aspect-ratio CSS
"""

import html as html_module
import re


class LayoutReconstructor:
    """Tái tạo layout văn bản từ OCR result blocks."""
    
    # CSS được inject vào HTML output
    _CSS = """
    <style>
        .ocr-page {
            width: 100%;
            font-size: 16px;
            line-height: 1.6;
            box-sizing: border-box;
            padding: 10px;
        }
        .ocr-paragraph {
            margin: 0 0 10px 0;
            text-align: justify;
            word-wrap: break-word;
        }
        .ocr-title {
            font-weight: bold;
            font-size: 18px;
            text-align: center;
            margin: 15px 0 10px 0;
            text-transform: uppercase;
        }
        .ocr-table-container {
            width: 100%;
            margin: 15px 0;
            overflow-x: auto;
        }
        .ocr-table-content {
            width: 100%;
            border-collapse: collapse;
            font-size: 14px;
        }
        .ocr-table-content td,
        .ocr-table-content th {
            border: 1px solid #ccc;
            padding: 8px;
            text-align: left;
        }
        .ocr-table-content th {
            background: #f8f9fa;
            font-weight: bold;
        }
        .ocr-figure {
            border: 1px dashed #ccc;
            padding: 20px;
            text-align: center;
            color: #999;
            font-style: italic;
            background: #fafafa;
            margin: 15px 0;
        }
    </style>
    """
    
    @staticmethod
    def to_text(ocr_result):
        """
        Plain text output giữ thứ tự đọc đúng.
        
        Title được phân tách bằng newline.
        Table text được indent nhẹ.
        Backward compatible — trả về string giống kết quả cũ.
        """
        blocks = ocr_result.get('blocks', [])
        parts = []
        
        prev_type = None
        for block in blocks:
            block_type = block.get('type', 'text')
            text = block.get('text', '').strip()
            
            if not text:
                continue
            
            # Thêm khoảng cách giữa các block khác loại
            if prev_type and prev_type != block_type:
                parts.append('')  # Empty line separator
            
            if block_type == 'title':
                parts.append(text)
                parts.append('')  # Newline sau title
            elif block_type == 'table':
                parts.append(text)
                parts.append('')
            else:
                parts.append(text)
            
            prev_type = block_type
        
        result = '\n'.join(parts)
        result = re.sub(r'\n{3,}', '\n\n', result)
        return result.strip()
    
    @classmethod
    def to_html(cls, ocr_result):
        """
        HTML output giữ nguyên layout gốc.
        
        Cơ chế:
        - Container .ocr-page có aspect-ratio giữ tỷ lệ khung hình
        - Mỗi text line đặt tại vị trí percentage-based (responsive)
        - Table render dạng HTML <table> native
        - Figure đánh dấu vùng ảnh
        """
        blocks = ocr_result.get('blocks', [])
        page_w = ocr_result.get('page_width', 1000)
        page_h = ocr_result.get('page_height', 1400)
        
        html_parts = [cls._CSS]
        
        # Page container (Flow layout, không dùng aspect-ratio ép cứng nữa)
        html_parts.append('<div class="ocr-page">')
        
        for block in blocks:
            block_type = block.get('type', 'text')
            bbox = block.get('bbox', [0, 0, page_w, page_h])
            
            if block_type == 'table':
                html_parts.append(
                    cls._render_table_block(block, bbox, page_w, page_h)
                )
            elif block_type == 'figure':
                html_parts.append(
                    cls._render_figure_block(bbox, page_w, page_h)
                )
            else:
                html_parts.append(
                    cls._render_text_block(block, bbox, page_w, page_h)
                )
        
        html_parts.append('</div>')
        
        return '\n'.join(html_parts)
    
    @staticmethod
    def to_json(ocr_result):
        """
        Structured JSON output cho backend processing.
        
        Bao gồm tất cả blocks + metadata thống kê.
        Backend có thể dùng blocks[] để xử lý theo ý muốn.
        """
        blocks = ocr_result.get('blocks', [])
        page_w = ocr_result.get('page_width', 1000)
        page_h = ocr_result.get('page_height', 1400)
        
        # Thống kê
        total_lines = 0
        total_confidence = 0.0
        type_counts = {}
        
        for block in blocks:
            btype = block.get('type', 'text')
            type_counts[btype] = type_counts.get(btype, 0) + 1
            
            for line in block.get('lines', []):
                total_confidence += line.get('confidence', 0)
                total_lines += 1
        
        avg_confidence = (total_confidence / total_lines) if total_lines > 0 else 0
        
        return {
            'blocks': blocks,
            'metadata': {
                'page_width': page_w,
                'page_height': page_h,
                'total_blocks': len(blocks),
                'total_lines': total_lines,
                'avg_confidence': round(avg_confidence, 4),
                'block_types': type_counts
            }
        }
    
    # ================================================================
    # HTML RENDERERS (private)
    # ================================================================
    
    @staticmethod
    def _render_text_block(block, bbox, page_w, page_h):
        """Render text/title/list block theo dạng văn bản tuần tự (Flow Layout) có nhận diện căn lề."""
        lines = block.get('lines', [])
        block_type = block.get('type', 'text')
        
        if not lines:
            return ''
        
        # Gom các dòng lại thành một đoạn văn bản (Dùng <br> để giữ nguyên ngắt dòng của ảnh gốc)
        paragraph_text = '<br>'.join(html_module.escape(line.get('text', '')) for line in lines)
        
        # --- Phân tích tọa độ (bbox) để đoán căn lề (Alignment) ---
        align_style = "text-align: left;" # Mặc định
        if bbox and len(bbox) == 4 and page_w > 0:
            x1, y1, x2, y2 = bbox
            margin_left = x1 / page_w
            margin_right = (page_w - x2) / page_w
            
            # Căn giữa: Lề trái và phải tương đối bằng nhau (chênh lệch < 15%) 
            # VÀ phải cách lề một khoảng ĐỦ LỚN (> 25%) để tránh việc 1 đoạn văn dài tràn màn hình bị nhận nhầm là căn giữa
            if abs(margin_left - margin_right) < 0.15 and margin_left > 0.25:
                align_style = "text-align: center;"
            # Căn phải: Nếu chữ bắt đầu từ nửa bên phải (lề trái > 45%) VÀ sát lề phải hơn
            elif margin_left > 0.45 and margin_right < 0.3:
                align_style = "text-align: right;"
        
        if block_type == 'title':
            return f'<h3 class="ocr-title" style="{align_style}">{paragraph_text}</h3>'
        else:
            return f'<p class="ocr-paragraph" style="{align_style}">{paragraph_text}</p>'

    @staticmethod
    def _render_table_block(block, bbox, page_w, page_h):
        """Render table block."""
        table_html = block.get('html', '')
        return f'<div class="ocr-table-container">{table_html}</div>'
    
    @staticmethod
    def _render_figure_block(bbox, page_w, page_h):
        """Render figure block."""
        return f'<div class="ocr-figure">[Khu vực Hình Ảnh]</div>'
