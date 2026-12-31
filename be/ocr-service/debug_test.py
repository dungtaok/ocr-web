import cv2
from ocr_engine import OCREngine

def test():
    engine = OCREngine.get_instance()
    with open('test.png', 'rb') as f:
        image_bytes = f.read()
    
    # Add a debug wrapper
    old_extract = engine._extract_line
    def debug_extract(line_info, region_img, full_img, offset_x, offset_y):
        text_region, paddle_text, confidence = engine._parse_line_info(line_info)
        print(f"\n[DEBUG] offset_x={offset_x}, offset_y={offset_y}")
        print(f"[DEBUG] text_region (first point): {text_region[0] if text_region else 'None'}")
        if region_img is not None:
            print(f"[DEBUG] region_img shape: {region_img.shape}")
        
        return old_extract(line_info, region_img, full_img, offset_x, offset_y)
        
    engine._extract_line = debug_extract
    
    res = engine.process(image_bytes)
    print("Done")

if __name__ == "__main__":
    test()
