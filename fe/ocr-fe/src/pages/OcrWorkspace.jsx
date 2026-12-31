import React, { useState, useRef, useEffect } from "react";
import Sidebar from "./SideBar";
import Header from "./Header";
import defaultAvt from "../assets/defaultAvt.png";

function OcrWorkspace({ setAuthenticated }) {
  // 1. Quản lý trạng thái (State) giao diện
  const [showResults, setShowResults] = useState(false);
  const [imagePreview, setImagePreview] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [documentId, setDocumentId] = useState("");
  const [ocrText, setOcrText] = useState("");
  const [avtBase64Img, setAvtBase64Img] = useState("");

  // 2. Tham chiếu đến các phần tử DOM thay cho document.getElementById
  const fileInputRef = useRef(null);
  const textAreaRef = useRef(null);
  const pollingIntervalRef = useRef(null);

  useEffect(() => {
    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
      }
    };
  }, []);

  const avtImageSrc = (avtBase64Img && avtBase64Img!== "null")
    ? `data:image/png;base64,${avtBase64Img}`
    : defaultAvt;

  useEffect(() => {
    const avt = localStorage.getItem("avatar");
    setAvtBase64Img(avt);
  }, []);

  async function handleSave() {
    const data = { html: ocrText };
    const response = await fetch(`/api/documents/${documentId}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    });
    if (!response.ok) {
      alert("Có lỗi xảy ra, vui lòng thử lại!");
      return;
    }
    alert("Lưu thay đổi thành công!");
  }

  async function processFile(file) {
    if (!file) return;

    const reader = new FileReader();

    reader.onload = async (event) => {
      setImagePreview(event.target.result);
      setShowResults(true);
      setIsLoading(true);

      const formData = new FormData();
      const userId = localStorage.getItem("userId");
      formData.append("file", file);
      formData.append("userId", userId);
      try {
        const responseId = await fetch("/api/documents/ocr/id", {
          method: "POST",
          body: formData,
        });
        if (!responseId.ok) {
          setIsLoading(false);
          alert("Có lỗi xảy ra, vui lòng thử lại!");
          return;
        }
        const resultId = await responseId.json();
        setDocumentId(resultId.id);

        if (pollingIntervalRef.current) {
          clearInterval(pollingIntervalRef.current);
        }

        const MAX_POLL_ATTEMPTS = 60; // Tối đa 3 phút (60 * 3s)
        let pollAttempts = 0;

        pollingIntervalRef.current = setInterval(async () => {
          pollAttempts += 1;
          try {
            const responseData = await fetch(
              `/api/documents/ocr/data/${resultId.id}`,
              {
                method: "GET",
                headers: {
                  "Content-Type": "application/json",
                  Accept: "application/json",
                },
              },
            );
            if (!responseData.ok) {
              clearInterval(pollingIntervalRef.current);
              pollingIntervalRef.current = null;
              setIsLoading(false);
              alert("Có lỗi xảy ra, vui lòng thử lại!");
              return;
            }

            const resultData = await responseData.json();
            const status = (resultData.status || "").toUpperCase();

            if (status === "ERROR" || status === "FAILED") {
              clearInterval(pollingIntervalRef.current);
              pollingIntervalRef.current = null;
              setIsLoading(false);
              alert("Xử lý OCR thất bại, vui lòng thử lại với ảnh khác!");
              return;
            }

            const documentData = resultData.html;
            if (
              documentData !== null &&
              documentData !== undefined &&
              documentData !== ""
            ) {
              setIsLoading(false);
              setOcrText(documentData);
              clearInterval(pollingIntervalRef.current);
              pollingIntervalRef.current = null;
              return;
            }

            if (pollAttempts >= MAX_POLL_ATTEMPTS) {
              clearInterval(pollingIntervalRef.current);
              pollingIntervalRef.current = null;
              setIsLoading(false);
              alert("Quá thời gian chờ xử lý OCR. Vui lòng kiểm tra lại trong Lịch sử OCR.");
            }
          } catch (pollErr) {
            console.error("Lỗi polling OCR:", pollErr);
            if (pollAttempts >= MAX_POLL_ATTEMPTS) {
              clearInterval(pollingIntervalRef.current);
              pollingIntervalRef.current = null;
              setIsLoading(false);
            }
          }
        }, 3000);
      } catch (error) {
        console.error("Lỗi gọi API:", error);
        setIsLoading(false);
        alert("Không kết nối được server");
      }
    };

    reader.readAsDataURL(file);
  }

  async function handleFileChange(e) {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      await processFile(e.target.files[0]);
    }
  }

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const resetUI = () => {
    setShowResults(false);
    setImagePreview("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    setOcrText("");
    setDocumentId("");
  };

  const copyText = () => {
    if (textAreaRef.current) {
      const range = document.createRange();
      range.selectNodeContents(textAreaRef.current);
      
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      
      try {
        // Dùng execCommand ưu tiên số 1 vì nó đóng gói mã HTML rất chuẩn (chuẩn CF_HTML của Windows)
        // Nhờ đó MS Word sẽ giữ được 100% định dạng (căn lề, in đậm, bảng).
        const successful = document.execCommand("copy");
        if (!successful) throw new Error("execCommand failed");
        
        setShowToast(true);
        setTimeout(() => setShowToast(false), 3000);
      } catch (err) {
        // Fallback dùng Clipboard API
        const htmlBlob = new Blob([textAreaRef.current.innerHTML], { type: "text/html" });
        const textBlob = new Blob([textAreaRef.current.innerText], { type: "text/plain" });
        const clipboardItem = new window.ClipboardItem({
          "text/html": htmlBlob,
          "text/plain": textBlob,
        });
        navigator.clipboard.write([clipboardItem]).then(() => {
          setShowToast(true);
          setTimeout(() => setShowToast(false), 3000);
        });
      }
    }
  };

  // Các hàm xử lý Drag & Drop
  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  return (
    <div className="bg-background text-on-background font-body-md selection:bg-primary-fixed selection:text-on-primary-fixed">
      <Sidebar setAuthenticated={setAuthenticated} />
      <div className="ml-[260px] min-h-screen flex flex-col">
        {/* Header */}
        <header className="h-16 flex justify-between items-center px-lg bg-surface border-b border-outline-variant sticky top-0 z-40">
          <div className="flex items-center gap-4">
            <span className="font-headline-md text-headline-md font-bold text-on-surface dark:text-inverse-on-surface">
              Nhận diện văn bản (OCR)
            </span>
          </div>
          <div className="flex items-center gap-4">
            <div className="w-8 h-8 rounded-full overflow-hidden border border-outline-variant">
              <img
                alt="User Avatar"
                className="w-full h-full object-cover"
                src={avtImageSrc}
              />
            </div>
          </div>
        </header>

        {/* Canvas */}
        <div className="p-lg flex-1 overflow-auto custom-scrollbar relative">
          {/* Thông báo Toast chuẩn React */}
          {showToast && (
            <div className="fixed bottom-8 right-8 bg-on-surface text-surface px-6 py-3 rounded-lg shadow-xl z-[100] transition-all flex items-center gap-2">
              <span className="material-symbols-outlined text-green-400">
                check_circle
              </span>
              Đã sao chép vào bộ nhớ tạm
            </div>
          )}

          {/* Upload Section - Ẩn khi showResults là true */}
          {!showResults && (
            <section className="max-w-4xl mx-auto py-12">
              <div
                className={`border-2 border-dashed rounded-xl p-12 text-center flex flex-col items-center justify-center transition-all group ${
                  isDragging
                    ? "border-primary bg-surface-container"
                    : "border-outline-variant bg-surface-container-lowest hover:border-primary"
                }`}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
              >
                <div className="w-20 h-20 bg-surface-container-low rounded-full flex items-center justify-center mb-6 group-hover:bg-primary-fixed transition-colors">
                  <span className="material-symbols-outlined text-primary text-5xl">
                    photo_camera
                  </span>
                </div>
                <h3 className="font-headline-md text-headline-md text-on-surface mb-2">
                  Tải ảnh lên để bắt đầu
                </h3>
                <p className="text-on-surface-variant mg-b-2rem max-w-24rem mx-auto">
                  Kéo và thả hình ảnh vào đây hoặc click để chọn tệp từ máy tính
                  của bạn. Hỗ trợ JPG, PNG, WEBP.
                </p>
                <input
                  accept="image/*"
                  className="hidden"
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                />
                <button
                  className={`bg-primary text-on-primary px-8 py-3 rounded-lg font-bold flex items-center gap-2 hover:opacity-90 active:scale-95 transition-all shadow-lg shadow-primary-container/20 ${
                    isLoading ? "opacity-50 cursor-not-allowed" : ""
                  }`}
                  onClick={handleUploadClick}
                  disabled={isLoading}
                >
                  <span className="material-symbols-outlined">upload_file</span>
                  Chọn ảnh từ máy tính
                </button>
              </div>
            </section>
          )}

          {/* Results Section - Hiện khi showResults là true */}
          {showResults && (
            <section className="max-w-[1400px] mx-auto space-y-6">
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-3">
                  <button
                    className="p-2 hover:bg-surface-container rounded-full transition-colors"
                    onClick={resetUI}
                  >
                    <span className="material-symbols-outlined">
                      arrow_back
                    </span>
                  </button>
                  <h3 className="font-headline-md text-headline-md">
                    Kết quả phân tích
                  </h3>
                  {/* <span className="px-3 py-1 bg-tertiary-container text-on-tertiary-container text-xs font-bold rounded-full">
                    98% Match
                  </span> */}
                </div>
                <div className="flex items-center gap-3">
                  <div className="relative inline-block text-left">
                    <button
                      onClick={handleSave}
                      className="bg-primary text-on-primary px-6 py-2 rounded-lg font-bold flex items-center gap-2 hover:opacity-90 active:scale-95 transition-all"
                    >
                      <span className="material-symbols-outlined">save</span>
                      Lưu
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 h-[calc(100vh-220px)]">
                {/* Cột ảnh gốc */}
                <div className="bg-surface-container-low rounded-xl border border-outline-variant overflow-hidden flex flex-col">
                  <div className="px-4 py-3 border-b border-outline-variant bg-white flex justify-between items-center">
                    <span className="text-sm font-bold text-on-surface-variant">
                      ẢNH GỐC
                    </span>
                  </div>
                  <div className="flex-1 p-8 flex items-center justify-center overflow-auto bg-[#e2e8f0]">
                    <img
                      alt="OCR Target"
                      className="max-w-full shadow-2xl rounded-sm border border-white"
                      src={imagePreview}
                    />
                  </div>
                </div>

                {/* Cột OCR Result */}
                <div className="bg-white rounded-xl border border-outline-variant flex flex-col shadow-sm">
                  <div className="px-4 py-3 border-b border-outline-variant flex justify-between items-center">
                    <span className="text-sm font-bold text-on-surface-variant">
                      VĂN BẢN TRÍCH XUẤT
                    </span>
                    <div className="flex gap-4">
                      <button
                        className="text-xs text-primary font-bold flex items-center gap-1 hover:underline"
                        onClick={copyText}
                      >
                        <span className="material-symbols-outlined text-sm">
                          content_copy
                        </span>{" "}
                        Copy
                      </button>
                    </div>
                  </div>
                  <div className="flex-1 p-6 relative">
                    {isLoading ? (
                      <div className="h-full w-full flex items-center justify-center gap-3 text-2xl">
                        <span className="material-symbols-outlined animate-spin">
                          sync
                        </span>
                        Đang xử lý...
                      </div>
                    ) : (
                      <>
                        {/* <textarea
                        ref={textAreaRef}
                        className="w-full h-full resize-none border-none focus:ring-0 font-body-md text-on-surface leading-relaxed p-0 custom-scrollbar focus:outline-none"
                        spellCheck={false}
                        value={ocrText} onChange={(e) => setOcrText(e.target.value)} 
                        // defaultValue={`CÔNG TY CỔ PHẦN CÔNG NGHỆ OCR PRO\nĐịa chỉ: 123 Đường Công Nghệ, Quận 1, TP. Hồ Chí Minh\nMã số thuế: 0102345678\n\nHÓA ĐƠN DỊCH VỤ PHẦN MỀM\nSố: HD-2023-9981\nNgày: 24/05/2024\n\nKhách hàng: Nguyễn Văn A\nNội dung: Gói đăng ký Enterprise (12 tháng)\n\nChi tiết thanh toán:\n1. Phí bản quyền: 12.000.000 VNĐ\n2. Thuế VAT (10%): 1.200.000 VNĐ\n\nTỔNG CỘNG: 13.200.000 VNĐ\n(Mười ba triệu hai trăm nghìn đồng chẵn)\n\nTrân trọng cảm ơn quý khách!\n-----------------------------------\nĐã ký bởi: OCR PRO CLOUD SERVICE`}
                      /> */}
                        <div
                          className="w-full h-full resize-none border-none focus:ring-0 font-body-md text-on-surface leading-relaxed p-0 custom-scrollbar focus:outline-none"
                          // Cho phép người dùng click vào chữ để sửa
                          ref={textAreaRef}
                          contentEditable={true}
                          // Bỏ qua cảnh báo của React khi dùng contentEditable cùng dangerouslySetInnerHTML
                          suppressContentEditableWarning={true}
                          // Khi người dùng sửa xong và click ra ngoài, cập nhật lại state
                          onBlur={(e) => setOcrText(e.currentTarget.innerHTML)}
                          dangerouslySetInnerHTML={{ __html: ocrText }}
                        />
                      </>
                    )}
                  </div>
                  <div className="px-4 py-2 border-t border-outline-variant bg-surface-container-low flex items-center justify-between">
                    {/* <div className="flex gap-4 text-xs font-code-sm text-outline">
                      <span>UTF-8</span>
                      <span>CONFIDENCE: 0.992</span>
                    </div> */}
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                      <span className="text-[10px] font-bold uppercase text-green-600">
                        Verified
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

export default OcrWorkspace;
