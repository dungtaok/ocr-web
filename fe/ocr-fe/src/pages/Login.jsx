import { use, useState } from "react";
import { useNavigate } from "react-router-dom";


function Login({setAuthenticated}) {
  const [showPassword, setShowPassword] = useState(false);
  const [isRegister, setIsRegister] = useState(false);
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const navigate = useNavigate();

  //   function

  async function handleLogin(e) {
    e.preventDefault();
    try{ 
      const formData = new FormData(e.currentTarget);
      const data = {
        username: formData.get("email"),
        password: formData.get("password")
      }

      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json"
        },
        body: JSON.stringify(data)
      });

      
      const result = await response.json();
      const authenticated = await result.authenticated;

      if(authenticated){
        const token = await result.token;
        const fullName = await result.fullName;
        const id = await result.id;
        const avatar = result.avatar;
 
        localStorage.setItem("token", token);
        localStorage.setItem("fullName", fullName);
        localStorage.setItem("userId", id);
        localStorage.setItem("avatar", avatar);
  
        setAuthenticated(true);
        navigate("/workspace");
        return;
      }

      if(!response.ok){
        alert(result.message || "Đăng nhập thất bại");
        return;
      }
      setIsRegister(false);
    } catch (error) {
      console.error("Lỗi gọi API:", error);
      alert("Không kết nối được server");
    }

  }

  async function handleRegisterSubmit(e) {
    e.preventDefault();
    try{
      var formData = new FormData(e.currentTarget);
      const password = formData.get("password");
      const confirmPassword = formData.get("confirmPassword");
  
      if(password.trim() !== confirmPassword.trim()){
        alert("Mật khẩu không trùng khớp!");
        const repasswordField = document.getElementById("confirm-password");
        setTimeout(function() {
          repasswordField.focus();
        }, 200);

        return;
      }
  
      const data = {
        fullname: formData.get("fullName"),
        username: formData.get("email"),
        password: formData.get("password")
      } 

      const response = await fetch("/api/users", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json"
        },
        body: JSON.stringify(data)
      });

      if(!response.ok){
        let errorMessage = "Đăng ký tài khoản thất bại";
        try {
          const errData = await response.json();
          if (errData?.message) errorMessage = errData.message;
        } catch {
          // Response không phải JSON
        }
        alert(errorMessage);
      }else{
        setAuthenticated(false);
        alert("Đăng ký tài khoản thành công!");
        setIsRegister(false);
        navigate("/auth");
      }

    }catch (error) {
      console.error("Lỗi gọi API:", error);
      alert("Không kết nối được server");
    }
  }

  const loginPanel = (
    <section className="flex-1 flex items-center justify-center bg-surface-bright p-lg min-h-screen">
      <div className="w-full max-w-[440px] space-y-xl">
        <div className="space-y-sm text-center">
          <div className="flex items-center gap-sm mb-xl">
            <div className="w-10 h-10 bg-primary flex items-center justify-center rounded-lg">
              <span
                className="material-symbols-outlined text-white text-2xl"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                bolt
              </span>
            </div>

            <span className="font-headline-md text-headline-md font-bold text-primary">
              Alora OCR
            </span>
          </div>

          <h2 className="font-headline-md text-headline-md font-bold text-primary">
            Chào mừng bạn trở lại
          </h2>

          <p className="font-body-md text-body-md text-on-surface-variant">
            Vui lòng nhập thông tin để truy cập hệ thống OCR
          </p>
        </div>

        <form className="space-y-lg" onSubmit={handleLogin}>
          <div className="space-y-xs">
            <div className="flex justify-between items-center">
              <label
                className="font-label-md text-label-md text-on-surface-variant"
                htmlFor="email"
              >
                Email công việc
              </label>
            </div>

            <div className="relative group">
              <input
                className="w-full px-md py-sm bg-surface-container-low border border-outline-variant rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none input-transition font-body-md text-body-md placeholder:text-outline"
                id="email"
                name="email"
                placeholder="name@company.com"
                required
                type="email"
              />

              <span className="material-symbols-outlined absolute right-md top-1/2 -translate-y-1/2 text-outline group-focus-within:text-primary">
                mail
              </span>
            </div>
          </div>

          <div className="space-y-xs">
            <div className="flex justify-between items-center">
              <label
                className="font-label-md text-label-md text-on-surface-variant"
                htmlFor="password"
              >
                Mật khẩu
              </label>
            </div>

            <div className="relative group">
              <input
                name="password"
                className="w-full px-md py-sm bg-surface-container-low border border-outline-variant rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none input-transition font-body-md text-body-md placeholder:text-outline"
                id="password"
                name="password"
                placeholder="••••••••"
                required
                type={showPassword ? "text" : "password"}
              />

              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="material-symbols-outlined absolute right-md top-1/2 -translate-y-1/2 text-outline group-focus-within:text-primary cursor-pointer"
                aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              >
                {showPassword ? "visibility_off" : "visibility"}
              </button>
            </div>
          </div>

          <div className="space-y-md">
            <button
              className="w-full bg-primary text-on-primary py-sm rounded-lg font-label-md text-label-md font-bold shadow-lg hover:bg-primary-container active:scale-[0.98] transition-all duration-200"
              type="submit"
            >
              Đăng nhập
            </button>
          </div>
        </form>

        <div className="text-center pt-xl">
          <p className="text-center font-body-md text-body-md text-on-surface-variant">
            Chưa có tài khoản?{" "}
            <button
              type="button"
              className="text-primary font-bold hover:underline ml-1"
              onClick={() => setIsRegister(true)}
            >
              Đăng ký ngay
            </button>
          </p>
        </div>
      </div>
    </section>
  );

  const registerPanel = (
    <section className="flex-1 flex items-center justify-center bg-surface-bright p-lg min-h-screen">
      <div className="w-full max-w-[440px] space-y-xl">
        <div className="flex items-center gap-sm mb-xl">
          <div className="w-10 h-10 bg-primary flex items-center justify-center rounded-lg">
            <span
              className="material-symbols-outlined text-white text-2xl"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              bolt
            </span>
          </div>

          <span className="font-headline-md text-headline-md font-bold text-primary">
            Alora OCR
          </span>
        </div>

        <div className="space-y-sm">
          <h2 className="font-headline-md text-headline-md font-bold text-primary">
            Tạo tài khoản mới
          </h2>

          <p className="font-body-md text-body-md text-on-surface-variant">
            Trải nghiệm công nghệ nhận diện ký tự.
          </p>
        </div>

        <form className="space-y-lg" onSubmit={handleRegisterSubmit}>
          <div className="space-y-xs">
            <div className="flex justify-between items-center">
              <label
                className="font-label-md text-label-md text-on-surface-variant"
                htmlFor="full-name"
              >
                Họ và tên
              </label>
            </div>
            <div className="relative group">
              <span className="material-symbols-outlined absolute right-md top-1/2 -translate-y-1/2 text-outline group-focus-within:text-primary">
                person
              </span>

              <input
                className="w-full px-md py-sm bg-surface-container-low border border-outline-variant rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none input-transition font-body-md text-body-md placeholder:text-outline"
                id="full-name"
                name="fullName"
                placeholder="Nguyễn Văn A"
                required
                type="text"
              />
            </div>
          </div>

          <div className="space-y-xs">
            <div className="flex justify-between items-center">
              <label
                className="font-label-md text-label-md text-on-surface-variant"
                htmlFor="register-email"
              >
                Địa chỉ Email
              </label>
            </div>

            <div className="relative group">
              <span className="material-symbols-outlined absolute right-md top-1/2 -translate-y-1/2 text-outline group-focus-within:text-primary">
                mail
              </span>

              <input
                className="w-full px-md py-sm bg-surface-container-low border border-outline-variant rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none input-transition font-body-md text-body-md placeholder:text-outlinew-full px-md py-sm bg-surface-container-low border border-outline-variant rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none input-transition font-body-md text-body-md placeholder:text-outline"
                id="register-email"
                name="email"
                placeholder="name@company.com"
                required
                type="email"
              />
            </div>
          </div>

          <div className="space-y-xs">
            <div className="flex justify-between items-center">
              <label
                className="font-label-md text-label-md text-on-surface-variant"
                htmlFor="register-password"
              >
                Mật khẩu
              </label>
            </div>

            <div className="relative group">

              <input
                className="w-full px-md py-sm bg-surface-container-low border border-outline-variant rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none input-transition font-body-md text-body-md placeholder:text-outlinew-full px-md py-sm bg-surface-container-low border border-outline-variant rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none input-transition font-body-md text-body-md placeholder:text-outline"
                id="register-password"
                name="password"
                placeholder="••••••••"
                required
                type={showRegisterPassword ? "text" : "password"}
              />

              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="material-symbols-outlined absolute right-md top-1/2 -translate-y-1/2 text-outline group-focus-within:text-primary cursor-pointer"
                aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              >
                {showPassword ? "visibility_off" : "visibility"}
              </button>
            </div>
          </div>

          <div className="space-y-xs">
            <div className="flex justify-between items-center">
              <label
                className="font-label-md text-label-md text-on-surface-variant"
                htmlFor="confirm-password"
              >
                Xác nhận mật khẩu
              </label>
            </div>

            <div className="relative group">
              <input
                className="w-full px-md py-sm bg-surface-container-low border border-outline-variant rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none input-transition font-body-md text-body-md placeholder:text-outline"
                id="confirm-password"
                name="confirmPassword"
                placeholder="••••••••"
                required
                type={showConfirmPassword ? "text" : "password"}
              />

              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="material-symbols-outlined absolute right-md top-1/2 -translate-y-1/2 text-outline group-focus-within:text-primary cursor-pointer"
                aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              >
                {showPassword ? "visibility_off" : "visibility"}
              </button>
            </div>
          </div>

          <div className="space-y-md">
            <button
              className="w-full bg-primary text-on-primary py-sm rounded-lg font-label-md text-label-md font-bold shadow-lg hover:bg-primary-container active:scale-[0.98] transition-all duration-200"
              type="submit"
            >
              Đăng ký tài khoản
            </button>
          </div>
        </form>

        <div className="text-center pt-xl">
          <p className="text-center font-body-md text-body-md text-on-surface-variant">
            Đã có tài khoản?{" "}
            <button
              type="button"
              className="text-primary font-bold hover:underline ml-1"
              onClick={() => setIsRegister(false)}
            >
              Đăng nhập
            </button>
          </p>
        </div>
      </div>
    </section>
  );

  return isRegister ? registerPanel : loginPanel;
}

export default Login;
