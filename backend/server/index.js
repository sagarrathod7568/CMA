import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import mongoose from 'mongoose'
import crypto from 'node:crypto'
import { Branch, Student, Fee, Attendance, AcademyEvent, Admin } from './models.js'

const app = express()
app.use(cors())
app.use(express.json())

const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/CMA'
const ADMIN_PASSWORD = 'cma@8796'
const AUTH_SECRET = process.env.AUTH_SECRET || 'cma-local-development-secret'

const toBase64Url = (value) => Buffer.from(value).toString('base64url')

const createAuthToken = (payload) => {
  const header = toBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const body = toBase64Url(JSON.stringify({ ...payload, exp: Date.now() + (7 * 24 * 60 * 60 * 1000) }))
  const signature = crypto.createHmac('sha256', AUTH_SECRET).update(`${header}.${body}`).digest('base64url')
  return `${header}.${body}.${signature}`
}

const verifyAuthToken = (token) => {
  try {
    const [header, body, signature] = token.split('.')
    if (!header || !body || !signature) return null
    const expected = crypto.createHmac('sha256', AUTH_SECRET).update(`${header}.${body}`).digest('base64url')
    if (signature.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString())
    if (!payload.exp || payload.exp < Date.now()) return null
    return payload
  } catch {
    return null
  }
}

const hashPassword = (password) => crypto.scryptSync(password, 'cma-admin-auth', 64).toString('hex')

const verifyPassword = (password, hash) => {
  const inputHash = hashPassword(password)
  const stored = Buffer.from(hash, 'hex')
  const candidate = Buffer.from(inputHash, 'hex')
  return stored.length === candidate.length && crypto.timingSafeEqual(stored, candidate)
}

const currentUser = (request) => {
  const token = request.headers.authorization?.replace(/^Bearer\s+/i, '')
  return token ? verifyAuthToken(token) : null
}

const requireAuth = (request, response, next) => {
  const user = currentUser(request)
  if (!user) return response.status(401).json({ message: 'Please login' })
  request.auth = user
  next()
}

const requireAdmin = (request, response, next) => {
  if (request.auth?.role !== 'admin') return response.status(403).json({ message: 'Admin access required' })
  next()
}

const getAttendanceRetentionStart = () => {
  const now = new Date()
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 2, 1))
}

const deleteOldAttendance = async () => {
  const cutoff = getAttendanceRetentionStart()
  return Attendance.deleteMany({ date: { $lt: cutoff } })
}

const isSunday = (date) => date.getUTCDay() === 0

app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok', database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' })
})

app.post('/api/auth/login', async (request, response, next) => {
  try {
    const mobile = String(request.body.mobile || '').replace(/\D/g, '')
    const password = String(request.body.password || '')
    const loginRole = request.body.role === 'admin' ? 'admin' : 'student'

    const admin = await Admin.findOne({ mobile, active: true })
    if (loginRole === 'admin') {
      if (!admin) return response.status(403).json({ message: 'This mobile number is not registered as an admin' })
      if (!verifyPassword(password, admin.passwordHash)) return response.status(401).json({ message: 'Invalid mobile number or password' })
      const token = createAuthToken({ role: 'admin', mobile, name: admin.name })
      return response.json({ token, role: 'admin', mobile, name: admin.name })
    }

    const student = await Student.findOne({ mobile, active: true })
    if (admin) {
      return response.status(403).json({ message: 'Admin accounts must use Admin login' })
    }
    if (!student) return response.status(401).json({ message: 'Mobile number is not registered' })

    const displayName = String(student.guardianName || '').trim() || student.name
    const token = createAuthToken({ role: 'student', mobile, studentId: String(student._id), name: displayName })
    response.json({
      token,
      role: 'student',
      mobile,
      studentId: String(student._id),
      name: displayName,
      studentName: student.name,
      guardianName: student.guardianName || '',
    })
  } catch (error) {
    next(error)
  }
})

