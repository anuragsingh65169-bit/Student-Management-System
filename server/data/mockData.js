export const students = [
  { studentId: 'STU2026001', fullName: 'Aarav Sharma', email: 'aarav.sharma@example.edu', phoneNumber: '+91 98765 21001', department: 'CSE', program: 'B.Tech Computer Science and Engineering', semester: 4, enrollmentDate: '2024-08-12', status: 'Active' },
  { studentId: 'STU2026002', fullName: 'Priya Nair', email: 'priya.nair@example.edu', phoneNumber: '+91 98765 21002', department: 'CSE', program: 'B.Tech Computer Science and Engineering', semester: 6, enrollmentDate: '2023-08-10', status: 'Active' },
  { studentId: 'STU2026003', fullName: 'Rohan Mehta', email: 'rohan.mehta@example.edu', phoneNumber: '+91 98765 21003', department: 'IT', program: 'B.Tech Information Technology', semester: 4, enrollmentDate: '2024-08-12', status: 'Active' },
  { studentId: 'STU2026004', fullName: 'Ananya Iyer', email: 'ananya.iyer@example.edu', phoneNumber: '+91 98765 21004', department: 'ECE', program: 'B.Tech Electronics and Communication Engineering', semester: 8, enrollmentDate: '2022-08-08', status: 'Active' },
  { studentId: 'STU2026005', fullName: 'Kabir Patel', email: 'kabir.patel@example.edu', phoneNumber: '+91 98765 21005', department: 'ME', program: 'B.Tech Mechanical Engineering', semester: 2, enrollmentDate: '2025-08-11', status: 'Active' },
  { studentId: 'STU2026006', fullName: 'Meera Das', email: 'meera.das@example.edu', phoneNumber: '+91 98765 21006', department: 'CE', program: 'B.Tech Civil Engineering', semester: 6, enrollmentDate: '2023-08-10', status: 'Inactive' },
  { studentId: 'STU2026007', fullName: 'Ishaan Rao', email: 'ishaan.rao@example.edu', phoneNumber: '+91 98765 21007', department: 'EE', program: 'B.Tech Electrical Engineering', semester: 4, enrollmentDate: '2024-08-12', status: 'Active' },
  { studentId: 'STU2026008', fullName: 'Sana Khan', email: 'sana.khan@example.edu', phoneNumber: '+91 98765 21008', department: 'CSE', program: 'B.Tech Computer Science and Engineering', semester: 2, enrollmentDate: '2025-08-11', status: 'Inactive' },
]

export const attendance = [
  { id: 'ATT2026001', studentId: 'STU2026001', date: '2026-10-20', subject: 'Data Structures', status: 'Present' },
  { id: 'ATT2026002', studentId: 'STU2026001', date: '2026-10-21', subject: 'Engineering Mathematics', status: 'Late' },
  { id: 'ATT2026003', studentId: 'STU2026002', date: '2026-10-20', subject: 'Database Systems', status: 'Present' },
  { id: 'ATT2026004', studentId: 'STU2026003', date: '2026-10-20', subject: 'Operating Systems', status: 'Absent' },
  { id: 'ATT2026005', studentId: 'STU2026004', date: '2026-10-19', subject: 'Digital Electronics', status: 'Present' },
  { id: 'ATT2026006', studentId: 'STU2026005', date: '2026-10-19', subject: 'Engineering Mechanics', status: 'Late' },
  { id: 'ATT2026007', studentId: 'STU2026006', date: '2026-10-19', subject: 'Surveying', status: 'Present' },
  { id: 'ATT2026008', studentId: 'STU2026007', date: '2026-10-18', subject: 'Circuit Analysis', status: 'Absent' },
  { id: 'ATT2026009', studentId: 'STU2026008', date: '2026-10-18', subject: 'Programming Fundamentals', status: 'Present' },
]

export const grades = [
  { id: 'GRD2026001', studentId: 'STU2026001', subject: 'Data Structures', assessment: 'Mid-semester examination', marksObtained: 82, maxMarks: 100, assessmentDate: '2026-09-24' },
  { id: 'GRD2026002', studentId: 'STU2026002', subject: 'Database Systems', assessment: 'Laboratory assessment', marksObtained: 44, maxMarks: 50, assessmentDate: '2026-09-26' },
  { id: 'GRD2026003', studentId: 'STU2026003', subject: 'Operating Systems', assessment: 'Mid-semester examination', marksObtained: 67, maxMarks: 100, assessmentDate: '2026-09-23' },
  { id: 'GRD2026004', studentId: 'STU2026004', subject: 'Digital Electronics', assessment: 'Class test 1', marksObtained: 18, maxMarks: 25, assessmentDate: '2026-09-20' },
  { id: 'GRD2026005', studentId: 'STU2026005', subject: 'Engineering Mechanics', assessment: 'Assignment 1', marksObtained: 24, maxMarks: 30, assessmentDate: '2026-09-18' },
  { id: 'GRD2026006', studentId: 'STU2026006', subject: 'Surveying', assessment: 'Field practical', marksObtained: 39, maxMarks: 50, assessmentDate: '2026-09-19' },
]

export const fees = [
  { id: 'FEE2026001', studentId: 'STU2026001', academicYear: '2026-2027', totalAmount: 85000, paidAmount: 85000, dueDate: '2026-08-31', status: 'Paid' },
  { id: 'FEE2026002', studentId: 'STU2026002', academicYear: '2026-2027', totalAmount: 85000, paidAmount: 45000, dueDate: '2026-08-31', status: 'Partial' },
  { id: 'FEE2026003', studentId: 'STU2026003', academicYear: '2026-2027', totalAmount: 82000, paidAmount: 0, dueDate: '2026-08-31', status: 'Pending' },
  { id: 'FEE2026004', studentId: 'STU2026004', academicYear: '2026-2027', totalAmount: 90000, paidAmount: 90000, dueDate: '2026-08-31', status: 'Paid' },
  { id: 'FEE2026005', studentId: 'STU2026005', academicYear: '2026-2027', totalAmount: 82000, paidAmount: 20000, dueDate: '2026-09-15', status: 'Partial' },
]

export const leaveRequests = [
  { id: 'LEV2026001', studentId: 'STU2026001', startDate: '2026-11-02', endDate: '2026-11-03', reason: 'Medical appointment and recovery', status: 'Pending', submittedAt: '2026-10-21T09:15:00.000Z', reviewedAt: null, reviewComment: '' },
  { id: 'LEV2026002', studentId: 'STU2026002', startDate: '2026-10-12', endDate: '2026-10-12', reason: 'Family commitment', status: 'Approved', submittedAt: '2026-10-08T11:05:00.000Z', reviewedAt: '2026-10-09T08:30:00.000Z', reviewComment: 'Approved by the department office.' },
  { id: 'LEV2026003', studentId: 'STU2026003', startDate: '2026-10-15', endDate: '2026-10-16', reason: 'Personal travel', status: 'Rejected', submittedAt: '2026-10-10T14:20:00.000Z', reviewedAt: '2026-10-11T10:00:00.000Z', reviewComment: 'Please submit supporting details for these dates.' },
  { id: 'LEV2026004', studentId: 'STU2026005', startDate: '2026-11-10', endDate: '2026-11-11', reason: 'Inter-college technical event', status: 'Pending', submittedAt: '2026-10-23T07:40:00.000Z', reviewedAt: null, reviewComment: '' },
]

// No requests are seeded. Admins may submit department policy exceptions for Dean review.
export const deanApprovalRequests = []

// Management events are captured during the current backend process only.
export const auditLogs = []
