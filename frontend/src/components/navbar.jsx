import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  if (!user) return null;

  const handleLogout = () => {
    setMenuOpen(false);
    logout();
    navigate("/login", { replace: true });
  };

  const initials = (user.name || "U")
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <header
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        padding: "12px 24px",
        borderBottom: "1px solid #e5e7eb",
        backgroundColor: "#ffffff",
        boxShadow: "0 1px 2px rgba(0, 0, 0, 0.04)",
        marginBottom: 24,
        position: "sticky",
        top: 0,
        zIndex: 50,
      }}
    >
      <div style={{ fontSize: 18, fontWeight: 700, color: "#111827", letterSpacing: "-0.01em" }}>
        School Management
      </div>

      <div ref={dropdownRef} style={{ position: "relative" }}>
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-label="Open profile menu"
          title="Account"
          style={{
            width: 40,
            height: 40,
            borderRadius: "50%",
            border: "2px solid #e5e7eb",
            padding: 0,
            overflow: "hidden",
            cursor: "pointer",
            backgroundColor: "#1f2937",
            color: "#ffffff",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontWeight: 600,
            fontSize: 14,
          }}
        >
          {user.profilePic ? (
            <img
              src={user.profilePic}
              alt={user.name}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          ) : (
            <span>{initials}</span>
          )}
        </button>

        {menuOpen && (
          <div
            style={{
              position: "absolute",
              right: 0,
              top: 48,
              width: 220,
              backgroundColor: "#ffffff",
              border: "1px solid #e5e7eb",
              borderRadius: 10,
              boxShadow: "0 10px 25px rgba(0, 0, 0, 0.1)",
              padding: 12,
              zIndex: 100,
            }}
          >
            <div
              style={{
                paddingBottom: 10,
                marginBottom: 10,
                borderBottom: "1px solid #f3f4f6",
              }}
            >
              <div style={{ fontWeight: 600, fontSize: 14, color: "#111827" }}>
                {user.name}
              </div>
              <div
                style={{
                  fontSize: 12,
                  color: "#6b7280",
                  textTransform: "capitalize",
                  marginTop: 2,
                }}
              >
                {user.role}
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              style={{
                width: "100%",
                padding: "8px 12px",
                backgroundColor: "#dc2626",
                color: "#ffffff",
                border: "none",
                borderRadius: 6,
                fontWeight: 600,
                fontSize: 13,
                cursor: "pointer",
              }}
            >
              Logout
            </button>
          </div>
        )}
      </div>
    </header>
  );
}