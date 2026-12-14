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
    const year = new Date().getFullYear()
    const count = await Student.countDocuments()
    const studentId = `CMA-${year}-${String(118 + count).padStart(3, '0')}`
    const student = await Student.create({ ...request.body, mobile: String(request.body.mobile || '').replace(/\D/g, ''), studentId })
    await AcademyEvent.create({
      title: 'Admission completed',
      detail: `${student.name} · ${student.branch}`,
      branch: student.branch,
      date: new Date(),
      type: 'Admission',
    })
    response.status(201).json(student)
  } catch (error) {
    next(error)
  }
})

app.put('/api/students/:id', requireAuth, requireAdmin, async (request, response, next) => {
  try {
    const student = await Student.findByIdAndUpdate(request.params.id, { ...request.body, mobile: String(request.body.mobile || '').replace(/\D/g, '') }, { new: true, runValidators: true })
    if (!student) return response.status(404).json({ message: 'Student not found' })
    response.json(student)
  } catch (error) {
    next(error)
  }
})

app.delete('/api/students/:id', requireAuth, requireAdmin, async (request, response, next) => {
  try {
    const student = await Student.findByIdAndUpdate(request.params.id, { active: false }, { new: true })
    if (!student) return response.status(404).json({ message: 'Student not found' })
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
      })
    }
    response.status(201).json(await fee.populate('student'))
  } catch (error) {
    next(error)
  }
})

app.post('/api/attendance', requireAuth, requireAdmin, async (request, response, next) => {
  try {
    response.status(201).json(await Attendance.create(request.body))
  } catch (error) {
    next(error)
  }
})

app.get('/api/events', requireAuth, async (request, response, next) => {
  try {
    if (request.auth.role === 'student') {
      const student = await Student.findById(request.auth.studentId)
      if (!student) return response.json([])
      return response.json(await AcademyEvent.find({ branch: student.branch }).sort({ date: -1 }).limit(20))
    }
    response.json(await AcademyEvent.find().sort({ date: -1 }).limit(20))
  } catch (error) {
    next(error)
  }
})

app.get('/api/dashboard', requireAuth, requireAdmin, async (_request, response, next) => {
  try {
    const [activeStudents, pendingFees, todayAttendance, recentStudents, beltDistribution, monthlyFees] = await Promise.all([
      Student.countDocuments({ active: true }),
      Fee.aggregate([{ $match: { status: { $ne: 'Paid' } } }, { $group: { _id: null, count: { $sum: 1 }, amount: { $sum: '$amount' } } }]),
      Attendance.aggregate([
        { $match: { date: { $gte: new Date(new Date().setHours(0, 0, 0, 0)) } } },
        { $group: { _id: null, present: { $sum: { $cond: ['$present', 1, 0] } }, total: { $sum: 1 } } },
      ]),
      Student.find({ active: true }).sort({ createdAt: -1 }).limit(4),
      Student.aggregate([{ $match: { active: true } }, { $group: { _id: '$belt', value: { $sum: 1 } } }]),
      Fee.aggregate([
        { $match: { createdAt: { $gte: new Date(new Date().getFullYear(), 0, 1) } } },
        { $group: { _id: { month: { $month: '$createdAt' }, status: '$status' }, amount: { $sum: '$amount' } } },
      ]),
    ])
    const pending = pendingFees[0] || { count: 0, amount: 0 }
    const attendance = todayAttendance[0]
    response.json({
      activeStudents,
      pendingFees: pending,
      attendanceToday: attendance?.total ? Math.round((attendance.present / attendance.total) * 1000) / 10 : 0,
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
        { name: 'Myra Patil', studentId: 'CMA-2026-117', mobile: '9876543211', branch: 'Green City', belt: 'Orange', feeStatus: 'Pending' },
        { name: 'Vihaan Joshi', studentId: 'CMA-2026-116', mobile: '9876543212', branch: 'Kumar Pebble', belt: 'Green', feeStatus: 'Paid' },
        { name: 'Sara Khan', studentId: 'CMA-2026-115', mobile: '9876543213', branch: 'Rhythm County', belt: 'White', feeStatus: 'Overdue' },
      ])
    }

    if (await AcademyEvent.countDocuments() === 0) {
      await AcademyEvent.insertMany([
        { title: 'Admission completed', detail: 'Aarav Sharma · Runwal Seagull', branch: 'Runwal Seagull', date: new Date(), type: 'Admission' },
        { title: 'Fee payment received', detail: '₹7,000 · UPI · CMA-2026-117', branch: 'Green City', date: new Date(), type: 'Payment' },
      ])
    }

    const port = process.env.PORT || 5000
    app.listen(port, () => console.log(`CMA API listening on http://localhost:${port}`))
  } catch (error) {
    console.error('Unable to start CMA API:', error.message)
    process.exit(1)
  }
}

start()