app.post('/api/auth/logout', requireAuth, (request, response) => {
  response.status(204).send()
})

app.get('/api/profile', requireAuth, async (request, response, next) => {
  try {
    if (request.auth.role === 'admin') {
      const admin = await Admin.findOne({ mobile: request.auth.mobile, active: true })
      if (!admin) return response.status(404).json({ message: 'Admin not found' })
      return response.json({
        role: 'admin',
        mobile: admin.mobile,
        name: admin.name,
        adminId: String(admin._id),
      })
    }
    const student = await Student.findById(request.auth.studentId)
    if (!student || !student.active) return response.status(404).json({ message: 'Student profile not found' })
    const displayName = String(student.guardianName || '').trim() || student.name
    response.json({
      role: 'student',
      mobile: student.mobile,
      name: displayName,
      studentName: student.name,
      guardianName: student.guardianName || '',
      student,
    })
  } catch (error) {
    next(error)
  }
})

app.get('/api/students', requireAuth, async (request, response, next) => {
  try {
    if (request.auth.role === 'student') {
      const student = await Student.findById(request.auth.studentId)
      return response.json(student ? [student] : [])
    }
    const { search = '', branch } = request.query
    const filter = {}
    if (branch && branch !== 'All branches') filter.branch = branch
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { studentId: { $regex: search, $options: 'i' } },
        { branch: { $regex: search, $options: 'i' } },
      ]
    }
    response.json(await Student.find(filter).sort({ createdAt: -1 }))
  } catch (error) {
    next(error)
  }
})

app.post('/api/students', requireAuth, requireAdmin, async (request, response, next) => {
  try {
    const requiredFields = ['name', 'dateOfBirth', 'gender', 'dateOfJoining', 'branch', 'batch', 'guardianName', 'mobile', 'belt', 'feeStatus']
    const missingField = requiredFields.find((field) => {
      if (field === 'mobile') return String(request.body[field] || '').replace(/\D/g, '').length !== 10
      return !String(request.body[field] || '').trim()
    })
    if (missingField) {
      return response.status(400).json({
        message: missingField === 'mobile'
          ? 'Registered mobile number must be 10 digits'
          : 'All student admission details are required',
      })
    }
    const year = new Date().getFullYear()
    const count = await Student.countDocuments()
    const studentId = `CMA-${year}-${String(118 + count).padStart(3, '0')}`
    const belt = request.body.belt === 'Orange' || request.body.belt === 'Brown' ? 'Brown 1st' : request.body.belt
    const dateOfBirth = request.body.dateOfBirth === '' ? null : request.body.dateOfBirth
    const dateOfJoining = request.body.dateOfJoining === '' ? null : request.body.dateOfJoining
    const student = await Student.create({
      ...request.body,
      belt,
      dateOfBirth,
      dateOfJoining,
      mobile: String(request.body.mobile || '').replace(/\D/g, ''),
      studentId,
    })
    await AcademyEvent.create({
      title: 'Admission completed',
      detail: `${student.name} · ${student.branch}`,
      branch: student.branch,
      date: new Date(),
      type: 'Admission',
      audience: 'Admin',
    })
    response.status(201).json(student)
  } catch (error) {
    next(error)
  }
})

