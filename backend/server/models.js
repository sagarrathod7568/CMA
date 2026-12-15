import mongoose from 'mongoose'

const options = { timestamps: true }

const branchSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  address: String,
  batches: [{ type: String, trim: true }],
  active: { type: Boolean, default: true },
}, options)

const studentSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  studentId: { type: String, unique: true, sparse: true },
  dateOfBirth: Date,
  gender: { type: String, enum: ['Male', 'Female', 'Other'], default: 'Male' },
  dateOfJoining: Date,
  branch: { type: String, required: true },
  batch: { type: String, default: 'Batch 1 · Morning' },
  guardianName: String,
  mobile: String,
  belt: { type: String, enum: ['White', 'Yellow', 'Green', 'Blue', 'Brown 1st', 'Brown 2nd', 'Black'], default: 'White' },
  feeStatus: { type: String, enum: ['Paid', 'Pending', 'Overdue'], default: 'Pending' },
  active: { type: Boolean, default: true },
}, options)

const feeSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
  amount: { type: Number, required: true, min: 0 },
  status: { type: String, enum: ['Paid', 'Pending', 'Overdue'], default: 'Pending' },
  method: String,
  dueDate: Date,
  paidAt: Date,
}, options)

const attendanceSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
  branch: { type: String, required: true },
  batch: String,
  date: { type: Date, required: true },
  status: { type: String, enum: ['Present', 'Absent', 'Holiday'], default: 'Present' },
  present: { type: Boolean, default: true },
}, options)

const eventSchema = new mongoose.Schema({
  title: { type: String, required: true },
  detail: String,
  branch: String,
  date: { type: Date, required: true },
  type: { type: String, enum: ['Admission', 'Payment', 'Examination', 'Attendance', 'Event'], default: 'Event' },
  audience: { type: String, enum: ['All', 'Admin'], default: 'Admin' },
  readBy: [{ type: String, trim: true }],
  clearedBy: [{ type: String, trim: true }],
}, options)

const adminSchema = new mongoose.Schema({
  name: { type: String, required: true },
  mobile: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true },
  role: { type: String, default: 'admin' },
  active: { type: Boolean, default: true },
}, options)

export const Branch = mongoose.model('Branch', branchSchema)
export const Student = mongoose.model('Student', studentSchema, 'Students Data')
export const Fee = mongoose.model('Fee', feeSchema)
export const Attendance = mongoose.model('Attendance', attendanceSchema)
export const AcademyEvent = mongoose.model('AcademyEvent', eventSchema)
export const Admin = mongoose.model('Admin', adminSchema, 'Admin Data')
