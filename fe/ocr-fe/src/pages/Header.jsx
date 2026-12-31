import React from "react";

function Header() {
  return (
    <div>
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
              src="https://lh3.googleusercontent.com/aida-public/AB6AXuCzY7BPvqmRVY-fXR0liObl0Dh9CG1XW8dj_V_0AF8iuwkHd3CU7VdL7FupWk6a9wc4uRudxEq8NeVrtxJ2qgRYxzZruoTbWlL63Jo5cpI9Q3jR734uUqtDy2Nn5zTxfbv8ev7YiDr7MUxwnOqIMvIrOHqKI3NDzq6cATgeEA7JIMvRyEAdv13lnI9hNi3v_ZWq-UX_BstBunXPUDgsjEp9II9KqDQHaL8e3ZUjPCKupmNYGSyjNCd5xw-tbrARow1pbPe2yxLsFIWV"
            />
          </div>
        </div>
      </header>
    </div>
  );
}

export default Header;