app.put('/api/students/:id', requireAuth, requireAdmin, async (request, response, next) => {
  try {
    const allowedFields = ['name', 'dateOfBirth', 'gender', 'dateOfJoining', 'branch', 'batch', 'guardianName', 'mobile', 'belt', 'feeStatus']
    const existingStudent = await Student.findById(request.params.id)
    if (!existingStudent) return response.status(404).json({ message: 'Student not found' })
    const updates = Object.fromEntries(
      allowedFields
        .filter((field) => Object.prototype.hasOwnProperty.call(request.body, field))
        .map((field) => [field, request.body[field]])
    )
    const completeStudent = { ...existingStudent.toObject(), ...updates }
    const missingField = allowedFields.find((field) => {
      if (field === 'mobile') return String(completeStudent[field] || '').replace(/\D/g, '').length !== 10
      return !String(completeStudent[field] || '').trim()
    })
    if (missingField) {
      return response.status(400).json({
        message: missingField === 'mobile'
          ? 'Registered mobile number must be 10 digits'
          : 'All student admission details are required',
      })
    }
    updates.mobile = String(updates.mobile || '').replace(/\D/g, '')
    if (updates.dateOfBirth === '') updates.dateOfBirth = null
    if (updates.dateOfJoining === '') updates.dateOfJoining = null
    if (updates.belt === 'Orange' || updates.belt === 'Brown') updates.belt = 'Brown 1st'
    const student = await Student.findByIdAndUpdate(
      request.params.id,
      updates,
      { new: true, runValidators: true }
    )
    if (!student) return response.status(404).json({ message: 'Student not found' })
    response.json(student)
  } catch (error) {
    next(error)
  }
})

app.delete('/api/students/:id', requireAuth, requireAdmin, async (request, response, next) => {
  try {
    const student = await Student.findById(request.params.id)
    if (!student) return response.status(404).json({ message: 'Student not found' })
    await Promise.all([
      Attendance.deleteMany({ student: student._id }),
      Fee.deleteMany({ student: student._id }),
      Student.deleteOne({ _id: student._id }),
    ])
    response.status(204).send()
  } catch (error) {
    next(error)
  }
})

app.get('/api/branches', requireAuth, async (_request, response, next) => {
  try {
    response.json(await Branch.find({ active: true }).sort({ name: 1 }))
  } catch (error) {
    next(error)
  }
})

app.post('/api/branches', requireAuth, requireAdmin, async (request, response, next) => {
  try {
    response.status(201).json(await Branch.create(request.body))
  } catch (error) {
    next(error)
  }
})

app.put('/api/branches/:id', requireAuth, requireAdmin, async (request, response, next) => {
  try {
    const branch = await Branch.findByIdAndUpdate(request.params.id, request.body, { new: true, runValidators: true })
    if (!branch) return response.status(404).json({ message: 'Branch not found' })
    response.json(branch)
  } catch (error) {
    next(error)
  }
})

app.delete('/api/branches/:id', requireAuth, requireAdmin, async (request, response, next) => {
  try {
    const branch = await Branch.findByIdAndUpdate(request.params.id, { active: false }, { new: true })
    if (!branch) return response.status(404).json({ message: 'Branch not found' })
    response.status(204).send()
  } catch (error) {
    next(error)
  }
})

app.post('/api/fees', requireAuth, requireAdmin, async (request, response, next) => {
  try {
    const fee = await Fee.create(request.body)
    if (fee.status === 'Paid') {
      await Student.findByIdAndUpdate(fee.student, { feeStatus: 'Paid' })
      const student = await Student.findById(fee.student)
      await AcademyEvent.create({
        title: 'Fee payment received',
        detail: `₹${fee.amount} · ${fee.method || 'Payment'} · ${student?.studentId || ''}`,
        branch: student?.branch,
        date: new Date(),
        type: 'Payment',
        audience: 'Admin',
      })
    }
    response.status(201).json(await fee.populate('student'))
  } catch (error) {
    next(error)
  }
})

app.post('/api/attendance', requireAuth, requireAdmin, async (request, response, next) => {
  try {
    await deleteOldAttendance()
    const records = Array.isArray(request.body.records) ? request.body.records : []
    if (records.length === 0) return response.status(400).json({ message: 'Attendance records are required' })

    const saved = []
    for (const record of records) {
      const status = ['Present', 'Absent', 'Holiday'].includes(record.status) ? record.status : ''
      const dateMatch = /^\d{4}-\d{2}-\d{2}$/.exec(String(record.date || ''))
      if (!record.student || !record.branch || !record.batch || !dateMatch) continue
      const [year, month, day] = record.date.split('-').map(Number)
      const date = new Date(Date.UTC(year, month - 1, day))
      const nextDate = new Date(Date.UTC(year, month - 1, day + 1))

      if (!status) {
        await Attendance.deleteMany({
          student: record.student,
          date: { $gte: date, $lt: nextDate },
        })
        saved.push({ deleted: true, student: String(record.student), date: record.date })
        continue
      }
      await Attendance.deleteMany({
        student: record.student,
        date: { $gte: date, $lt: nextDate },
      })
      const attendance = await Attendance.create({
        student: record.student,
        branch: record.branch,
        batch: record.batch,
        date,
        status,
        present: status === 'Present',
      })
      saved.push(attendance)
    }
    response.status(201).json(saved)
  } catch (error) {
    next(error)
  }
})

