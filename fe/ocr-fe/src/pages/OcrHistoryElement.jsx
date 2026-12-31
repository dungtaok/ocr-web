import React from "react";
import { useNavigate } from "react-router-dom";

function OcrHistoryElement({key, ocrHistoryElement}) {

  const navigate = useNavigate();

  function handleOcrHistoryDetail(documentId){
    navigate(`/history/${documentId}`);
  }

  const formatDateTime = (isoString) => {
    if (!isoString) return "";
    
    const date = new Date(isoString);
    
    // Format theo chuẩn Việt Nam
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      // second: '2-digit' // Bỏ comment dòng này nếu bạn muốn hiện cả giây
    }).format(date);
  };

  const base64Image = ocrHistoryElement.base64FileData;
  const result = ocrHistoryElement.result || "";
  const htmlResult = ocrHistoryElement.html;
  const createdAt = ocrHistoryElement.createdAt;
  const fileName = ocrHistoryElement.fileName;
  const fileSize = ocrHistoryElement.fileSize;
  const contentType = ocrHistoryElement.contentType || "image/png";
  const imageSrc = ocrHistoryElement.imageUrl
    ? ocrHistoryElement.imageUrl
    : base64Image
      ? `data:${contentType};base64,${base64Image}`
      : "";
  const documentId = ocrHistoryElement.id;

  const createdAtDisplay = formatDateTime(createdAt);

  return (
    <div className="bg-white border border-outline-variant rounded-xl p-4 ocr-card-hover flex flex-col md:flex-row gap-6 items-start md:items-center group">
      <div className="w-full md:w-32 h-24 rounded-lg overflow-hidden flex-shrink-0 bg-surface-container shadow-inner">
        <img
          alt="Scan Thumbnail"
          className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity"
          src={imageSrc}
        />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex justify-between items-start mb-1">
          <h3 className="text-body-lg font-bold text-on-surface truncate">
            {fileName}
          </h3>
          {/* <span className="bg-surface-container text-primary px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider">
            98% Match
          </span> */}
        </div>
        <div className="flex items-center gap-4 text-on-surface-variant text-sm mb-3">
          <span className="flex items-center gap-1">
            <span className="material-symbols-outlined text-xs">event</span>
            {createdAtDisplay}
          </span>
          <span className="flex items-center gap-1">
            Size: {fileSize} bytes
          </span>
        </div>
        <p className="text-on-surface-variant font-code-sm text-code-sm bg-surface-container-low p-2 rounded line-clamp-1 border-l-2 border-primary-fixed-dim">
          {result.slice(0, 80) + "..."}
        </p>
      </div>
      <div className="flex gap-2 w-full md:w-auto self-end md:self-center">
        <button
          onClick={() => handleOcrHistoryDetail(documentId)}
          className="flex-1 md:flex-none px-4 py-2 text-primary font-label-md text-label-md border border-primary rounded-lg hover:bg-primary hover:text-on-primary transition-all active:scale-95 flex items-center justify-center gap-2">
          <span className="material-symbols-outlined text-sm">visibility</span>
          Xem chi tiết
        </button>
        {/* <button
          className="p-2 text-on-surface-variant hover:bg-surface-container rounded-lg transition-all active:scale-95"
          title="Tải lại"
        >
          <span className="material-symbols-outlined">refresh</span>
        </button>
        <button
          className="p-2 text-on-surface-variant hover:text-error hover:bg-error-container rounded-lg transition-all active:scale-95"
          title="Xóa"
        >
          <span className="material-symbols-outlined">delete</span>
        </button> */}
      </div>
    </div>
  );
}

export default OcrHistoryElement;
