import React from "react";
import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";

const Sidebar = ({ setAuthenticated }) => {

    const element = 'sidebar-element flex items-center gap-3 px-4 py-3 text-on-surface-variant hover:bg-surface-container-low hover:text-primary transition-colors';
    const chosen_element = 'sidebar-element flex items-center gap-3 px-4 py-3 text-primary bg-surface-container border-l-4 border-primary font-bold transition-all duration-200';
    
    const location = useLocation();
    
    const navigate = useNavigate();

    function handleProfile(){
      navigate("/profile");
    }
    function handleOCR(){
      navigate("/workspace");
    }
    function handleHistory(){
      navigate("/history");
    }

  async function handleLogout() {
    const confirmLogout = confirm("Bạn có chắc muốn đăng xuất?");
    if (!confirmLogout) return;
    const token = localStorage.getItem("token");
    const data = {
      token: token,
    };
    const response = await fetch("/api/auth/logout", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(data),
    });
    if (!response.ok) {
      alert("Có lỗi xảy ra, vui lòng thử lại!");
      return;
    }
    localStorage.removeItem("token");
    localStorage.removeItem("fullName");
    localStorage.removeItem("userId");
    localStorage.removeItem("avatar");
    
    setAuthenticated(false);
    navigate("/auth")
  }
  return (
    <aside className="fixed left-0 top-0 h-screen w-[260px] bg-surface-container-lowest border-r border-outline-variant flex flex-col justify-between py-6 z-50">
      <div>
        <div className="px-6 mb-10 flex items-center gap-3">
          <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center text-white">
            <span
              className="material-symbols-outlined"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              document_scanner
            </span>
          </div>
          <div>
            <h2 className="font-headline-md text-headline-md font-bold text-primary">
              Alora OCR
            </h2>
          </div>
        </div>

        <nav className="space-y-1">
          <a
            id="ocr"
            className={location.pathname==="/workspace"? chosen_element:element}
            href=""
            onClick={handleOCR}
          >
            <span
              className="material-symbols-outlined"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              document_scanner
            </span>
            <span>OCR</span>
          </a>
          <a
            id="history"
            className={location.pathname==="/history"? chosen_element:element}
            href=""
            onClick={handleHistory}
          >
            <span className="material-symbols-outlined">history</span>
            <span>Lịch sử</span>
          </a>
          <a
            id="profile"
            className={location.pathname==="/profile"? chosen_element:element}
            href=""
            onClick={handleProfile}
          >
            <span className="material-symbols-outlined">person</span>
            <span>Tài khoản</span>
          </a>
        </nav>
      </div>

      <div className="px-2">
        <button onClick={handleLogout} className="w-full flex items-center gap-3 px-4 py-3 text-on-surface-variant hover:bg-error-container hover:text-on-error-container rounded-lg transition-colors">
          <span className="material-symbols-outlined">logout</span>
          <span>Đăng xuất</span>
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