app.get('/api/attendance', requireAuth, requireAdmin, async (request, response, next) => {
  try {
    await deleteOldAttendance()
    const branch = String(request.query.branch || '')
    const batch = String(request.query.batch || '')
    const month = String(request.query.month || '')
    if (!branch || !batch || !/^\d{4}-\d{2}$/.test(month)) {
      return response.status(400).json({ message: 'Branch, batch, and month are required' })
    }

    const [year, monthIndex] = month.split('-').map(Number)
    const start = new Date(Date.UTC(year, monthIndex - 1, 1))
    const end = new Date(Date.UTC(year, monthIndex, 1))
    const students = await Student.find({ active: true, branch, batch }).sort({ name: 1 })
    const records = await Attendance.find({
      branch,
      batch,
      date: { $gte: start, $lt: end },
      student: { $in: students.map((student) => student._id) },
    })

    const recordsByKey = new Map()
    records.forEach((record) => {
      const dateKey = new Date(record.date).toISOString().slice(0, 10)
      recordsByKey.set(`${String(record.student)}-${dateKey}`, {
        _id: record._id,
        student: String(record.student),
        date: record.date,
        status: record.status || (record.present ? 'Present' : 'Absent'),
      })
    })
    const daysInMonth = new Date(Date.UTC(year, monthIndex, 0)).getUTCDate()
    for (const student of students) {
      for (let day = 1; day <= daysInMonth; day++) {
        const date = new Date(Date.UTC(year, monthIndex - 1, day))
        if (!isSunday(date)) continue
        const dateKey = date.toISOString().slice(0, 10)
        const key = `${String(student._id)}-${dateKey}`
        if (!recordsByKey.has(key)) {
          recordsByKey.set(key, {
            student: String(student._id),
            date,
            status: 'Holiday',
          })
        }
      }
    }
    response.json({ students, records: [...recordsByKey.values()] })
  } catch (error) {
    next(error)
  }
})

