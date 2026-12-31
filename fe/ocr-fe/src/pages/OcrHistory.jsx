import React from 'react';
import Sidebar from './SideBar';
import defaultAvt from '../assets/defaultAvt.png'
import { useState, useEffect } from 'react';
import OcrHistoryElement from './OcrHistoryElement';

const OcrHistory = ({setAuthenticated}) => {
  const [ocrHistoryList, setOcrHistoryList] = useState([]);
  const [avtBase64Img, setAvtBase64Img] = useState("");
  
  const avtImageSrc = (avtBase64Img && avtBase64Img!== "null") ? `data:image/png;base64,${avtBase64Img}` : defaultAvt;


  useEffect(() => {
    async function getOcrHistoryList() {
      try {
        const userId = localStorage.getItem("userId");
        
        if (!userId) return; 

        const response = await fetch(`/api/documents/ocr/history/${userId}`, {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
            "Accept": "application/json"
          }
        });

        if (!response.ok) {
          // alert("Có lỗi xảy ra, vui lòng thử lại!");
          console.log("error")
          return;
        }

        const result = await response.json();
        console.log("Dữ liệu API trả về:", result);
        
        setOcrHistoryList(Array.isArray(result) ? [...result].reverse() : result); 
      } catch(error) {
        // alert("Lỗi gọi API");
        console.error("Chi tiết lỗi:", error);
      }
    }

    getOcrHistoryList();
    const avt = localStorage.getItem("avatar");
    setAvtBase64Img(avt);
  }, []);

  return (

    <div className="bg-background text-on-background font-body-md selection:bg-primary-fixed selection:text-on-primary-fixed">

    <Sidebar setAuthenticated={setAuthenticated} />

      <header className="fixed top-0 right-0 h-16 w-[calc(100%-260px)] bg-surface dark:bg-background border-b border-outline-variant dark:border-outline flex justify-between items-center px-lg z-40">
        <div className="flex items-center gap-2">
          <span className="font-headline-md text-headline-md font-bold text-on-surface dark:text-inverse-on-surface">
            Lịch sử OCR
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

      {/* Main Content Canvas */}
      <main className="ml-[260px] pt-16 min-h-screen bg-background">
        <div className="max-w-[max-content-width] mx-auto p-lg">
          
          {/* Filter Bar */}
          
            {/* Sử dụng focus-within thay cho JS thuần */}
          {/*
          <section className="mb-lg bg-surface-container-lowest p-4 rounded-xl border border-outline-variant shadow-sm flex flex-col md:flex-row gap-4 items-center">
            <div className="relative flex-1 w-full focus-within:ring-2 focus-within:ring-primary/20 rounded-lg transition-all">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant">
                search
              </span>
              <input
                className="w-full pl-10 pr-4 py-2 bg-surface-container-low border-none rounded-lg focus:ring-2 focus:ring-primary text-body-md font-body-md outline-none"
                placeholder="Tìm kiếm tên file, nội dung trích xuất..."
                type="text"
              />
            </div>
            <div className="flex gap-2 w-full md:w-auto">
              <div className="relative flex items-center bg-surface-container-low px-3 rounded-lg border border-transparent hover:border-outline-variant">
                <span className="material-symbols-outlined text-sm mr-2 text-on-surface-variant">
                  calendar_today
                </span>
                <select className="bg-transparent border-none py-2 text-label-md font-label-md focus:ring-0 cursor-pointer outline-none">
                  <option>Tất cả thời gian</option>
                  <option>Hôm nay</option>
                  <option>7 ngày qua</option>
                  <option>Tháng này</option>
                </select>
              </div>
              <button className="bg-primary text-on-primary px-6 py-2 rounded-lg font-label-md text-label-md flex items-center gap-2 hover:bg-primary-container transition-all active:scale-95">
                <span className="material-symbols-outlined text-sm">filter_list</span>
                Lọc
              </button>
            </div>
          </section>
          */}

          {/* History List (Bento-style Grid) */}
          <div className="grid grid-cols-1 gap-4">
            {
              ocrHistoryList.map((ocrHistoryElement, index) => (
                <OcrHistoryElement 
                  key={ocrHistoryElement.id || index}
                  ocrHistoryElement={ocrHistoryElement} 
                />
              ))
            }
          </div>

          {/* Pagination */}
          {/* <div className="mt-8 flex justify-between items-center bg-surface-container-low px-6 py-4 rounded-xl border border-outline-variant">
            <span className="text-label-md text-on-surface-variant">
              Hiển thị 1-10 của 124 mục
            </span>
            <div className="flex gap-1">
              <button className="w-10 h-10 flex items-center justify-center rounded-lg hover:bg-surface-container transition-colors disabled:opacity-30 active:scale-95" disabled>
                <span className="material-symbols-outlined">chevron_left</span>
              </button>
              <button className="w-10 h-10 flex items-center justify-center rounded-lg bg-primary text-on-primary font-bold active:scale-95">
                1
              </button>
              <button className="w-10 h-10 flex items-center justify-center rounded-lg hover:bg-surface-container transition-colors active:scale-95">
                2
              </button>
              <button className="w-10 h-10 flex items-center justify-center rounded-lg hover:bg-surface-container transition-colors active:scale-95">
                3
              </button>
              <span className="px-2 self-center text-on-surface-variant">...</span>
              <button className="w-10 h-10 flex items-center justify-center rounded-lg hover:bg-surface-container transition-colors active:scale-95">
                13
              </button>
              <button className="w-10 h-10 flex items-center justify-center rounded-lg hover:bg-surface-container transition-colors active:scale-95">
                <span className="material-symbols-outlined">chevron_right</span>
              </button>
            </div>
          </div> */}

        </div>
      </main>
    </div>
  );
};

export default OcrHistory;