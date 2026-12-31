import os
import glob
import sys

def fix_dll_conflicts():
    """
    Script này xử lý lỗi xung đột DLL (WinError 127) khi dùng chung 
    PaddlePaddle và PyTorch trên Windows.
    Nguyên nhân: Cả hai thư viện đều tải bộ DLL CUDA (như cudnn, cublas, cufft...) 
    nhưng có phiên bản minor khác nhau, gây lỗi The specified procedure could not be found.
    Giải pháp: Đổi tên (backup) các DLL trùng lặp của PaddlePaddle 
    để buộc nó dùng chung DLL đã được PyTorch nạp vào bộ nhớ.
    """
    print("=" * 60)
    print("[DLL Fix] Đang tìm và xử lý xung đột DLL CUDA...")
    
    # Tìm đường dẫn của torch và nvidia packages (được cài bởi paddlepaddle-gpu)
    try:
        import site
        packages_paths = site.getsitepackages()
        if hasattr(site, 'getusersitepackages'):
            packages_paths.append(site.getusersitepackages())
    except Exception:
        packages_paths = [os.path.join(sys.prefix, 'Lib', 'site-packages')]

    torch_lib_dirs = [os.path.join(p, 'torch', 'lib') for p in packages_paths]
    nvidia_dirs = [os.path.join(p, 'nvidia') for p in packages_paths]

    torch_lib = next((d for d in torch_lib_dirs if os.path.exists(d)), None)
    nvidia_dir = next((d for d in nvidia_dirs if os.path.exists(d)), None)

    if not torch_lib or not nvidia_dir:
        print("[DLL Fix] Không tìm thấy thư mục torch/lib hoặc nvidia/ trong site-packages.")
        print("[DLL Fix] Hãy chắc chắn bạn đã cài đặt cả PyTorch và PaddlePaddle-GPU.")
        return

    # Liệt kê tất cả DLL của nvidia
    nvidia_dlls = {}
    for root, _, files in os.walk(nvidia_dir):
        for f in files:
            if f.endswith('.dll'):
                nvidia_dlls[f] = os.path.join(root, f)

    # Liệt kê DLL của PyTorch
    torch_dlls = [f for f in os.listdir(torch_lib) if f.endswith('.dll')]

    # Đổi tên các DLL trùng lặp
    conflict_count = 0
    for f in torch_dlls:
        if f in nvidia_dlls:
            nvidia_path = nvidia_dlls[f]
            if os.path.exists(nvidia_path):
                backup_path = nvidia_path + '.bak'
                try:
                    os.rename(nvidia_path, backup_path)
                    print(f"  [-] Đã vô hiệu hóa: {f}")
                    conflict_count += 1
                except FileExistsError:
                    print(f"  [!] Đã vô hiệu hóa trước đó: {f}")
                except Exception as e:
                    print(f"  [x] Lỗi khi đổi tên {f}: {e}")

    if conflict_count > 0:
        print(f"[DLL Fix] Hoàn tất! Đã vô hiệu hóa {conflict_count} file DLL trùng lặp.")
        print("[DLL Fix] PaddleOCR và VietOCR giờ đã có thể chạy chung.")
    else:
        print("[DLL Fix] Không tìm thấy DLL trùng lặp nào cần vô hiệu hóa.")
    print("=" * 60)

if __name__ == '__main__':
    fix_dll_conflicts()
