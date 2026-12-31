import React, { useEffect, useState, useRef } from "react";
import Sidebar from "./SideBar";
import { useParams, useNavigate } from "react-router-dom";

function OcrHistoryDetail({ setAuthenticated }) {
  const [isCopied, setIsCopied] = useState(false);
  const [base64Image, setBase64Image] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [result, setResult] = useState("");
  const [html, setHtml] = useState("");
  const [createdAt, setCreatedAt] = useState("");
  const [fileName, setFileName] = useState("");
  const [fileSize, setFileSize] = useState(0);
  const [showToast, setShowToast] = useState(false);
  const [contentType, setContentType] = useState("image/png");

  // Ưu tiên URL ảnh từ S3/backend, fallback về base64 cho dữ liệu cũ
  const imageSrc = imageUrl
    ? imageUrl
    : base64Image
      ? `data:${contentType};base64,${base64Image}`
      : "";

  const { documentId } = useParams();
  const navigate = useNavigate();

  const textAreaRef = useRef(null);

  async function handleSave() {
    const data = { html: html };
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

  const formatDateTime = (isoString) => {
    if (!isoString) return "";
    const date = new Date(isoString);
    return new Intl.DateTimeFormat("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  };

  useEffect(() => {
    // 1. Thêm try-catch để bắt lỗi mạng
    // 2. Không cần khởi tạo các biến _ trung gian rườm rà
    async function getOcrDetailById() {
      try {
        const response = await fetch(
          `/api/documents/ocr/history/detail/${documentId}`,
          {
            method: "GET",
            headers: {
              Accept: "application/json",
            },
          },
        );

        if (!response.ok) {
          console.error("Lỗi khi tải chi tiết OCR:", response.status);
          return;
        }

        const data = await response.json();

        // Cập nhật state trực tiếp từ data API trả về
        setImageUrl(data.imageUrl || "");
        setBase64Image(data.base64FileData || "");
        setResult(data.result || "");
        setHtml(data.html || "");
        setFileName(data.fileName || "");
        setFileSize(data.fileSize || 0);
        setContentType(data.contentType || "image/png");

        // Nhớ format lại ngày giờ trước khi set
        setCreatedAt(formatDateTime(data.createdAt));
      } catch (error) {
        console.error("Lỗi gọi API chi tiết:", error);
      }
    }

    if (documentId) {
      getOcrDetailById();
    }
  }, [documentId]); // CỰC KỲ QUAN TRỌNG: Phải đưa documentId vào dependency array

  function handleBackHitory() {
    navigate("/history");
  }

  const handleCopy = () => {
    if (textAreaRef.current) {
      const range = document.createRange();
      range.selectNodeContents(textAreaRef.current);
      
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      
      try {
        const successful = document.execCommand("copy");
        if (!successful) throw new Error("execCommand failed");
        
        setShowToast(true);
        setTimeout(() => setShowToast(false), 3000);
      } catch (err) {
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
    setIsCopied(true);
  };

  const handleTextChange = (e) => {
    setResult(e.target.innerText);
  };

  return (
    <div className="bg-background text-on-background font-body-md selection:bg-primary-fixed selection:text-on-primary-fixed">
      <Sidebar setAuthenticated={setAuthenticated} />

      {/* Header */}
      <header className="fixed top-0 right-0 h-16 w-[calc(100%-260px)] bg-surface border-b border-outline-variant flex justify-between items-center px-lg z-40">
        <div className="flex items-center gap-4">
          <button
            onClick={handleBackHitory}
            className="hover:bg-surface-container-high rounded-full p-2 transition-all active:scale-95 text-on-surface-variant"
          >
            <span className="material-symbols-outlined">arrow_back</span>
          </button>
          <h2 className="font-headline-md text-headline-md font-bold text-on-surface">
            Chi tiết bản quét - {fileName || "Đang tải..."}
          </h2>
        </div>
        {/* ... (Phần nút chuông và avatar giữ nguyên) ... */}
      </header>

      {/* Main Workspace */}
      <main className="ml-[260px] pt-16 min-h-screen p-lg max-w-[1440px]">
        {/* Metadata & Actions Row */}
          {showToast && (
            <div className="fixed bottom-8 right-8 bg-on-surface text-surface px-6 py-3 rounded-lg shadow-xl z-[100] transition-all flex items-center gap-2">
              <span className="material-symbols-outlined text-green-400">
                check_circle
              </span>
              Đã sao chép vào bộ nhớ tạm
            </div>
          )}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-lg">
          <div className="flex flex-wrap gap-4">
            <div className="flex items-center gap-6 px-lg py-3 bg-white border border-outline-variant rounded-xl shadow-sm">
              <div className="flex flex-col">
                <span className="text-[10px] uppercase tracking-wider text-on-surface-variant font-bold">
                  Ngày thực hiện
                </span>
                <span className="text-sm font-medium text-on-surface">
                  {createdAt || "--/--/----"}
                </span>
              </div>
              <div className="w-px h-8 bg-outline-variant"></div>
              <div className="flex flex-col">
                <span className="text-[10px] uppercase tracking-wider text-on-surface-variant font-bold">
                  Định dạng
                </span>
                {/* Nên làm tròn / format fileSize ở đây nếu nó đang là dạng Byte */}
                <span className="text-sm font-medium text-on-surface">
                  {contentType} - {fileSize} bytes
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleCopy}
              className="flex items-center gap-2 px-4 py-2 border border-primary text-primary rounded-lg font-medium hover:bg-surface-container transition-all active:scale-95"
            >
              {isCopied ? (
                <>
                  <span className="material-symbols-outlined text-[20px]">
                    check
                  </span>
                  Đã chép
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-[20px]">
                    content_copy
                  </span>
                  Sao chép
                </>
              )}
            </button>
            {/* ... (Phần Dropdown xuất file giữ nguyên) ... */}
            <div className="flex items-center gap-3">
                  <div className="relative inline-block text-left">
                    <button onClick={handleSave} className="bg-primary text-on-primary px-6 py-2 rounded-lg font-bold flex items-center gap-2 hover:opacity-90 active:scale-95 transition-all">
                      <span className="material-symbols-outlined">
                        save
                      </span>
                      Lưu
                    </button>
                  </div>
                </div>
          </div>
          
        </div>

        {/* OCR Hybrid Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-lg h-[calc(100vh-210px)] min-h-[600px]">
          {/* Left Pane: Source Image */}
          <div className="bg-white border border-outline-variant rounded-xl overflow-hidden flex flex-col shadow-sm">
            <div className="px-md py-3 border-b border-outline-variant flex justify-between items-center bg-surface-container-low">
              <span className="text-sm font-bold text-on-surface-variant flex items-center gap-2">
                <span className="material-symbols-outlined text-md">image</span>
                TÀI LIỆU GỐC
              </span>
            </div>
            <div className="flex-1 p-8 flex items-center justify-center overflow-auto bg-[#e2e8f0]">
              {/* Kiểm tra nếu có imageSrc thì mới render thẻ img, tránh hiển thị thẻ img rỗng khi chưa gọi API xong */}
              {imageSrc ? (
                <img
                  alt="Document Scan"
                  className="max-w-full shadow-2xl rounded-sm border border-white"
                  src={imageSrc}
                />
              ) : (
                <div className="flex items-center justify-center h-full w-full text-on-surface-variant">
                  Đang tải ảnh...
                </div>
              )}
            </div>
          </div>

          {/* Right Pane: Extracted Text */}
          <div className="bg-white border border-outline-variant rounded-xl overflow-hidden flex flex-col shadow-sm">
            <div className="px-md py-3 border-b border-outline-variant flex justify-between items-center bg-surface-container-low">
              <span className="text-sm font-bold text-on-surface-variant flex items-center gap-2">
                <span className="material-symbols-outlined text-md">
                  subject
                </span>
                VĂN BẢN TRÍCH XUẤT
              </span>
              <span className="text-[10px] bg-primary text-on-primary px-2 py-0.5 rounded-full font-bold">
                EDITABLE
              </span>
            </div>
            <div className="flex-1 p-lg ocr-pane-scroll overflow-y-auto font-body-md text-on-surface leading-relaxed">
              {/* <textarea
                className="w-full h-full resize-none border-none focus:ring-0 font-body-md text-on-surface leading-relaxed p-0 custom-scrollbar focus:outline-none"
                value={result}
                ref={textAreaRef}
                onChange={handleTextChange} // RẤT QUAN TRỌNG: Cần onChange để cho phép người dùng sửa text
                placeholder="Nội dung trích xuất sẽ hiển thị ở đây..."
              /> */}
              <div
                          className="w-full h-full resize-none border-none focus:ring-0 font-body-md text-on-surface leading-relaxed p-0 custom-scrollbar focus:outline-none"
                          ref={textAreaRef}
                          contentEditable={true}
                          // Bỏ qua cảnh báo của React khi dùng contentEditable cùng dangerouslySetInnerHTML
                          suppressContentEditableWarning={true}
                          // Khi người dùng sửa xong và click ra ngoài, cập nhật lại state
                          onBlur={(e) => handleTextChange(e)}
                          dangerouslySetInnerHTML={{ __html: html }}
                        />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default OcrHistoryDetail;
