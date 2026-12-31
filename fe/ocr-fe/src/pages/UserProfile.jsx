import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import Sidebar from "./SideBar";
import defaultAvt from '../assets/defaultAvt.png'


const UserProfile = ({ setAuthenticated }) => {
    // State quản lý trạng thái của nút Lưu (idle, saving, success)
    const [saveStatus, setSaveStatus] = useState("idle");

    const [base64Image, setBase64Image] = useState("");
    const [fullName, setFullName] = useState("");
    const [username, setUsername] = useState("");
    const fileInputRef = useRef(null);

    // State cho modal đổi mật khẩu
    const [showPasswordModal, setShowPasswordModal] = useState(false);
    const [oldPassword, setOldPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [passwordError, setPasswordError] = useState("");
    const [passwordSaving, setPasswordSaving] = useState(false);
    const [showOldPassword, setShowOldPassword] = useState(false);
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);


    const userId = localStorage.getItem("userId");

    const imageSrc = base64Image ? `data:image/png;base64,${base64Image}` : defaultAvt;

    function openPasswordModal() {
        setOldPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setPasswordError("");
        setShowOldPassword(false);
        setShowNewPassword(false);
        setShowConfirmPassword(false);
        setShowPasswordModal(true);
    }

    function closePasswordModal() {
        setShowPasswordModal(false);
    }

    async function handleChangePassword() {
        setPasswordError("");

        if (!oldPassword || !newPassword || !confirmPassword) {
            setPasswordError("Vui lòng điền đầy đủ các trường.");
            return;
        }

        // if (newPassword.length < 6) {
        //     setPasswordError("Mật khẩu mới phải có ít nhất 6 ký tự.");
        //     return;
        // }

        if (newPassword !== confirmPassword) {
            setPasswordError("Mật khẩu mới và xác nhận mật khẩu không khớp.");
            return;
        }

        setPasswordSaving(true);

        try {
            const data = {
              oldPassword: oldPassword,
              newPassword: newPassword,
            }
            const response = await fetch(`/api/users/change-password/${userId}`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(data),
            });

            if (!response.ok) {
                const result = await response.json().catch(() => null);
                setPasswordError(result?.message || "Mật khẩu cũ không đúng hoặc có lỗi xảy ra.");
                setPasswordSaving(false);
                return;
            }

            setPasswordSaving(false);
            closePasswordModal();
            alert("Đổi mật khẩu thành công!");
        } catch (err) {
            setPasswordError("Có lỗi xảy ra, vui lòng thử lại.");
            setPasswordSaving(false);
        }
    }

    async function handleAvtChange() {
        if (fileInputRef.current) {
            fileInputRef.current.click();
        }
    }

    async function handleFileChange(event) {
        const file = event.target.files[0];

        if (file) {
            const newImageUrl = URL.createObjectURL(file);
            const formData = new FormData();
            formData.append('avtFile', file);
            const userId = localStorage.getItem("userId")
            // gửi
            const response = await fetch(`/api/users/avatar/${userId}`, {
                method: "POST",
                body: formData
            });

            if (!response.ok) {
                alert("Có lỗi xảy ra, vui lòng thử lại!");
                return;
            }

            const avtResponse = await fetch(`/api/users/avatar/${userId}`, {
                method: "GET"
            });
            if (!avtResponse.ok) {
                alert("Có lỗi xảy ra, vui lòng thử lại!");
                return;
            }
            const result = await avtResponse.json();
            localStorage.setItem("avatar", result.avatar);
            const avtImg = document.getElementById("avatar-img");
            avtImg.src = newImageUrl;
        }
    }


    useEffect(() => {
        async function getProfile() {
            const response = await fetch(`/api/users/${userId}`, {
                method: "GET",
                headers: {
                    "Content-Type": "application/json"
                }
            })

            if (!response.ok) {
                console.log("error");
                return;
            }

            const result = await response.json();

            setBase64Image(result.avatar || "");
            setFullName(result.fullname || "");
            setUsername(result.username || "");
        }

        getProfile();
    }, []);


    async function handleSave() {
        if (saveStatus !== "idle") return;

        setSaveStatus("saving");
        const data = {
            fullName: fullName
        }
        const response = await fetch(`/api/users/${userId}`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(data)
        })

        if (!response.ok) {
            console.log("error");
            return;
        }

        setSaveStatus("success");

        setTimeout(() => {
            setSaveStatus("idle");
        }, 2000);
    };

    return (
        <div className="bg-background text-on-background font-body-md selection:bg-primary-fixed selection:text-on-primary-fixed">
            <Sidebar setAuthenticated={setAuthenticated} />
            <div className="bg-surface text-on-surface min-h-screen">
                {/* Top App Bar */}
                <header className=" fixed top-0 right-0 h-16 w-[calc(100%-260px)] bg-surface dark:bg-background border-b border-outline-variant dark:border-outline flex justify-between items-center px-lg z-40">
                    <div className="flex items-center gap-2">
                        <span className="font-headline-md text-headline-md font-bold text-on-surface dark:text-inverse-on-surface">
                            Tài khoản
                        </span>
                    </div>
                    <div className="flex items-center gap-4">
                        <div className="w-8 h-8 rounded-full overflow-hidden border border-outline-variant">
                            <img
                                alt="User Avatar"
                                className="w-full h-full object-cover"
                                src={imageSrc}
                            />
                        </div>
                    </div>
                </header>

                {/* Main Content Canvas */}
                <main className="ml-[260px] pt-16 min-h-screen bg-background">
                    <div className="max-w-[1440px] mx-auto p-lg">
                        <div className="grid grid-cols-12 gap-lg">
                            {/* Left Column: Personal Info & Language */}
                            <div className="col-span-12 lg:col-span-8 space-y-lg">
                                {/* Personal Info Card */}
                                <section className="bg-surface-container-lowest rounded-xl border border-outline-variant shadow-sm p-lg">
                                    <div className="flex items-center gap-lg mb-8">
                                        <div className="relative group">
                                            <input
                                                type="file"
                                                accept="image/*"
                                                ref={fileInputRef}
                                                onChange={handleFileChange}
                                                className="hidden"
                                            />
                                            <img
                                                id="avatar-img"
                                                alt="Profile Picture"
                                                className="w-24 h-24 rounded-full object-cover border-4 border-surface-container shadow-sm"
                                                src={imageSrc}
                                            />
                                            <button onClick={handleAvtChange} className="absolute bottom-0 right-0 bg-primary text-white p-1.5 rounded-full shadow-lg hover:scale-110 transition-transform">
                                                <span className="material-symbols-outlined text-[18px]">
                                                    edit
                                                </span>
                                            </button>
                                        </div>
                                        <div>
                                            <h3 className="font-headline-md text-headline-md text-on-surface">
                                                {fullName}
                                            </h3>
                                        </div>
                                    </div>

                                    <div className="space-y-md">
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
                                            {/* Input: Tên hiển thị (Sử dụng group-focus-within để xử lý hiệu ứng label) */}
                                            <div className="flex flex-col gap-xs group">
                                                <label className="text-label-md font-label-md text-on-surface-variant group-focus-within:text-primary transition-colors">
                                                    Tên hiển thị
                                                </label>
                                                <input
                                                    className="w-full bg-surface-container-low border border-outline-variant rounded-lg px-4 py-2.5 font-body-md text-body-md focus:ring-2 focus:ring-primary focus:border-primary outline-none transition-all"
                                                    type="text"
                                                    id="name-input"
                                                    value={fullName}
                                                    onChange={(e) => setFullName(e.target.value)}
                                                />
                                            </div>
                                            {/* Input: Email */}
                                            <div className="flex flex-col gap-xs group">
                                                <label className="text-label-md font-label-md text-on-surface-variant group-focus-within:text-primary transition-colors">
                                                    Email
                                                </label>
                                                <input
                                                    className="flex-grow bg-surface-container-low border border-outline-variant rounded-lg px-4 py-2.5 font-body-md text-body-md outline-none cursor-not-allowed"
                                                    type="email"
                                                    readOnly
                                                    value={username}
                                                />
                                            </div>
                                        </div>

                                        {/* Input: Mật khẩu */}
                                        <div className="flex flex-col gap-xs pt-2 group">
                                            <label className="text-label-md font-label-md text-on-surface-variant group-focus-within:text-primary transition-colors">
                                                Mật khẩu
                                            </label>
                                            <div className="flex gap-md">
                                                <input
                                                    className="flex-grow bg-surface-container-low border border-outline-variant rounded-lg px-4 py-2.5 font-body-md text-body-md outline-none cursor-not-allowed"
                                                    readOnly
                                                    type="password"
                                                    defaultValue="********"
                                                />
                                                <button
                                                    onClick={openPasswordModal}
                                                    className="px-6 py-2.5 border border-primary text-primary font-label-md text-label-md rounded-lg hover:bg-primary-fixed transition-colors active:scale-95"
                                                >
                                                    Thay đổi
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </section>

                                {/* OCR Settings Card */}
                                {/* <section className="bg-surface-container-lowest rounded-xl border border-outline-variant shadow-sm p-lg">
                    <div className="flex items-center gap-2 mb-6">
                    <span className="material-symbols-outlined text-primary">
                        translate
                    </span>
                    <h3 className="font-headline-md text-headline-md text-on-surface">
                        Cấu hình OCR
                    </h3>
                    </div>
                    <div className="flex flex-col gap-xs group">
                    <label className="text-label-md font-label-md text-on-surface-variant group-focus-within:text-primary transition-colors">
                        Ngôn ngữ OCR mặc định
                    </label>
                    <select
                        defaultValue="en"
                        className="w-full bg-surface-container-low border border-outline-variant rounded-lg px-4 py-2.5 font-body-md text-body-md focus:ring-2 focus:ring-primary focus:border-primary outline-none transition-all appearance-none"
                    >
                        <option value="vi">Tiếng Việt</option>
                        <option value="en">Tiếng Anh (English)</option>
                        <option value="multi">
                        Tự động phát hiện (Đa ngôn ngữ)
                        </option>
                        <option value="jp">Tiếng Nhật (日本語)</option>
                    </select>
                    <p className="text-xs text-on-surface-variant mt-1">
                        Cài đặt này sẽ áp dụng cho tất cả các bản quét mới trừ khi
                        được thay đổi thủ công.
                    </p>
                    </div>
                </section> */}
                            </div>

                            {/* Right Column: Stats & Actions */}
                            <div className="col-span-12 lg:col-span-4 space-y-lg">
                                {/* Stats Card */}
                                {/* <section className="bg-surface-container-lowest rounded-xl border border-outline-variant shadow-sm p-lg overflow-hidden relative">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full -mr-16 -mt-16 blur-2xl"></div>
                    <h3 className="font-headline-md text-headline-md text-on-surface mb-6">
                    Thống kê sử dụng
                    </h3>
                    <div className="space-y-6">
                    <div className="flex flex-col gap-2">
                        <div className="flex justify-between items-end">
                        <span className="text-on-surface-variant font-label-md text-label-md">
                            Tổng số ảnh đã quét
                        </span>
                        <span className="text-primary font-bold font-headline-md text-headline-md">
                            1,284
                        </span>
                        </div>
                        <div className="w-full h-2 bg-surface-container-high rounded-full overflow-hidden">
                        <div className="bg-primary h-full w-[65%] rounded-full"></div>
                        </div>
                        <p className="text-xs text-on-surface-variant text-right">
                        65% hạn ngạch tháng
                        </p>
                    </div>

                    <div className="flex flex-col gap-2">
                        <div className="flex justify-between items-end">
                        <span className="text-on-surface-variant font-label-md text-label-md">
                            Dung lượng lưu trữ
                        </span>
                        <span className="text-primary font-bold font-body-lg text-body-lg">
                            4.2 GB / 10 GB
                        </span>
                        </div>
                        <div className="w-full h-2 bg-surface-container-high rounded-full overflow-hidden">
                        <div className="bg-tertiary h-full w-[42%] rounded-full"></div>
                        </div>
                        <div className="flex justify-between items-center mt-1">
                        <span className="text-[10px] uppercase tracking-wider font-bold text-tertiary">
                            Sử dụng ổn định
                        </span>
                        <span className="font-code-sm text-code-sm text-on-surface-variant">
                            42%
                        </span>
                        </div>
                    </div>
                    </div>

                    <div className="mt-8 pt-6 border-t border-outline-variant flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <span
                        className="material-symbols-outlined text-green-600"
                        style={{ fontVariationSettings: "'FILL' 1" }}
                        >
                        verified
                        </span>
                        <span className="text-label-md font-label-md text-on-surface-variant">
                        Tài khoản đã xác thực
                        </span>
                    </div>
                    <span className="font-code-sm text-code-sm text-primary">
                        ID: #99021
                    </span>
                    </div>
                </section> */}

                                {/* Save Action */}
                                <div className="flex flex-col gap-md">
                                    <button
                                        onClick={handleSave}
                                        disabled={saveStatus !== "idle"}
                                        className={`w-full py-4 font-headline-md text-headline-md rounded-xl shadow-lg hover:scale-[1.02] active:scale-98 transition-all flex items-center justify-center gap-3 ${saveStatus === "success"
                                            ? "bg-green-600 text-white shadow-green-600/20"
                                            : "bg-primary text-white shadow-primary/20"
                                            }`}
                                    >
                                        {saveStatus === "idle" && (
                                            <>
                                                <span className="material-symbols-outlined">save</span>
                                                Lưu thay đổi
                                            </>
                                        )}
                                        {saveStatus === "saving" && (
                                            <>
                                                <span className="material-symbols-outlined animate-spin">
                                                    refresh
                                                </span>
                                                Đang lưu...
                                            </>
                                        )}
                                        {saveStatus === "success" && (
                                            <>
                                                <span className="material-symbols-outlined">
                                                    check_circle
                                                </span>
                                                Đã lưu thành công
                                            </>
                                        )}
                                    </button>
                                    <button className="w-full py-4 bg-transparent text-on-surface-variant border border-outline-variant font-label-md text-label-md rounded-xl hover:bg-surface-container transition-colors">
                                        Hủy bỏ
                                    </button>
                                </div>

                                {/* Promo/Help Card */}
                                {/* <div className="p-lg rounded-xl bg-primary-container text-white overflow-hidden relative group">
                    <div className="relative z-10">
                    <h4 className="font-bold mb-2">Cần thêm dung lượng?</h4>
                    <p className="text-sm opacity-90 mb-4">
                        Nâng cấp lên gói Enterprise để nhận không giới hạn lượt quét
                        và bộ nhớ đám mây.
                    </p>
                    <button className="bg-white text-primary px-4 py-2 rounded-lg font-bold text-sm hover:bg-opacity-90 transition-all">
                        Nâng cấp ngay
                    </button>
                    </div>
                    <span className="material-symbols-outlined absolute -bottom-4 -right-4 text-9xl opacity-10 rotate-12 group-hover:rotate-0 transition-transform duration-500">
                    cloud_upload
                    </span>
                </div> */}
                            </div>
                        </div>
                    </div>
                </main>
            </div>

            {/* Modal đổi mật khẩu - render qua portal để tránh bị ảnh hưởng bởi #root CSS */}
            {showPasswordModal && createPortal(
                <div
                    style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        zIndex: 9999,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        textAlign: 'left',
                    }}
                    onClick={closePasswordModal}
                >
                    {/* Backdrop */}
                    <div style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        backgroundColor: 'rgba(0, 0, 0, 0.4)',
                        backdropFilter: 'blur(4px)',
                    }} />

                    {/* Modal content */}
                    <div
                        style={{
                            position: 'relative',
                            width: '100%',
                            maxWidth: '28rem',
                            margin: '0 1rem',
                            padding: '2rem',
                            backgroundColor: '#fff',
                            borderRadius: '1rem',
                            border: '1px solid #e0e0e0',
                            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
                            fontFamily: "system-ui, 'Segoe UI', Roboto, sans-serif",
                        }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Nút đóng (X) */}
                        <button
                            onClick={closePasswordModal}
                            style={{ position: 'absolute', top: '1rem', right: '1rem', width: '2.25rem', height: '2.25rem', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%', border: 'none', background: 'none', cursor: 'pointer', color: '#777' }}
                            aria-label="Đóng"
                        >
                            <span className="material-symbols-outlined" style={{ fontSize: '22px' }}>close</span>
                        </button>

                        {/* Icon + Tiêu đề */}
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: '1.5rem' }}>
                            <div style={{ width: '3.5rem', height: '3.5rem', borderRadius: '50%', backgroundColor: 'rgba(0, 62, 199, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '0.75rem' }}>
                                <span className="material-symbols-outlined" style={{ fontSize: '28px', color: '#003ec7' }}>lock</span>
                            </div>
                            <h3 style={{ margin: 0, fontSize: '22px', fontWeight: 700, color: '#0b1c30', letterSpacing: '-0.3px' }}>
                                Thay đổi mật khẩu
                            </h3>
                            <p style={{ margin: '6px 0 0', fontSize: '15px', color: '#6b6375', textAlign: 'center' }}>
                                Nhập mật khẩu cũ và mật khẩu mới để cập nhật
                            </p>
                        </div>

                        {/* Form fields */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                            {/* Mật khẩu cũ */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                <label style={{ fontSize: '15px', color: '#374151', fontWeight: 500, fontFamily: "system-ui, 'Segoe UI', Roboto, sans-serif" }}>
                                    Mật khẩu cũ
                                </label>
                                <div style={{ position: 'relative' }}>
                                    <input
                                        style={{
                                            width: '100%',
                                            boxSizing: 'border-box',
                                            padding: '11px 44px 11px 16px',
                                            border: '1px solid #d1d5db',
                                            borderRadius: '8px',
                                            fontSize: '15px',
                                            outline: 'none',
                                            backgroundColor: '#f8f9fa',
                                            fontFamily: "system-ui, 'Segoe UI', Roboto, sans-serif",
                                            color: '#0b1c30',
                                        }}
                                        type={showOldPassword ? "text" : "password"}
                                        value={oldPassword}
                                        onChange={(e) => setOldPassword(e.target.value)}
                                        placeholder="Nhập mật khẩu hiện tại"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowOldPassword(!showOldPassword)}
                                        style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#888', padding: 0, display: 'flex', alignItems: 'center' }}
                                        tabIndex={-1}
                                    >
                                        <span className="material-symbols-outlined" style={{ fontSize: '20px', lineHeight: 1 }}>
                                            {showOldPassword ? "visibility_off" : "visibility"}
                                        </span>
                                    </button>
                                </div>
                            </div>

                            {/* Mật khẩu mới */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                <label style={{ fontSize: '15px', color: '#374151', fontWeight: 500, fontFamily: "system-ui, 'Segoe UI', Roboto, sans-serif" }}>
                                    Mật khẩu mới
                                </label>
                                <div style={{ position: 'relative' }}>
                                    <input
                                        style={{
                                            width: '100%',
                                            boxSizing: 'border-box',
                                            padding: '11px 44px 11px 16px',
                                            border: '1px solid #d1d5db',
                                            borderRadius: '8px',
                                            fontSize: '15px',
                                            outline: 'none',
                                            backgroundColor: '#f8f9fa',
                                            fontFamily: "system-ui, 'Segoe UI', Roboto, sans-serif",
                                            color: '#0b1c30',
                                        }}
                                        type={showNewPassword ? "text" : "password"}
                                        value={newPassword}
                                        onChange={(e) => setNewPassword(e.target.value)}
                                        placeholder="Nhập mật khẩu mới"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowNewPassword(!showNewPassword)}
                                        style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#888', padding: 0, display: 'flex', alignItems: 'center' }}
                                        tabIndex={-1}
                                    >
                                        <span className="material-symbols-outlined" style={{ fontSize: '20px', lineHeight: 1 }}>
                                            {showNewPassword ? "visibility_off" : "visibility"}
                                        </span>
                                    </button>
                                </div>
                            </div>

                            {/* Xác nhận mật khẩu mới */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                <label style={{ fontSize: '15px', color: '#374151', fontWeight: 500, fontFamily: "system-ui, 'Segoe UI', Roboto, sans-serif" }}>
                                    Xác nhận mật khẩu mới
                                </label>
                                <div style={{ position: 'relative' }}>
                                    <input
                                        style={{
                                            width: '100%',
                                            boxSizing: 'border-box',
                                            padding: '11px 44px 11px 16px',
                                            border: '1px solid #d1d5db',
                                            borderRadius: '8px',
                                            fontSize: '15px',
                                            outline: 'none',
                                            backgroundColor: '#f8f9fa',
                                            fontFamily: "system-ui, 'Segoe UI', Roboto, sans-serif",
                                            color: '#0b1c30',
                                        }}
                                        type={showConfirmPassword ? "text" : "password"}
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                        placeholder="Nhập lại mật khẩu mới"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                        style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#888', padding: 0, display: 'flex', alignItems: 'center' }}
                                        tabIndex={-1}
                                    >
                                        <span className="material-symbols-outlined" style={{ fontSize: '20px', lineHeight: 1 }}>
                                            {showConfirmPassword ? "visibility_off" : "visibility"}
                                        </span>
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Error message */}
                        {passwordError && (
                            <div style={{ marginTop: '12px', display: 'flex', alignItems: 'center', gap: '8px', color: '#dc2626', backgroundColor: '#fef2f2', borderRadius: '8px', padding: '10px 16px', fontSize: '13px' }}>
                                <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>error</span>
                                {passwordError}
                            </div>
                        )}

                        {/* Nút hành động */}
                        <div style={{ marginTop: '24px', display: 'flex', gap: '12px' }}>
                            <button
                                onClick={closePasswordModal}
                                style={{ flex: 1, padding: '11px', border: '1px solid #d1d5db', borderRadius: '8px', backgroundColor: 'transparent', color: '#374151', fontSize: '15px', fontWeight: 500, cursor: 'pointer', fontFamily: "system-ui, 'Segoe UI', Roboto, sans-serif" }}
                            >
                                Hủy bỏ
                            </button>
                            <button
                                onClick={handleChangePassword}
                                disabled={passwordSaving}
                                style={{ flex: 1, padding: '11px', border: 'none', borderRadius: '8px', backgroundColor: '#003ec7', color: '#fff', fontSize: '15px', fontWeight: 600, cursor: passwordSaving ? 'not-allowed' : 'pointer', opacity: passwordSaving ? 0.6 : 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontFamily: "system-ui, 'Segoe UI', Roboto, sans-serif" }}
                            >
                                {passwordSaving ? (
                                    <>
                                        <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>refresh</span>
                                        Đang xử lý...
                                    </>
                                ) : (
                                    <>
                                        <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>lock</span>
                                        Thay đổi mật khẩu
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
};

export default UserProfile;