app.get('/api/attendance/history/:studentId', requireAuth, async (request, response, next) => {
  try {
    if (request.auth.role === 'student' && request.auth.studentId !== request.params.studentId) {
      return response.status(403).json({ message: 'You can only view your own attendance' })
    }
    await deleteOldAttendance()
    const now = new Date()
    const start = getAttendanceRetentionStart()
    const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1))
    const records = await Attendance.find({
      student: request.params.studentId,
      date: { $gte: start, $lt: end },
    }).sort({ date: 1 })
    const historyByDate = new Map()
    records.forEach((record) => {
      const dateKey = new Date(record.date).toISOString().slice(0, 10)
      historyByDate.set(dateKey, {
        date: record.date,
        status: record.status || (record.present ? 'Present' : 'Absent'),
      })
    })
    for (let date = new Date(start); date < end; date = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1))) {
      if (!isSunday(date)) continue
      const dateKey = date.toISOString().slice(0, 10)
      if (!historyByDate.has(dateKey)) {
        historyByDate.set(dateKey, { date: new Date(date), status: 'Holiday' })
      }
    }
    const history = [...historyByDate.values()].sort((a, b) => new Date(a.date) - new Date(b.date))
    const summary = history.reduce((totals, record) => {
      totals[record.status] = (totals[record.status] || 0) + 1
      return totals
    }, { Present: 0, Absent: 0, Holiday: 0 })
    const monthByKey = new Map()
    history.forEach((record) => {
      const date = new Date(record.date)
      const monthKey = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`
      if (!monthByKey.has(monthKey)) {
        monthByKey.set(monthKey, {
          monthKey,
          month: date.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }),
          Present: 0,
          Absent: 0,
          Holiday: 0,
        })
      }
      monthByKey.get(monthKey)[record.status] += 1
    })
    response.json({
      summary,
      records: history,
      months: [...monthByKey.values()].sort((a, b) => b.monthKey.localeCompare(a.monthKey)),
    })
  } catch (error) {
    next(error)
  }
})

app.get('/api/events', requireAuth, async (request, response, next) => {
  try {
    const filter = request.auth.role === 'student'
      ? { $or: [{ audience: 'All' }, { audience: { $exists: false }, type: 'Event' }] }
      : {}
    response.json(await AcademyEvent.find(filter).sort({ date: -1 }).limit(100))
  } catch (error) {
    next(error)
  }
})

app.post('/api/events', requireAuth, requireAdmin, async (request, response, next) => {
  try {
    const title = String(request.body.title || '').trim()
    const detail = String(request.body.detail || '').trim()
    if (!title || !detail) return response.status(400).json({ message: 'Headline and paragraph are required' })
    const event = await AcademyEvent.create({
      title,
      detail,
      date: new Date(),
      type: 'Event',
      audience: 'All',
      branch: '',
    })
    response.status(201).json(event)
  } catch (error) {
    next(error)
  }
})

app.post('/api/events/:id/read', requireAuth, async (request, response, next) => {
  try {
    const mobile = String(request.auth.mobile || '')
    const filter = request.auth.role === 'student'
      ? { _id: request.params.id, $or: [{ audience: 'All' }, { audience: { $exists: false }, type: 'Event' }] }
      : { _id: request.params.id }
    await AcademyEvent.updateOne(filter, { $addToSet: { readBy: mobile } })
    response.status(204).send()
  } catch (error) {
    next(error)
  }
})

app.post('/api/events/read-all', requireAuth, async (request, response, next) => {
  try {
    const mobile = String(request.auth.mobile || '')
    const filter = request.auth.role === 'student'
      ? { $or: [{ audience: 'All' }, { audience: { $exists: false }, type: 'Event' }] }
      : {}
    await AcademyEvent.updateMany(filter, { $addToSet: { readBy: mobile } })
    response.status(204).send()
  } catch (error) {
    next(error)
  }
})

app.post('/api/events/clear-all', requireAuth, async (request, response, next) => {
  try {
    const mobile = String(request.auth.mobile || '')
    const filter = request.auth.role === 'student'
      ? { $or: [{ audience: 'All' }, { audience: { $exists: false }, type: 'Event' }] }
      : {}
    await AcademyEvent.updateMany(filter, { $addToSet: { clearedBy: mobile } })
    response.status(204).send()
  } catch (error) {
    next(error)
  }
})

app.get('/api/dashboard', requireAuth, requireAdmin, async (_request, response, next) => {
  try {
    await deleteOldAttendance()
    const [activeStudents, pendingFees, todayAttendance, recentStudents, beltDistribution, monthlyFees] = await Promise.all([
      Student.countDocuments({ active: true }),
      Fee.aggregate([{ $match: { status: { $ne: 'Paid' } } }, { $group: { _id: null, count: { $sum: 1 }, amount: { $sum: '$amount' } } }]),
      Attendance.find({
        date: { $gte: new Date(new Date().setHours(0, 0, 0, 0)) },
      }),
      Student.find({ active: true }).sort({ createdAt: -1 }).limit(4),
      Student.aggregate([{ $match: { active: true } }, { $group: { _id: '$belt', value: { $sum: 1 } } }]),
      Fee.aggregate([
        { $match: { createdAt: { $gte: new Date(new Date().getFullYear(), 0, 1) } } },
        { $group: { _id: { month: { $month: '$createdAt' }, status: '$status' }, amount: { $sum: '$amount' } } },
      ]),
    ])
    const pending = pendingFees[0] || { count: 0, amount: 0 }
    const attendancePresent = todayAttendance.filter((record) =>
      record.status === 'Present' || (!record.status && record.present)
    ).length
    const attendanceTotal = todayAttendance.filter((record) => record.status !== 'Holiday').length
    response.json({
      activeStudents,
      pendingFees: pending,
      attendanceToday: attendanceTotal ? Math.round((attendancePresent / attendanceTotal) * 1000) / 10 : 0,
      recentStudents,
      beltDistribution,
      monthlyFees,
    })
  } catch (error) {
    next(error)
  }
})

app.use((error, _request, response, _next) => {
  const status = error.name === 'ValidationError' ? 400 : error.code === 11000 ? 409 : 500
  response.status(status).json({ message: error.message })
})

async function start() {
  try {
    await mongoose.connect(mongoUri)
    console.log(`MongoDB connected: ${mongoose.connection.host}`)
    await deleteOldAttendance()

    await Branch.bulkWrite([
      {
        name: 'Runwal Seagull',
        batches: ['1st Batch 6PM - 7:30PM', '2nd Batch 7:30PM - 8:30PM'],
      },
      {
        name: 'Green City',
        batches: ['1st Batch 6:30PM - 7:30PM'],
      },
      {
        name: 'Kumar Pebble',
        batches: ['1st Batch 6:30PM - 7:30PM'],
      },
    ].map((branch) => ({
      updateOne: {
        filter: { name: branch.name },
        update: {
          $set: {
            name: branch.name,
            batches: branch.batches,
            active: true,
          },
        },
        upsert: true,
      },
    })))
    await Branch.updateMany({ name: 'Rhythm County' }, { active: false })

    await Admin.bulkWrite([
      { mobile: '8796003263', name: 'Heena Rathod' },
      { mobile: '8796003264', name: 'Sagar Rathod' },
    ].map(({ mobile, name }) => ({
      updateOne: {
        filter: { mobile },
        update: {
          $set: {
            name,
            mobile,
            passwordHash: hashPassword(ADMIN_PASSWORD),
            role: 'admin',
            active: true,
          },
        },
        upsert: true,
      },
    })))

    if (await Student.countDocuments() === 0) {
      await Student.insertMany([
        { name: 'Aarav Sharma', studentId: 'CMA-2026-118', mobile: '9876543210', branch: 'Runwal Seagull', belt: 'Yellow', feeStatus: 'Paid' },
        { name: 'Myra Patil', studentId: 'CMA-2026-117', mobile: '9876543211', branch: 'Green City', belt: 'Brown 1st', feeStatus: 'Pending' },
        { name: 'Vihaan Joshi', studentId: 'CMA-2026-116', mobile: '9876543212', branch: 'Kumar Pebble', belt: 'Green', feeStatus: 'Paid' },
        { name: 'Sara Khan', studentId: 'CMA-2026-115', mobile: '9876543213', branch: 'Rhythm County', belt: 'White', feeStatus: 'Overdue' },
      ])
    }

    if (await AcademyEvent.countDocuments() === 0) {
      await AcademyEvent.insertMany([
        { title: 'Admission completed', detail: 'Aarav Sharma · Runwal Seagull', branch: 'Runwal Seagull', date: new Date(), type: 'Admission', audience: 'Admin' },
        { title: 'Fee payment received', detail: '₹7,000 · UPI · CMA-2026-117', branch: 'Green City', date: new Date(), type: 'Payment', audience: 'Admin' },
      ])
    }

    const port = process.env.PORT || 5000
    app.listen(port, () => console.log(`CMA API listening on http://localhost:${port}`))
    setInterval(deleteOldAttendance, 24 * 60 * 60 * 1000).unref()
  } catch (error) {
    console.error('Unable to start CMA API:', error.message)
    process.exit(1)
  }
}

start()
