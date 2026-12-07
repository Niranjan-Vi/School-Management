import { useEffect, useMemo, useState } from "react";
import api from "../api/axiosClient";
import { useAuth } from "../context/AuthContext";

const todayISO = () => new Date().toISOString().split("T")[0];

const emptyStudentForm = {
  rollNumber: "",
  name: "",
  className: "",
  section: "",
  parentPhone: "",
  profilePic: "",
  parentEmail: "",
  parentPassword: "",
  parentInput: "",
};

const emptyMarksForm = {
  studentId: "",
  examType: "",
  subject: "",
  marksObtained: "",
  maxMarks: "100",
};

const NAV_ITEMS = [
  { id: "directory", label: "Students Directory", badge: "Overview" },
  { id: "add-student", label: "Add New Student", badge: "CRUD" },
  { id: "attendance", label: "Daily Class Attendance", badge: "Bulk" },
  { id: "marks", label: "Record / Update Exam Marks", badge: "Grades" },
];

export default function TeacherDashboard() {
  const { user } = useAuth();

  // Side drawer & active section state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("directory");

  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Search & Filter states
  const [searchQuery, setSearchQuery] = useState("");
  const [filterClassSection, setFilterClassSection] = useState("ALL");

  // Add / Edit Student states
  const [studentForm, setStudentForm] = useState(emptyStudentForm);
  const [editingId, setEditingId] = useState(null);

  // Bulk / Class Attendance states
  const [attendanceDate, setAttendanceDate] = useState(todayISO());
  const [attendanceClassFilter, setAttendanceClassFilter] = useState("ALL");
  const [bulkAttendanceMap, setBulkAttendanceMap] = useState({});
  const [savingBulk, setSavingBulk] = useState(false);

  // Exam Marks Entry states
  const [marksForm, setMarksForm] = useState(emptyMarksForm);
  const [savingMarks, setSavingMarks] = useState(false);

  // Full Student Detail View states
  const [selectedStudentId, setSelectedStudentId] = useState(null);
  const [studentAttendance, setStudentAttendance] = useState([]);
  const [studentMarks, setStudentMarks] = useState([]);
  const [detailsLoading, setDetailsLoading] = useState(false);

  const selectedStudent = useMemo(
    () => students.find((s) => s._id === selectedStudentId) || null,
    [students, selectedStudentId]
  );

  const classSectionOptions = useMemo(() => {
    const set = new Set(
      students.map((s) => `${s.className}-${s.section}`).filter(Boolean)
    );
    return Array.from(set).sort();
  }, [students]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      const classKey = `${s.className}-${s.section}`;
      const matchesClass =
        filterClassSection === "ALL" || classKey === filterClassSection;
      const matchesQuery =
        !q ||
        s.name?.toLowerCase().includes(q) ||
        s.rollNumber?.toLowerCase().includes(q) ||
        classKey.toLowerCase().includes(q);
      return matchesClass && matchesQuery;
    });
  }, [students, searchQuery, filterClassSection]);

  const attendanceRoster = useMemo(() => {
    return students.filter((s) => {
      if (attendanceClassFilter === "ALL") return true;
      return `${s.className}-${s.section}` === attendanceClassFilter;
    });
  }, [students, attendanceClassFilter]);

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
      const list = Array.isArray(res.data)
        ? res.data
        : Array.isArray(res.data?.students)
        ? res.data.students
        : [];
      setStudents(list);

      if (list.length > 0) {
        setMarksForm((prev) => ({
          ...prev,
          studentId: prev.studentId || list[0]._id,
        }));
      }

      setBulkAttendanceMap((prev) => {
        const next = { ...prev };
        list.forEach((s) => {
          if (!next[s._id]) {
            next[s._id] = { status: "present", remarks: "" };
          }
        });
        return next;
      });
    } catch (err) {
      const status = err.response?.status;
      const serverMsg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        "Failed to load students";
      setErrorMsg(status ? `(${status}) ${serverMsg}` : serverMsg);
      setStudents([]);
    } finally {
      setLoading(false);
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
      setErrorMsg(
        err.response?.data?.message || "Failed to load student attendance and marks"
      );
    } finally {
      setDetailsLoading(false);
    }
  };

  useEffect(() => {
    loadStudents();
  }, []);

  const handleSelectStudent = (student) => {
    setSelectedStudentId(student._id);
    setMarksForm((prev) => ({ ...prev, studentId: student._id }));
    loadStudentDetails(student._id);
  };

  const handleStudentPhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setStudentForm((prev) => ({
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
      rollNumber: studentForm.rollNumber.trim(),
      name: studentForm.name.trim(),
      className: studentForm.className.trim(),
      section: studentForm.section.trim(),
      parentPhone: studentForm.parentPhone.trim(),
      profilePic: studentForm.profilePic.trim(),
      ...(editingId
        ? {
            parentIds: studentForm.parentInput
              .split(",")
              .map((item) => item.trim())
              .filter(Boolean),
          }
        : {
            parentEmail: studentForm.parentEmail.trim(),
            parentPassword: studentForm.parentPassword,
          }),
    };

    try {
      if (editingId) {
        const res = await api.put(`/students/${editingId}`, payload);
        setStudents((prev) =>
          prev.map((item) => (item._id === editingId ? res.data : item))
        );
        setEditingId(null);
        setStatusMsg(`Updated student "${res.data.name}".`);
      } else {
        const res = await api.post("/students", payload);
        setStudents((prev) => [res.data, ...prev]);
        setBulkAttendanceMap((prev) => ({
          ...prev,
          [res.data._id]: { status: "present", remarks: "" },
        }));
        setSelectedStudentId(res.data._id);
        setMarksForm((prev) => ({ ...prev, studentId: res.data._id }));
        loadStudentDetails(res.data._id);
        setStatusMsg(
          `Added student "${res.data.name}" with parent login (${payload.parentEmail}).`
        );
      }
      setStudentForm(emptyStudentForm);
      setActiveTab("directory");
    } catch (err) {
      setErrorMsg(err.response?.data?.message || "Failed to save student");
    }
  };

  const handleEditClick = (e, student) => {
    e.stopPropagation();
    setStatusMsg("");
    setErrorMsg("");
    setEditingId(student._id);
    setStudentForm({
      rollNumber: student.rollNumber || "",
      name: student.name || "",
      className: student.className || "",
      section: student.section || "",
      parentPhone: student.parentPhone || "",
      profilePic: student.profilePic || "",
      parentEmail: "",
      parentPassword: "",
      parentInput: (student.parentIds || [])
        .map((p) => (typeof p === "string" ? p : p.email || p._id))
        .join(", "),
    });
    setActiveTab("add-student");
  };

  const handleDeleteClick = async (e, student) => {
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

  const updateBulkRow = (studentId, field, value) => {
    setBulkAttendanceMap((prev) => ({
      ...prev,
      [studentId]: {
        status: prev[studentId]?.status || "present",
        remarks: prev[studentId]?.remarks || "",
        [field]: value,
      },
    }));
  };

  const setAllRosterStatus = (status) => {
    setBulkAttendanceMap((prev) => {
      const next = { ...prev };
      attendanceRoster.forEach((s) => {
        next[s._id] = {
          status,
          remarks: next[s._id]?.remarks || "",
        };
      });
      return next;
    });
  };

  const handleBulkAttendanceSubmit = async (e) => {
    e.preventDefault();
    setStatusMsg("");
    setErrorMsg("");

    if (attendanceRoster.length === 0) {
      setErrorMsg("No students in the selected class to mark attendance for.");
      return;
    }

    setSavingBulk(true);
    try {
      await Promise.all(
        attendanceRoster.map((student) => {
          const entry = bulkAttendanceMap[student._id] || {
            status: "present",
            remarks: "",
          };
          return api.post("/attendance", {
            studentId: student._id,
            date: attendanceDate,
            status: entry.status,
            remarks: entry.remarks.trim(),
          });
        })
      );

      setStatusMsg(
        `Saved attendance for ${attendanceRoster.length} student(s) on ${attendanceDate}.`
      );

      if (
        selectedStudentId &&
        attendanceRoster.some((s) => s._id === selectedStudentId)
      ) {
        loadStudentDetails(selectedStudentId);
      }
    } catch (err) {
      setErrorMsg(
        err.response?.data?.message || "Failed to save bulk attendance"
      );
    } finally {
      setSavingBulk(false);
    }
  };

  const handleMarksSubmit = async (e) => {
    e.preventDefault();
    setStatusMsg("");
    setErrorMsg("");

    if (!marksForm.studentId) {
      setErrorMsg("Please select a student before saving marks.");
      return;
    }

    setSavingMarks(true);
    try {
      await api.post("/marks", {
        studentId: marksForm.studentId,
        examType: marksForm.examType.trim(),
        subject: marksForm.subject.trim(),
        marksObtained: Number(marksForm.marksObtained),
        maxMarks: Number(marksForm.maxMarks) || 100,
      });

      const targetStudent = students.find((s) => s._id === marksForm.studentId);
      setStatusMsg(
        `Saved ${marksForm.subject} (${marksForm.examType}) marks for ${
          targetStudent?.name || "student"
        }.`
      );

      setMarksForm((prev) => ({
        ...prev,
        subject: "",
        marksObtained: "",
      }));

      setSelectedStudentId(marksForm.studentId);
      loadStudentDetails(marksForm.studentId);
      setActiveTab("directory");
    } catch (err) {
      setErrorMsg(err.response?.data?.message || "Failed to save exam marks");
    } finally {
      setSavingMarks(false);
    }
  };

  const cardStyle = {
    backgroundColor: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: 12,
    padding: 20,
    boxShadow: "0 1px 3px rgba(0, 0, 0, 0.05)",
  };

  const inputStyle = {
    padding: "9px 12px",
    border: "1px solid #d1d5db",
    borderRadius: 8,
    fontSize: 14,
    outline: "none",
    width: "100%",
    boxSizing: "border-box",
  };

  const primaryBtnStyle = {
    padding: "9px 16px",
    backgroundColor: "#111827",
    color: "#ffffff",
    border: "none",
    borderRadius: 8,
    fontWeight: 600,
    fontSize: 14,
    cursor: "pointer",
  };

  const secondaryBtnStyle = {
    padding: "7px 12px",
    backgroundColor: "#f3f4f6",
    color: "#111827",
    border: "1px solid #d1d5db",
    borderRadius: 8,
    fontWeight: 500,
    fontSize: 13,
    cursor: "pointer",
  };

  const currentNavLabel =
    NAV_ITEMS.find((item) => item.id === activeTab)?.label || "Students Directory";

  return (
    <div style={{ padding: "0 24px 48px", maxWidth: 1160, margin: "0 auto" }}>
      {/* Slide-out Side Navbar Drawer */}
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
                    Teacher Menu
                  </div>
                  <div style={{ fontSize: 12, color: "#6b7280", marginTop: 2 }}>
                    {user?.name || "Teacher"}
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
                      onClick={() => selectMenuTab(item.id)}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "11px 12px",
                        borderRadius: 8,
                        border: isActive ? "1px solid #111827" : "1px solid transparent",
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

            <div style={{ display: "grid", gap: 8, paddingTop: 16, borderTop: "1px solid #e5e7eb" }}>
              <button
                type="button"
                onClick={() => {
                  loadStudents();
                  setDrawerOpen(false);
                }}
                style={{ ...secondaryBtnStyle, width: "100%", padding: "9px 12px" }}
              >
                Refresh Students Data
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
            aria-label="Open teacher navigation menu"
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
            <span style={{ width: 18, height: 2, backgroundColor: "#111827", borderRadius: 2 }} />
            <span style={{ width: 18, height: 2, backgroundColor: "#111827", borderRadius: 2 }} />
            <span style={{ width: 18, height: 2, backgroundColor: "#111827", borderRadius: 2 }} />
          </button>

          <div>
            <h2 style={{ margin: 0, fontSize: 22, color: "#111827" }}>
              {currentNavLabel}
            </h2>
            <p style={{ margin: "2px 0 0", color: "#6b7280", fontSize: 13 }}>
              Teacher Workspace • {user?.name}
            </p>
          </div>
        </div>

        <button type="button" onClick={loadStudents} style={secondaryBtnStyle}>
          Refresh Data
        </button>
      </div>

      {/* Feedback Banners */}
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
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={{ margin: 0, fontSize: 17, color: "#111827" }}>
              {editingId ? "Edit Student" : "Add New Student"}
            </h3>
            <button
              type="button"
              style={secondaryBtnStyle}
              onClick={() => {
                setEditingId(null);
                setStudentForm(emptyStudentForm);
                setActiveTab("directory");
              }}
            >
              Back to Directory
            </button>
          </div>

          <input
            style={inputStyle}
            placeholder="Roll Number (e.g. 10A-03)"
            value={studentForm.rollNumber}
            onChange={(e) => setStudentForm({ ...studentForm, rollNumber: e.target.value })}
            required
          />
          <input
            style={inputStyle}
            placeholder="Student Full Name"
            value={studentForm.name}
            onChange={(e) => setStudentForm({ ...studentForm, name: e.target.value })}
            required
          />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <input
              style={inputStyle}
              placeholder="Class (e.g. 10)"
              value={studentForm.className}
              onChange={(e) => setStudentForm({ ...studentForm, className: e.target.value })}
              required
            />
            <input
              style={inputStyle}
              placeholder="Section (e.g. A)"
              value={studentForm.section}
              onChange={(e) => setStudentForm({ ...studentForm, section: e.target.value })}
              required
            />
          </div>
          <input
            style={inputStyle}
            placeholder="Parent Phone Number"
            value={studentForm.parentPhone}
            onChange={(e) => setStudentForm({ ...studentForm, parentPhone: e.target.value })}
          />

          {/* Student Picture Upload / URL + Preview */}
          <div style={{ display: "grid", gap: 8 }}>
            <label style={{ fontSize: 13, fontWeight: 500, color: "#374151" }}>
              Student Picture (optional — add now or update anytime via Edit)
            </label>
            <input
              style={inputStyle}
              placeholder="Paste image URL or choose an image below"
              value={studentForm.profilePic}
              onChange={(e) => setStudentForm({ ...studentForm, profilePic: e.target.value })}
            />
            <input
              type="file"
              accept="image/*"
              onChange={handleStudentPhotoUpload}
              style={{ fontSize: 13, color: "#4b5563" }}
            />
            {studentForm.profilePic && (
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <img
                  src={studentForm.profilePic}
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
                  onClick={() => setStudentForm((prev) => ({ ...prev, profilePic: "" }))}
                >
                  Remove Photo
                </button>
              </div>
            )}
          </div>

          {!editingId ? (
            <>
              <input
                style={inputStyle}
                type="email"
                placeholder="Parent Email ID (mandatory — unique login per student)"
                value={studentForm.parentEmail}
                onChange={(e) =>
                  setStudentForm({ ...studentForm, parentEmail: e.target.value })
                }
                required
              />
              <input
                style={inputStyle}
                type="text"
                minLength={6}
                placeholder="Parent Password (assigned by teacher/admin, min 6 chars)"
                value={studentForm.parentPassword}
                onChange={(e) =>
                  setStudentForm({ ...studentForm, parentPassword: e.target.value })
                }
                required
              />
              <p style={{ margin: 0, fontSize: 12, color: "#6b7280" }}>
                Each student requires a unique parent email and password. Parents sign in with these
                credentials to view only their child&apos;s records and must contact a teacher or
                admin to change their password.
              </p>
            </>
          ) : (
            <input
              style={inputStyle}
              placeholder="Linked Parent Email(s) or ID(s), optional"
              value={studentForm.parentInput}
              onChange={(e) => setStudentForm({ ...studentForm, parentInput: e.target.value })}
            />
          )}

          <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
            <button type="submit" style={primaryBtnStyle}>
              {editingId ? "Update Student" : "Add Student"}
            </button>
            {editingId && (
              <button
                type="button"
                style={secondaryBtnStyle}
                onClick={() => {
                  setEditingId(null);
                  setStudentForm(emptyStudentForm);
                }}
              >
                Cancel Edit
              </button>
            )}
          </div>
        </form>
      )}

      {/* VIEW 2: Daily Class Attendance */}
      {activeTab === "attendance" && (
        <form onSubmit={handleBulkAttendanceSubmit} style={cardStyle}>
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
                Daily Class Attendance ({attendanceRoster.length} students)
              </h3>
              <p style={{ margin: "2px 0 0", fontSize: 13, color: "#6b7280" }}>
                Mark attendance for an entire class or section at once
              </p>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
              <select
                style={{ ...inputStyle, width: "auto" }}
                value={attendanceClassFilter}
                onChange={(e) => setAttendanceClassFilter(e.target.value)}
              >
                <option value="ALL">All Classes &amp; Sections</option>
                {classSectionOptions.map((cs) => (
                  <option key={cs} value={cs}>
                    Class {cs}
                  </option>
                ))}
              </select>

              <input
                type="date"
                style={{ ...inputStyle, width: "auto" }}
                value={attendanceDate}
                onChange={(e) => setAttendanceDate(e.target.value)}
                required
              />

              <button
                type="button"
                style={secondaryBtnStyle}
                onClick={() => setAllRosterStatus("present")}
              >
                Mark All Present
              </button>
              <button
                type="button"
                style={secondaryBtnStyle}
                onClick={() => setAllRosterStatus("absent")}
              >
                Mark All Absent
              </button>
            </div>
          </div>

          {attendanceRoster.length === 0 ? (
            <p style={{ color: "#6b7280", fontSize: 14 }}>
              No students available for this class.
            </p>
          ) : (
            <>
              <div style={{ overflowX: "auto", maxHeight: 380, overflowY: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
                  <thead>
                    <tr style={{ backgroundColor: "#f9fafb", textAlign: "left" }}>
                      <th style={{ padding: "8px 12px", borderBottom: "1px solid #e5e7eb" }}>Roll No</th>
                      <th style={{ padding: "8px 12px", borderBottom: "1px solid #e5e7eb" }}>Student</th>
                      <th style={{ padding: "8px 12px", borderBottom: "1px solid #e5e7eb" }}>Class</th>
                      <th style={{ padding: "8px 12px", borderBottom: "1px solid #e5e7eb" }}>Status</th>
                      <th style={{ padding: "8px 12px", borderBottom: "1px solid #e5e7eb" }}>Remarks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {attendanceRoster.map((s) => {
                      const rowState = bulkAttendanceMap[s._id] || {
                        status: "present",
                        remarks: "",
                      };
                      return (
                        <tr key={s._id} style={{ borderBottom: "1px solid #f3f4f6" }}>
                          <td style={{ padding: "8px 12px", fontWeight: 500 }}>{s.rollNumber}</td>
                          <td style={{ padding: "8px 12px" }}>{s.name}</td>
                          <td style={{ padding: "8px 12px" }}>
                            {s.className}-{s.section}
                          </td>
                          <td style={{ padding: "8px 12px" }}>
                            <div style={{ display: "flex", gap: 6 }}>
                              {["present", "absent", "late"].map((st) => {
                                const active = rowState.status === st;
                                const activeBg =
                                  st === "present"
                                    ? "#16a34a"
                                    : st === "absent"
                                    ? "#dc2626"
                                    : "#d97706";
                                return (
                                  <button
                                    key={st}
                                    type="button"
                                    onClick={() => updateBulkRow(s._id, "status", st)}
                                    style={{
                                      padding: "4px 10px",
                                      borderRadius: 6,
                                      border: active ? "none" : "1px solid #d1d5db",
                                      backgroundColor: active ? activeBg : "#ffffff",
                                      color: active ? "#ffffff" : "#374151",
                                      fontSize: 12,
                                      fontWeight: 600,
                                      textTransform: "capitalize",
                                      cursor: "pointer",
                                    }}
                                  >
                                    {st}
                                  </button>
                                );
                              })}
                            </div>
                          </td>
                          <td style={{ padding: "8px 12px" }}>
                            <input
                              style={{ ...inputStyle, padding: "5px 8px", fontSize: 13 }}
                              placeholder="Optional note"
                              value={rowState.remarks}
                              onChange={(e) => updateBulkRow(s._id, "remarks", e.target.value)}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div style={{ marginTop: 14, display: "flex", justifyContent: "flex-end" }}>
                <button type="submit" disabled={savingBulk} style={primaryBtnStyle}>
                  {savingBulk
                    ? "Saving Class Attendance..."
                    : `Save Attendance for ${attendanceRoster.length} Student(s)`}
                </button>
              </div>
            </>
          )}
        </form>
      )}

      {/* VIEW 3: Record / Update Exam Marks */}
      {activeTab === "marks" && (
        <form
          onSubmit={handleMarksSubmit}
          style={{ ...cardStyle, display: "grid", gap: 12, maxWidth: 640 }}
        >
          <h3 style={{ margin: 0, fontSize: 17, color: "#111827" }}>
            Record / Update Exam Marks
          </h3>
          <select
            style={inputStyle}
            value={marksForm.studentId}
            onChange={(e) => setMarksForm({ ...marksForm, studentId: e.target.value })}
            required
          >
            <option value="">Select Student</option>
            {students.map((s) => (
              <option key={s._id} value={s._id}>
                {s.rollNumber} — {s.name} ({s.className}-{s.section})
              </option>
            ))}
          </select>

          <input
            style={inputStyle}
            placeholder="Exam Type (e.g. Midterm, Unit Test 1, Final)"
            value={marksForm.examType}
            onChange={(e) => setMarksForm({ ...marksForm, examType: e.target.value })}
            required
          />

          <input
            style={inputStyle}
            placeholder="Subject (e.g. Mathematics, Science, English)"
            value={marksForm.subject}
            onChange={(e) => setMarksForm({ ...marksForm, subject: e.target.value })}
            required
          />

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <input
              style={inputStyle}
              type="number"
              min="0"
              step="0.5"
              placeholder="Marks Obtained"
              value={marksForm.marksObtained}
              onChange={(e) => setMarksForm({ ...marksForm, marksObtained: e.target.value })}
              required
            />
            <input
              style={inputStyle}
              type="number"
              min="1"
              placeholder="Max Marks (e.g. 100)"
              value={marksForm.maxMarks}
              onChange={(e) => setMarksForm({ ...marksForm, maxMarks: e.target.value })}
              required
            />
          </div>

          <button type="submit" disabled={savingMarks} style={{ ...primaryBtnStyle, marginTop: 4 }}>
            {savingMarks ? "Saving Marks..." : "Save Exam Marks"}
          </button>
        </form>
      )}

      {/* VIEW 4 (Default): Search & Filter + Student Directory + Full Student Profile */}
      {activeTab === "directory" && (
        <>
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
                  Students ({filteredStudents.length} of {students.length})
                </h3>
                <span style={{ fontSize: 13, color: "#6b7280" }}>
                  Click any student row to view full profile, attendance &amp; exam marks
                </span>
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                <input
                  style={{ ...inputStyle, width: 230 }}
                  placeholder="Search name or roll number..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                <select
                  style={{ ...inputStyle, width: "auto" }}
                  value={filterClassSection}
                  onChange={(e) => setFilterClassSection(e.target.value)}
                >
                  <option value="ALL">All Classes</option>
                  {classSectionOptions.map((cs) => (
                    <option key={cs} value={cs}>
                      Class {cs}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {loading ? (
              <p style={{ color: "#6b7280" }}>Loading students...</p>
            ) : filteredStudents.length === 0 ? (
              <p style={{ color: "#6b7280" }}>No matching students found.</p>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
                  <thead>
                    <tr style={{ backgroundColor: "#f9fafb", textAlign: "left" }}>
                      <th style={{ padding: "10px 12px", borderBottom: "1px solid #e5e7eb" }}>Roll No</th>
                      <th style={{ padding: "10px 12px", borderBottom: "1px solid #e5e7eb" }}>Name</th>
                      <th style={{ padding: "10px 12px", borderBottom: "1px solid #e5e7eb" }}>Class &amp; Section</th>
                      <th style={{ padding: "10px 12px", borderBottom: "1px solid #e5e7eb" }}>Parent Phone</th>
                      <th style={{ padding: "10px 12px", borderBottom: "1px solid #e5e7eb" }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStudents.map((s) => {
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
                          <td style={{ padding: "10px 12px", fontWeight: 500 }}>{s.rollNumber}</td>
                          <td style={{ padding: "10px 12px", fontWeight: 500, color: "#111827" }}>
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
                          <td style={{ padding: "10px 12px" }}>{s.parentPhone || "—"}</td>
                          <td style={{ padding: "10px 12px", whiteSpace: "nowrap" }}>
                            <button
                              type="button"
                              onClick={(e) => handleEditClick(e, s)}
                              style={{ ...secondaryBtnStyle, marginRight: 6, padding: "5px 10px" }}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={(e) => handleDeleteClick(e, s)}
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
            <div
              style={{
                ...cardStyle,
                marginTop: 24,
                backgroundColor: "#f9fafb",
                border: "1px solid #d1d5db",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 16,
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
                    Full Student Profile: {selectedStudent.name}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedStudentId(null)}
                  style={secondaryBtnStyle}
                >
                  Close View
                </button>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                  gap: 12,
                  marginBottom: 20,
                  fontSize: 14,
                  backgroundColor: "#ffffff",
                  padding: 14,
                  borderRadius: 8,
                  border: "1px solid #e5e7eb",
                }}
              >
                <div>
                  <strong>Roll Number:</strong> {selectedStudent.rollNumber}
                </div>
                <div>
                  <strong>Class &amp; Section:</strong> {selectedStudent.className}-{selectedStudent.section}
                </div>
                <div>
                  <strong>Parent Phone:</strong> {selectedStudent.parentPhone || "Not provided"}
                </div>
                <div>
                  <strong>Linked Parents:</strong>{" "}
                  {Array.isArray(selectedStudent.parentIds) && selectedStudent.parentIds.length > 0
                    ? selectedStudent.parentIds
                        .map((p) => (typeof p === "string" ? p : `${p.name} (${p.email})`))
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
                    gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
                    gap: 20,
                  }}
                >
                  <div>
                    <h4 style={{ margin: "0 0 8px", fontSize: 15, color: "#111827" }}>
                      Attendance Records ({studentAttendance.length})
                    </h4>
                    {studentAttendance.length === 0 ? (
                      <p style={{ color: "#6b7280", fontSize: 14 }}>No attendance records yet.</p>
                    ) : (
                      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                        <thead>
                          <tr style={{ backgroundColor: "#ffffff", textAlign: "left" }}>
                            <th style={{ padding: 8, borderBottom: "1px solid #e5e7eb" }}>Date</th>
                            <th style={{ padding: 8, borderBottom: "1px solid #e5e7eb" }}>Status</th>
                            <th style={{ padding: 8, borderBottom: "1px solid #e5e7eb" }}>Remarks</th>
                          </tr>
                        </thead>
                        <tbody>
                          {studentAttendance.map((att) => (
                            <tr key={att._id} style={{ backgroundColor: "#ffffff" }}>
                              <td style={{ padding: 8, borderBottom: "1px solid #f3f4f6" }}>
                                {new Date(att.date).toLocaleDateString()}
                              </td>
                              <td
                                style={{
                                  padding: 8,
                                  borderBottom: "1px solid #f3f4f6",
                                  textTransform: "capitalize",
                                  fontWeight: 600,
                                  color:
                                    att.status === "present"
                                      ? "#16a34a"
                                      : att.status === "absent"
                                      ? "#dc2626"
                                      : "#d97706",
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
                    <h4 style={{ margin: "0 0 8px", fontSize: 15, color: "#111827" }}>
                      Exam Marks ({studentMarks.length})
                    </h4>
                    {studentMarks.length === 0 ? (
                      <p style={{ color: "#6b7280", fontSize: 14 }}>No marks records yet.</p>
                    ) : (
                      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                        <thead>
                          <tr style={{ backgroundColor: "#ffffff", textAlign: "left" }}>
                            <th style={{ padding: 8, borderBottom: "1px solid #e5e7eb" }}>Exam</th>
                            <th style={{ padding: 8, borderBottom: "1px solid #e5e7eb" }}>Subject</th>
                            <th style={{ padding: 8, borderBottom: "1px solid #e5e7eb" }}>Score</th>
                          </tr>
                        </thead>
                        <tbody>
                          {studentMarks.map((m) => (
                            <tr key={m._id} style={{ backgroundColor: "#ffffff" }}>
                              <td style={{ padding: 8, borderBottom: "1px solid #f3f4f6" }}>
                                {m.examType}
                              </td>
                              <td style={{ padding: 8, borderBottom: "1px solid #f3f4f6" }}>
                                {m.subject}
                              </td>
                              <td
                                style={{
                                  padding: 8,
                                  borderBottom: "1px solid #f3f4f6",
                                  fontWeight: 600,
                                }}
                              >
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