import { useEffect, useMemo, useState } from "react";
import api from "../api/axiosClient";
import { useAuth } from "../context/AuthContext";

const emptyStudentForm = {
  rollNumber: "",
  name: "",
  className: "",
  section: "",
  parentPhone: "",
  profilePic: "",
  parentEmail: "",
  parentPassword: "",
  currentParentPassword: "",
  parentInput: "",
};

const emptyTeacherForm = {
  name: "",
  teachingSubjectsInput: "",
  email: "",
  phone: "",
  password: "",
  currentPassword: "",
  profilePic: "",
};

const NAV_ITEMS = [
  { id: "students", label: "Students Directory", badge: "Students" },
  { id: "add-student", label: "Add New Student", badge: "CRUD" },
  { id: "teachers", label: "Teachers Directory", badge: "Staff" },
  { id: "add-teacher", label: "Add New Teacher", badge: "Teacher" },
];

export default function AdminDashboard() {
  const { user } = useAuth();

  // 3-line slide-out side drawer & active view
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("students");

  // Students state
  const [students, setStudents] = useState([]);
  const [form, setForm] = useState(emptyStudentForm);
  const [editingStudentId, setEditingStudentId] = useState(null);
  const [loading, setLoading] = useState(false);

  // Student full detail state
  const [selectedStudentId, setSelectedStudentId] = useState(null);
  const [studentAttendance, setStudentAttendance] = useState([]);
  const [studentMarks, setStudentMarks] = useState([]);
  const [detailsLoading, setDetailsLoading] = useState(false);

  // Teachers state (Add + Edit profile pic & password)
  const [teachers, setTeachers] = useState([]);
  const [teacherForm, setTeacherForm] = useState(emptyTeacherForm);
  const [editingTeacherId, setEditingTeacherId] = useState(null);
  const [savingTeacher, setSavingTeacher] = useState(false);

  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const selectedStudent = useMemo(
    () => students.find((s) => s._id === selectedStudentId) || null,
    [students, selectedStudentId]
  );

  const selectMenuTab = (tabId) => {
    setActiveTab(tabId);
    setDrawerOpen(false);
    setStatusMsg("");
    setErrorMsg("");
  };

  const loadStudents = async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await api.get("/students");
      setStudents(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setErrorMsg(err.response?.data?.message || "Failed to load students from database");
    } finally {
      setLoading(false);
    }
  };

  const loadTeachers = async () => {
    try {
      const res = await api.get("/users", { params: { role: "teacher" } });
      setTeachers(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setErrorMsg(err.response?.data?.message || "Failed to load teachers");
    }
  };

  const loadStudentDetails = async (studentId) => {
    if (!studentId) return;
    setDetailsLoading(true);
    try {
      const [attRes, marksRes] = await Promise.all([
        api.get("/attendance", { params: { studentId } }),
        api.get("/marks", { params: { studentId } }),
      ]);
      setStudentAttendance(Array.isArray(attRes.data) ? attRes.data : []);
      setStudentMarks(Array.isArray(marksRes.data) ? marksRes.data : []);
    } catch (err) {
      setErrorMsg(err.response?.data?.message || "Failed to load student details");
    } finally {
      setDetailsLoading(false);
    }
  };

  useEffect(() => {
    loadStudents();
    loadTeachers();
  }, []);

  const handleSelectStudent = (student) => {
    setSelectedStudentId(student._id);
    loadStudentDetails(student._id);
  };

  const handleStudentPhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setForm((prev) => ({
        ...prev,
        profilePic: String(reader.result || ""),
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleStudentSubmit = async (e) => {
    e.preventDefault();
    setStatusMsg("");
    setErrorMsg("");

    const payload = {
      rollNumber: form.rollNumber.trim(),
      name: form.name.trim(),
      className: form.className.trim(),
      section: form.section.trim(),
      parentPhone: form.parentPhone.trim(),
      profilePic: form.profilePic.trim(),
      ...(editingStudentId
        ? {
            parentIds: form.parentInput
              .split(",")
              .map((id) => id.trim())
              .filter(Boolean),
            ...(form.parentPassword.trim()
              ? { parentPassword: form.parentPassword }
              : {}),
          }
        : {
            parentEmail: form.parentEmail.trim(),
            parentPassword: form.parentPassword,
          }),
    };

    try {
      if (editingStudentId) {
        const res = await api.put(`/students/${editingStudentId}`, payload);
        setStudents((prev) =>
          prev.map((item) => (item._id === editingStudentId ? res.data : item))
        );
        setEditingStudentId(null);
        setStatusMsg(
          form.parentPassword.trim()
            ? `Updated student "${res.data.name}" and changed parent password.`
            : `Updated student "${res.data.name}" in database.`
        );
      } else {
        const res = await api.post("/students", payload);
        setStudents((prev) => [res.data, ...prev]);
        setStatusMsg(
          `Added student "${res.data.name}" (${res.data.rollNumber}) with parent login (${payload.parentEmail}).`
        );
      }
      setForm(emptyStudentForm);
      setActiveTab("students");
    } catch (err) {
      setErrorMsg(err.response?.data?.message || "Could not save student");
    }
  };

  const handleEditStudent = (e, student) => {
    e.stopPropagation();
    setStatusMsg("");
    setErrorMsg("");
    setEditingStudentId(student._id);

    const firstParent =
      Array.isArray(student.parentIds) && student.parentIds.length > 0
        ? student.parentIds[0]
        : null;
    const existingPassword =
      firstParent && typeof firstParent === "object"
        ? firstParent.plainPassword || ""
        : "";

    setForm({
      rollNumber: student.rollNumber || "",
      name: student.name || "",
      className: student.className || "",
      section: student.section || "",
      parentPhone: student.parentPhone || "",
      profilePic: student.profilePic || "",
      parentEmail: "",
      parentPassword: "",
      currentParentPassword: existingPassword,
      parentInput: (student.parentIds || [])
        .map((p) => (typeof p === "string" ? p : p.email || p._id))
        .join(", "),
    });
    setActiveTab("add-student");
  };

  const handleCancelStudentEdit = () => {
    setEditingStudentId(null);
    setForm(emptyStudentForm);
    setActiveTab("students");
  };

  const handleDeleteStudent = async (e, student) => {
    e.stopPropagation();
    setStatusMsg("");
    setErrorMsg("");
    try {
      await api.delete(`/students/${student._id}`);
      setStudents((prev) => prev.filter((item) => item._id !== student._id));
      if (selectedStudentId === student._id) {
        setSelectedStudentId(null);
        setStudentAttendance([]);
        setStudentMarks([]);
      }
      setStatusMsg(`Deleted student "${student.name}".`);
    } catch (err) {
      setErrorMsg(err.response?.data?.message || "Failed to delete student");
    }
  };

  // Teacher Add & Edit handlers
  const handleTeacherPhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setTeacherForm((prev) => ({
        ...prev,
        profilePic: String(reader.result || ""),
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleTeacherSubmit = async (e) => {
    e.preventDefault();
    setStatusMsg("");
    setErrorMsg("");
    setSavingTeacher(true);

    const subjectsArray = teacherForm.teachingSubjectsInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      if (editingTeacherId) {
        const payload = {
          name: teacherForm.name.trim(),
          email: teacherForm.email.trim(),
          phone: teacherForm.phone.trim(),
          teachingSubjects: subjectsArray,
          profilePic: teacherForm.profilePic.trim(),
          ...(teacherForm.password.trim()
            ? { password: teacherForm.password }
            : {}),
        };

        const res = await api.put(`/users/${editingTeacherId}`, payload);
        setTeachers((prev) =>
          prev.map((t) => (t._id === editingTeacherId ? res.data : t))
        );
        setEditingTeacherId(null);
        setTeacherForm(emptyTeacherForm);
        setStatusMsg(
          payload.password
            ? `Updated teacher "${res.data.name}" (photo & password updated).`
            : `Updated teacher "${res.data.name}".`
        );
        setActiveTab("teachers");
      } else {
        const payload = {
          name: teacherForm.name.trim(),
          email: teacherForm.email.trim(),
          phone: teacherForm.phone.trim(),
          password: teacherForm.password,
          role: "teacher",
          teachingSubjects: subjectsArray,
          profilePic: teacherForm.profilePic.trim(),
        };

        const res = await api.post("/users", payload);
        setTeachers((prev) => [res.data, ...prev]);
        setTeacherForm(emptyTeacherForm);
        setStatusMsg(
          `Added teacher "${res.data.name}" (${res.data.email}).`
        );
        setActiveTab("teachers");
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || "Failed to save teacher");
    } finally {
      setSavingTeacher(false);
    }
  };

  const handleEditTeacher = (teacher) => {
    setStatusMsg("");
    setErrorMsg("");
    setEditingTeacherId(teacher._id);
    setTeacherForm({
      name: teacher.name || "",
      teachingSubjectsInput: Array.isArray(teacher.teachingSubjects)
        ? teacher.teachingSubjects.join(", ")
        : "",
      email: teacher.email || "",
      phone: teacher.phone || "",
      password: "",
      currentPassword: teacher.plainPassword || "",
      profilePic: teacher.profilePic || "",
    });
    setActiveTab("add-teacher");
  };

  const handleCancelTeacherEdit = () => {
    setEditingTeacherId(null);
    setTeacherForm(emptyTeacherForm);
    setActiveTab("teachers");
  };

  const cardStyle = {
    backgroundColor: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: 12,
    padding: 20,
    boxShadow: "0 1px 3px rgba(0, 0, 0, 0.05)",
  };

  const inputStyle = {
    padding: "10px 12px",
    border: "1px solid #d1d5db",
    borderRadius: 8,
    fontSize: 14,
    outline: "none",
    width: "100%",
    boxSizing: "border-box",
  };

  const primaryBtnStyle = {
    padding: "10px 16px",
    backgroundColor: "#111827",
    color: "#ffffff",
    border: "none",
    borderRadius: 8,
    fontWeight: 600,
    fontSize: 14,
    cursor: "pointer",
  };

  const secondaryBtnStyle = {
    padding: "8px 14px",
    backgroundColor: "#f3f4f6",
    color: "#111827",
    border: "1px solid #d1d5db",
    borderRadius: 8,
    fontWeight: 500,
    fontSize: 13,
    cursor: "pointer",
  };

  const currentNavLabel =
    activeTab === "add-teacher" && editingTeacherId
      ? "Edit Teacher Profile"
      : activeTab === "add-student" && editingStudentId
      ? "Edit Student Record"
      : NAV_ITEMS.find((item) => item.id === activeTab)?.label ||
        "Students Directory";

  return (
    <div style={{ padding: "0 24px 48px", maxWidth: 1160, margin: "0 auto" }}>
      {/* Slide-out Side Navbar Drawer (3-Line Menu) */}
      {drawerOpen && (
        <div
          onClick={() => setDrawerOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(17, 24, 39, 0.45)",
            zIndex: 200,
            display: "flex",
          }}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 290,
              maxWidth: "85vw",
              height: "100%",
              backgroundColor: "#ffffff",
              borderRight: "1px solid #e5e7eb",
              boxShadow: "8px 0 24px rgba(0, 0, 0, 0.12)",
              padding: 20,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              boxSizing: "border-box",
            }}
          >
            <div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  paddingBottom: 16,
                  marginBottom: 16,
                  borderBottom: "1px solid #e5e7eb",
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: 16, color: "#111827" }}>
                    Admin Menu
                  </div>
                  <div style={{ fontSize: 12, color: "#6b7280", marginTop: 2 }}>
                    {user?.name || "Admin"}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close menu"
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 8,
                    border: "1px solid #e5e7eb",
                    backgroundColor: "#f9fafb",
                    color: "#111827",
                    fontSize: 18,
                    lineHeight: 1,
                    cursor: "pointer",
                  }}
                >
                  &times;
                </button>
              </div>

              <nav style={{ display: "grid", gap: 6 }}>
                {NAV_ITEMS.map((item) => {
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (item.id === "add-teacher") {
                          setEditingTeacherId(null);
                          setTeacherForm(emptyTeacherForm);
                        }
                        if (item.id === "add-student") {
                          setEditingStudentId(null);
                          setForm(emptyStudentForm);
                        }
                        selectMenuTab(item.id);
                      }}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "11px 12px",
                        borderRadius: 8,
                        border: isActive
                          ? "1px solid #111827"
                          : "1px solid transparent",
                        backgroundColor: isActive ? "#111827" : "#f9fafb",
                        color: isActive ? "#ffffff" : "#111827",
                        fontWeight: isActive ? 600 : 500,
                        fontSize: 14,
                        textAlign: "left",
                        cursor: "pointer",
                      }}
                    >
                      <span>{item.label}</span>
                      <span
                        style={{
                          fontSize: 11,
                          padding: "2px 7px",
                          borderRadius: 999,
                          backgroundColor: isActive
                            ? "rgba(255,255,255,0.16)"
                            : "#e5e7eb",
                          color: isActive ? "#ffffff" : "#4b5563",
                        }}
                      >
                        {item.badge}
                      </span>
                    </button>
                  );
                })}
              </nav>
            </div>

            <div
              style={{
                display: "grid",
                gap: 8,
                paddingTop: 16,
                borderTop: "1px solid #e5e7eb",
              }}
            >
              <button
                type="button"
                onClick={() => {
                  loadStudents();
                  loadTeachers();
                  setDrawerOpen(false);
                }}
                style={{ ...secondaryBtnStyle, width: "100%", padding: "9px 12px" }}
              >
                Refresh All Data
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Top Dashboard Bar with 3-Line Menu Trigger */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          marginBottom: 20,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open admin navigation menu"
            title="Open Menu"
            style={{
              width: 42,
              height: 42,
              borderRadius: 10,
              border: "1px solid #d1d5db",
              backgroundColor: "#ffffff",
              color: "#111827",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 4,
              cursor: "pointer",
              boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
            }}
          >
            <span
              style={{
                width: 18,
                height: 2,
                backgroundColor: "#111827",
                borderRadius: 2,
              }}
            />
            <span
              style={{
                width: 18,
                height: 2,
                backgroundColor: "#111827",
                borderRadius: 2,
              }}
            />
            <span
              style={{
                width: 18,
                height: 2,
                backgroundColor: "#111827",
                borderRadius: 2,
              }}
            />
          </button>

          <div>
            <h2 style={{ margin: 0, fontSize: 22, color: "#111827" }}>
              {currentNavLabel}
            </h2>
            <p style={{ margin: "2px 0 0", color: "#6b7280", fontSize: 13 }}>
              Admin Workspace • {user?.name} ({user?.email})
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            loadStudents();
            loadTeachers();
          }}
          style={secondaryBtnStyle}
        >
          Refresh Data
        </button>
      </div>

      {statusMsg && (
        <div
          style={{
            padding: "10px 14px",
            marginBottom: 16,
            borderRadius: 8,
            backgroundColor: "#ecfdf5",
            border: "1px solid #a7f3d0",
            color: "#065f46",
            fontWeight: 500,
            fontSize: 14,
          }}
        >
          {statusMsg}
        </div>
      )}

      {errorMsg && (
        <div
          style={{
            padding: "10px 14px",
            marginBottom: 16,
            borderRadius: 8,
            backgroundColor: "#fef2f2",
            border: "1px solid #fecaca",
            color: "#991b1b",
            fontWeight: 500,
            fontSize: 14,
          }}
        >
          {errorMsg}
        </div>
      )}

      {/* VIEW 1: Add / Edit Student */}
      {activeTab === "add-student" && (
        <form
          onSubmit={handleStudentSubmit}
          style={{ ...cardStyle, display: "grid", gap: 12, maxWidth: 640 }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <h3 style={{ margin: 0, fontSize: 17, color: "#111827" }}>
              {editingStudentId ? "Edit Student Record" : "Add New Student"}
            </h3>
            <button
              type="button"
              style={secondaryBtnStyle}
              onClick={handleCancelStudentEdit}
            >
              Back to Students
            </button>
          </div>

          <input
            style={inputStyle}
            placeholder="Roll Number (e.g. 10A-02)"
            value={form.rollNumber}
            onChange={(e) => setForm({ ...form, rollNumber: e.target.value })}
            required
          />
          <input
            style={inputStyle}
            placeholder="Student Full Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
          />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <input
              style={inputStyle}
              placeholder="Class (e.g. 10)"
              value={form.className}
              onChange={(e) => setForm({ ...form, className: e.target.value })}
              required
            />
            <input
              style={inputStyle}
              placeholder="Section (e.g. A)"
              value={form.section}
              onChange={(e) => setForm({ ...form, section: e.target.value })}
              required
            />
          </div>
          <input
            style={inputStyle}
            placeholder="Parent Phone Number"
            value={form.parentPhone}
            onChange={(e) => setForm({ ...form, parentPhone: e.target.value })}
          />

          <div style={{ display: "grid", gap: 8 }}>
            <label style={{ fontSize: 13, fontWeight: 500, color: "#374151" }}>
              Student Picture (optional — add now or update anytime via Edit)
            </label>
            <input
              style={inputStyle}
              placeholder="Paste image URL or choose an image below"
              value={form.profilePic}
              onChange={(e) => setForm({ ...form, profilePic: e.target.value })}
            />
            <input
              type="file"
              accept="image/*"
              onChange={handleStudentPhotoUpload}
              style={{ fontSize: 13, color: "#4b5563" }}
            />
            {form.profilePic && (
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <img
                  src={form.profilePic}
                  alt="Student preview"
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: "50%",
                    objectFit: "cover",
                    border: "1px solid #d1d5db",
                  }}
                />
                <button
                  type="button"
                  style={secondaryBtnStyle}
                  onClick={() => setForm((prev) => ({ ...prev, profilePic: "" }))}
                >
                  Remove Photo
                </button>
              </div>
            )}
          </div>

          {!editingStudentId ? (
            <>
              <input
                style={inputStyle}
                type="email"
                placeholder="Parent Email ID (mandatory — unique login per student)"
                value={form.parentEmail}
                onChange={(e) => setForm({ ...form, parentEmail: e.target.value })}
                required
              />
              <input
                style={inputStyle}
                type="text"
                minLength={6}
                placeholder="Parent Password (assigned by teacher/admin, min 6 chars)"
                value={form.parentPassword}
                onChange={(e) => setForm({ ...form, parentPassword: e.target.value })}
                required
              />
            </>
          ) : (
            <>
              <input
                style={inputStyle}
                placeholder="Linked Parent Email(s) or User ID(s), optional"
                value={form.parentInput}
                onChange={(e) => setForm({ ...form, parentInput: e.target.value })}
              />
              <div
                style={{
                  padding: "10px 12px",
                  borderRadius: 8,
                  backgroundColor: "#f9fafb",
                  border: "1px solid #e5e7eb",
                  display: "grid",
                  gap: 8,
                }}
              >
                <div style={{ fontSize: 13, color: "#374151" }}>
                  <strong>Current Parent Password:</strong>{" "}
                  <span style={{ fontFamily: "monospace" }}>
                    {form.currentParentPassword || "Not recorded"}
                  </span>
                </div>
                <input
                  style={inputStyle}
                  type="text"
                  minLength={6}
                  placeholder="Change Parent Password (leave blank to keep current)"
                  value={form.parentPassword}
                  onChange={(e) => setForm({ ...form, parentPassword: e.target.value })}
                />
              </div>
            </>
          )}

          <div style={{ display: "flex", gap: 8 }}>
            <button type="submit" style={primaryBtnStyle}>
              {editingStudentId ? "Update Student" : "Add Student"}
            </button>
            <button
              type="button"
              onClick={handleCancelStudentEdit}
              style={secondaryBtnStyle}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* VIEW 2: Add / Edit Teacher */}
      {activeTab === "add-teacher" && (
        <form
          onSubmit={handleTeacherSubmit}
          style={{ ...cardStyle, display: "grid", gap: 12, maxWidth: 640 }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <h3 style={{ margin: 0, fontSize: 17, color: "#111827" }}>
              {editingTeacherId ? "Edit Teacher Profile" : "Add New Teacher"}
            </h3>
            <button
              type="button"
              style={secondaryBtnStyle}
              onClick={handleCancelTeacherEdit}
            >
              Back to Teachers
            </button>
          </div>

          <input
            style={inputStyle}
            placeholder="Teacher Full Name (required)"
            value={teacherForm.name}
            onChange={(e) =>
              setTeacherForm({ ...teacherForm, name: e.target.value })
            }
            required
          />

          <input
            style={inputStyle}
            placeholder="Teaching Subjects (comma-separated, e.g. Mathematics, Physics)"
            value={teacherForm.teachingSubjectsInput}
            onChange={(e) =>
              setTeacherForm({
                ...teacherForm,
                teachingSubjectsInput: e.target.value,
              })
            }
          />

          <input
            style={inputStyle}
            type="email"
            placeholder="Teacher Email ID (required)"
            value={teacherForm.email}
            onChange={(e) =>
              setTeacherForm({ ...teacherForm, email: e.target.value })
            }
            required
          />

          <input
            style={inputStyle}
            type="tel"
            placeholder="Teacher Phone Number (required)"
            value={teacherForm.phone}
            onChange={(e) =>
              setTeacherForm({ ...teacherForm, phone: e.target.value })
            }
            required
          />

          {/* Teacher Profile Pic Upload / URL + Preview */}
          <div style={{ display: "grid", gap: 8 }}>
            <label style={{ fontSize: 13, fontWeight: 500, color: "#374151" }}>
              Teacher Profile Picture (optional — add now or update anytime via Edit)
            </label>
            <input
              style={inputStyle}
              placeholder="Paste image URL or upload a photo below"
              value={teacherForm.profilePic}
              onChange={(e) =>
                setTeacherForm({ ...teacherForm, profilePic: e.target.value })
              }
            />
            <input
              type="file"
              accept="image/*"
              onChange={handleTeacherPhotoUpload}
              style={{ fontSize: 13, color: "#4b5563" }}
            />
            {teacherForm.profilePic && (
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <img
                  src={teacherForm.profilePic}
                  alt="Teacher preview"
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: "50%",
                    objectFit: "cover",
                    border: "1px solid #d1d5db",
                  }}
                />
                <button
                  type="button"
                  style={secondaryBtnStyle}
                  onClick={() =>
                    setTeacherForm((prev) => ({ ...prev, profilePic: "" }))
                  }
                >
                  Remove Photo
                </button>
              </div>
            )}
          </div>

          {/* Password Created by Admin / View & Edit on Update */}
          {!editingTeacherId ? (
            <input
              style={inputStyle}
              type="text"
              minLength={6}
              placeholder="Teacher Password created by Admin (required, min 6 chars)"
              value={teacherForm.password}
              onChange={(e) =>
                setTeacherForm({ ...teacherForm, password: e.target.value })
              }
              required
            />
          ) : (
            <div
              style={{
                padding: "10px 12px",
                borderRadius: 8,
                backgroundColor: "#f9fafb",
                border: "1px solid #e5e7eb",
                display: "grid",
                gap: 8,
              }}
            >
              <div style={{ fontSize: 13, color: "#374151" }}>
                <strong>Current Teacher Password:</strong>{" "}
                <span style={{ fontFamily: "monospace" }}>
                  {teacherForm.currentPassword || "Not recorded"}
                </span>
              </div>
              <input
                style={inputStyle}
                type="text"
                minLength={6}
                placeholder="Change Teacher Password (leave blank to keep current)"
                value={teacherForm.password}
                onChange={(e) =>
                  setTeacherForm({ ...teacherForm, password: e.target.value })
                }
              />
            </div>
          )}

          <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
            <button type="submit" disabled={savingTeacher} style={primaryBtnStyle}>
              {savingTeacher
                ? "Saving Teacher..."
                : editingTeacherId
                ? "Update Teacher"
                : "Add Teacher"}
            </button>
            <button
              type="button"
              onClick={handleCancelTeacherEdit}
              style={secondaryBtnStyle}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* VIEW 3: Teachers Directory */}
      {activeTab === "teachers" && (
        <div style={cardStyle}>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
              marginBottom: 14,
            }}
          >
            <div>
              <h3 style={{ margin: 0, fontSize: 17, color: "#111827" }}>
                Teachers ({teachers.length})
              </h3>
              <span style={{ fontSize: 13, color: "#6b7280" }}>
                Click Edit to update profile picture, subjects, contact details, or password
              </span>
            </div>
            <button
              type="button"
              style={primaryBtnStyle}
              onClick={() => {
                setEditingTeacherId(null);
                setTeacherForm(emptyTeacherForm);
                setActiveTab("add-teacher");
              }}
            >
              + Add New Teacher
            </button>
          </div>

          {teachers.length === 0 ? (
            <p style={{ color: "#6b7280" }}>No teachers added yet.</p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: 14,
                }}
              >
                <thead>
                  <tr style={{ backgroundColor: "#f9fafb", textAlign: "left" }}>
                    <th style={{ padding: "10px 12px", borderBottom: "1px solid #e5e7eb" }}>
                      Teacher
                    </th>
                    <th style={{ padding: "10px 12px", borderBottom: "1px solid #e5e7eb" }}>
                      Teaching Subjects
                    </th>
                    <th style={{ padding: "10px 12px", borderBottom: "1px solid #e5e7eb" }}>
                      Email ID
                    </th>
                    <th style={{ padding: "10px 12px", borderBottom: "1px solid #e5e7eb" }}>
                      Phone
                    </th>
                    <th style={{ padding: "10px 12px", borderBottom: "1px solid #e5e7eb" }}>
                      Password
                    </th>
                    <th style={{ padding: "10px 12px", borderBottom: "1px solid #e5e7eb" }}>
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {teachers.map((t) => (
                    <tr
                      key={t._id}
                      style={{
                        backgroundColor: "#ffffff",
                        borderBottom: "1px solid #f3f4f6",
                      }}
                    >
                      <td style={{ padding: "10px 12px", fontWeight: 500, color: "#111827" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          {t.profilePic ? (
                            <img
                              src={t.profilePic}
                              alt={t.name}
                              style={{
                                width: 30,
                                height: 30,
                                borderRadius: "50%",
                                objectFit: "cover",
                                border: "1px solid #d1d5db",
                              }}
                            />
                          ) : (
                            <div
                              style={{
                                width: 30,
                                height: 30,
                                borderRadius: "50%",
                                backgroundColor: "#e5e7eb",
                                color: "#374151",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                fontWeight: 700,
                                fontSize: 12,
                              }}
                            >
                              {(t.name || "T").charAt(0).toUpperCase()}
                            </div>
                          )}
                          <span>{t.name}</span>
                        </div>
                      </td>
                      <td style={{ padding: "10px 12px", color: "#374151" }}>
                        {Array.isArray(t.teachingSubjects) && t.teachingSubjects.length > 0
                          ? t.teachingSubjects.join(", ")
                          : "—"}
                      </td>
                      <td style={{ padding: "10px 12px" }}>{t.email}</td>
                      <td style={{ padding: "10px 12px" }}>{t.phone || "—"}</td>
                      <td style={{ padding: "10px 12px", fontFamily: "monospace" }}>
                        {t.plainPassword || "Set"}
                      </td>
                      <td style={{ padding: "10px 12px", whiteSpace: "nowrap" }}>
                        <button
                          type="button"
                          onClick={() => handleEditTeacher(t)}
                          style={{ ...secondaryBtnStyle, padding: "5px 10px" }}
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* VIEW 4 (Default): Students Directory + Full Student Profile */}
      {activeTab === "students" && (
        <>
          <div style={cardStyle}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 14,
              }}
            >
              <h3 style={{ margin: 0, fontSize: 17, color: "#111827" }}>
                Students in Database ({students.length})
              </h3>
              <span style={{ fontSize: 13, color: "#6b7280" }}>
                Click any row to inspect profile, attendance &amp; marks
              </span>
            </div>

            {loading ? (
              <p style={{ color: "#6b7280" }}>Loading students...</p>
            ) : students.length === 0 ? (
              <p style={{ color: "#6b7280" }}>No student records found yet.</p>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    fontSize: 14,
                  }}
                >
                  <thead>
                    <tr style={{ backgroundColor: "#f9fafb", textAlign: "left" }}>
                      <th style={{ padding: "10px 12px", borderBottom: "1px solid #e5e7eb" }}>
                        Roll No
                      </th>
                      <th style={{ padding: "10px 12px", borderBottom: "1px solid #e5e7eb" }}>
                        Name
                      </th>
                      <th style={{ padding: "10px 12px", borderBottom: "1px solid #e5e7eb" }}>
                        Class
                      </th>
                      <th style={{ padding: "10px 12px", borderBottom: "1px solid #e5e7eb" }}>
                        Parent Phone
                      </th>
                      <th style={{ padding: "10px 12px", borderBottom: "1px solid #e5e7eb" }}>
                        Linked Parents
                      </th>
                      <th style={{ padding: "10px 12px", borderBottom: "1px solid #e5e7eb" }}>
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {students.map((s) => {
                      const isSelected = s._id === selectedStudentId;
                      return (
                        <tr
                          key={s._id}
                          onClick={() => handleSelectStudent(s)}
                          style={{
                            cursor: "pointer",
                            backgroundColor: isSelected ? "#eff6ff" : "#ffffff",
                            borderBottom: "1px solid #f3f4f6",
                          }}
                        >
                          <td style={{ padding: "10px 12px", fontWeight: 500 }}>
                            {s.rollNumber}
                          </td>
                          <td
                            style={{
                              padding: "10px 12px",
                              color: "#111827",
                              fontWeight: 500,
                            }}
                          >
                            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                              {s.profilePic ? (
                                <img
                                  src={s.profilePic}
                                  alt={s.name}
                                  style={{
                                    width: 28,
                                    height: 28,
                                    borderRadius: "50%",
                                    objectFit: "cover",
                                    border: "1px solid #d1d5db",
                                  }}
                                />
                              ) : null}
                              <span>{s.name}</span>
                            </div>
                          </td>
                          <td style={{ padding: "10px 12px" }}>
                            {s.className}-{s.section}
                          </td>
                          <td style={{ padding: "10px 12px" }}>
                            {s.parentPhone || "—"}
                          </td>
                          <td style={{ padding: "10px 12px", color: "#4b5563" }}>
                            {Array.isArray(s.parentIds) && s.parentIds.length > 0
                              ? s.parentIds
                                  .map((p) =>
                                    typeof p === "string"
                                      ? p
                                      : `${p.name} (${p.email})`
                                  )
                                  .join(", ")
                              : "None assigned"}
                          </td>
                          <td style={{ padding: "10px 12px", whiteSpace: "nowrap" }}>
                            <button
                              type="button"
                              onClick={(e) => handleEditStudent(e, s)}
                              style={{
                                ...secondaryBtnStyle,
                                marginRight: 6,
                                padding: "5px 10px",
                              }}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={(e) => handleDeleteStudent(e, s)}
                              style={{
                                padding: "5px 10px",
                                backgroundColor: "#fee2e2",
                                color: "#991b1b",
                                border: "1px solid #fecaca",
                                borderRadius: 6,
                                fontSize: 13,
                                cursor: "pointer",
                              }}
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {selectedStudent && (
            <div style={{ ...cardStyle, marginTop: 24, backgroundColor: "#f9fafb" }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 14,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  {selectedStudent.profilePic ? (
                    <img
                      src={selectedStudent.profilePic}
                      alt={selectedStudent.name}
                      style={{
                        width: 48,
                        height: 48,
                        borderRadius: "50%",
                        objectFit: "cover",
                        border: "1px solid #d1d5db",
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        width: 48,
                        height: 48,
                        borderRadius: "50%",
                        backgroundColor: "#e5e7eb",
                        color: "#374151",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontWeight: 700,
                        fontSize: 16,
                      }}
                    >
                      {(selectedStudent.name || "S").charAt(0).toUpperCase()}
                    </div>
                  )}
                  <h3 style={{ margin: 0, fontSize: 18, color: "#111827" }}>
                    Student Profile: {selectedStudent.name}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedStudentId(null)}
                  style={secondaryBtnStyle}
                >
                  Close
                </button>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                  gap: 12,
                  marginBottom: 20,
                  fontSize: 14,
                }}
              >
                <div>
                  <strong>Roll Number:</strong> {selectedStudent.rollNumber}
                </div>
                <div>
                  <strong>Class &amp; Section:</strong>{" "}
                  {selectedStudent.className}-{selectedStudent.section}
                </div>
                <div>
                  <strong>Parent Phone:</strong>{" "}
                  {selectedStudent.parentPhone || "Not provided"}
                </div>
                <div>
                  <strong>Linked Parents:</strong>{" "}
                  {Array.isArray(selectedStudent.parentIds) &&
                  selectedStudent.parentIds.length > 0
                    ? selectedStudent.parentIds
                        .map((p) =>
                          typeof p === "string"
                            ? p
                            : `${p.name} (${p.email})`
                        )
                        .join(", ")
                    : "None linked"}
                </div>
              </div>

              {detailsLoading ? (
                <p style={{ color: "#6b7280" }}>Loading attendance and marks...</p>
              ) : (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
                    gap: 20,
                  }}
                >
                  <div>
                    <h4 style={{ margin: "0 0 8px", fontSize: 15 }}>
                      Attendance ({studentAttendance.length})
                    </h4>
                    {studentAttendance.length === 0 ? (
                      <p style={{ color: "#6b7280", fontSize: 14 }}>
                        No attendance records yet.
                      </p>
                    ) : (
                      <table
                        style={{
                          width: "100%",
                          borderCollapse: "collapse",
                          fontSize: 13,
                        }}
                      >
                        <thead>
                          <tr
                            style={{
                              backgroundColor: "#ffffff",
                              textAlign: "left",
                            }}
                          >
                            <th style={{ padding: 8, borderBottom: "1px solid #e5e7eb" }}>
                              Date
                            </th>
                            <th style={{ padding: 8, borderBottom: "1px solid #e5e7eb" }}>
                              Status
                            </th>
                            <th style={{ padding: 8, borderBottom: "1px solid #e5e7eb" }}>
                              Remarks
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {studentAttendance.map((att) => (
                            <tr
                              key={att._id}
                              style={{ backgroundColor: "#ffffff" }}
                            >
                              <td style={{ padding: 8, borderBottom: "1px solid #f3f4f6" }}>
                                {new Date(att.date).toLocaleDateString()}
                              </td>
                              <td
                                style={{
                                  padding: 8,
                                  borderBottom: "1px solid #f3f4f6",
                                  textTransform: "capitalize",
                                }}
                              >
                                {att.status}
                              </td>
                              <td style={{ padding: 8, borderBottom: "1px solid #f3f4f6" }}>
                                {att.remarks || "—"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>

                  <div>
                    <h4 style={{ margin: "0 0 8px", fontSize: 15 }}>
                      Marks ({studentMarks.length})
                    </h4>
                    {studentMarks.length === 0 ? (
                      <p style={{ color: "#6b7280", fontSize: 14 }}>
                        No marks records yet.
                      </p>
                    ) : (
                      <table
                        style={{
                          width: "100%",
                          borderCollapse: "collapse",
                          fontSize: 13,
                        }}
                      >
                        <thead>
                          <tr
                            style={{
                              backgroundColor: "#ffffff",
                              textAlign: "left",
                            }}
                          >
                            <th style={{ padding: 8, borderBottom: "1px solid #e5e7eb" }}>
                              Exam
                            </th>
                            <th style={{ padding: 8, borderBottom: "1px solid #e5e7eb" }}>
                              Subject
                            </th>
                            <th style={{ padding: 8, borderBottom: "1px solid #e5e7eb" }}>
                              Score
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {studentMarks.map((m) => (
                            <tr
                              key={m._id}
                              style={{ backgroundColor: "#ffffff" }}
                            >
                              <td style={{ padding: 8, borderBottom: "1px solid #f3f4f6" }}>
                                {m.examType}
                              </td>
                              <td style={{ padding: 8, borderBottom: "1px solid #f3f4f6" }}>
                                {m.subject}
                              </td>
                              <td style={{ padding: 8, borderBottom: "1px solid #f3f4f6" }}>
                                {m.marksObtained} / {m.maxMarks}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}