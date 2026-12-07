import { useEffect, useState } from "react";
import api from "../api/axiosClient";

export default function ParentDashboard() {
  const [children, setChildren] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [marks, setMarks] = useState([]);

  useEffect(() => {
    const fetchChildData = async () => {
      const [stuRes, attRes, markRes] = await Promise.all([
        api.get("/students"),
        api.get("/academic/attendance"),
        api.get("/academic/marks"),
      ]);
      setChildren(stuRes.data);
      setAttendance(attRes.data);
      setMarks(markRes.data);
    };
    fetchChildData();
  }, []);

  return (
    <div style={{ padding: 24 }}>
      <h2>Parent Portal (Read-Only)</h2>

      <h3>My Children</h3>
      <ul>
        {children.map((c) => (
          <li key={c._id}>
            {c.name} — Class {c.className}-{c.section} (Roll: {c.rollNumber})
          </li>
        ))}
      </ul>

      <h3>Attendance</h3>
      <ul>
        {attendance.map((a) => (
          <li key={a._id}>
            {a.studentId?.name} | {new Date(a.date).toLocaleDateString()} | {a.status}
          </li>
        ))}
      </ul>

      <h3>Marks</h3>
      <ul>
        {marks.map((m) => (
          <li key={m._id}>
            {m.studentId?.name} | {m.examType} - {m.subject}: {m.marksObtained}/{m.maxMarks}
          </li>
        ))}
      </ul>
    </div>
  );
}