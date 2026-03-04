import express from "express";
import cors from "cors";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import nodemailer from "nodemailer";
import sqlite3 from "sqlite3";
import { open } from "sqlite";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import twilio from "twilio";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const JWT_SECRET = process.env.JWT_SECRET || "rifans-secret-key-2026";

// Twilio Configuration
const TWILIO_ACCOUNT_SID = process.env.TWILIO_ACCOUNT_SID;
const TWILIO_AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN;
const TWILIO_API_KEY_SID = process.env.TWILIO_API_KEY_SID;
const TWILIO_API_KEY_SECRET = process.env.TWILIO_API_KEY_SECRET;
const TWILIO_VERIFY_SERVICE_SID = process.env.TWILIO_VERIFY_SERVICE_SID;

let twilioClient: any = null;
try {
  if (TWILIO_ACCOUNT_SID && TWILIO_AUTH_TOKEN) {
    twilioClient = twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN);
  } else if (TWILIO_ACCOUNT_SID && TWILIO_API_KEY_SID && TWILIO_API_KEY_SECRET) {
    twilioClient = twilio(TWILIO_API_KEY_SID, TWILIO_API_KEY_SECRET, { accountSid: TWILIO_ACCOUNT_SID });
  }
} catch (err) {
  console.error("Twilio Initialization Error:", err);
}

// Database Initialization
let db: any = null;

async function initDb() {
  db = await open({
    filename: "./database.sqlite",
    driver: sqlite3.Database,
  });

  // Users Table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE,
      password TEXT,
      name TEXT,
      role TEXT DEFAULT 'user',
      national_id TEXT,
      mobile TEXT,
      created_at TEXT
    )
  `);

  // Submissions Table with user_id and status
  await db.exec(`
    CREATE TABLE IF NOT EXISTS submissions (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      timestamp TEXT,
      type TEXT,
      data TEXT,
      status TEXT DEFAULT 'pending',
      FOREIGN KEY(user_id) REFERENCES users(id)
    )
  `);

  // Notifications Table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      submission_id TEXT,
      title TEXT,
      message TEXT,
      type TEXT, -- 'status_update', 'payment_reminder', 'system', 'contract_signature'
      is_read INTEGER DEFAULT 0,
      created_at TEXT,
      FOREIGN KEY(user_id) REFERENCES users(id),
      FOREIGN KEY(submission_id) REFERENCES submissions(id)
    )
  `);

  // Contracts Table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS contracts (
      id TEXT PRIMARY KEY,
      submission_id TEXT,
      user_id TEXT,
      signature_data TEXT,
      signed_at TEXT,
      FOREIGN KEY(submission_id) REFERENCES submissions(id),
      FOREIGN KEY(user_id) REFERENCES users(id)
    )
  `);

  // Create default admin if not exists
  const adminEmail = "admin@rifans.sa";
  const existingAdmin = await db.get("SELECT * FROM users WHERE email = ?", [adminEmail]);
  if (!existingAdmin) {
    const hashedPassword = await bcrypt.hash("1234", 10);
    await db.run(
      "INSERT INTO users (id, email, password, name, role, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      [Date.now().toString(), adminEmail, hashedPassword, "مدير النظام", "admin", new Date().toISOString()]
    );
    console.log("Default admin created with password 1234.");
  } else {
    // Optionally update existing admin password to 1234 if requested
    const hashedPassword = await bcrypt.hash("1234", 10);
    await db.run("UPDATE users SET password = ? WHERE email = ?", [hashedPassword, adminEmail]);
    console.log("Admin password updated to 1234.");
  }

  console.log("Database initialized.");
}

// Middleware for Auth
const authenticateToken = (req: any, res: any, next: any) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) return res.status(401).json({ message: "Unauthorized" });

  jwt.verify(token, JWT_SECRET, (err: any, user: any) => {
    if (err) return res.status(403).json({ message: "Forbidden" });
    req.user = user;
    next();
  });
};

// Email Transporter Helper
let transporter: nodemailer.Transporter | null = null;
// ... (rest of the email helper stays the same)
function getTransporter() {
  if (!transporter) {
    const host = process.env.EMAIL_HOST || "smtp.gmail.com";
    const port = parseInt(process.env.EMAIL_PORT || "587");
    const user = process.env.EMAIL_USER;
    const pass = process.env.EMAIL_PASS;

    if (!user || !pass) {
      console.warn("Email credentials missing in environment variables (EMAIL_USER, EMAIL_PASS).");
      return null;
    }

    transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });
    console.log("Email transporter initialized.");
  }
  return transporter;
}

async function sendEmailNotification(data: any) {
  const mailTransporter = getTransporter();
  if (!mailTransporter) {
    console.warn("Email notification skipped: Transporter not configured.");
    return;
  }

  const recipient = process.env.EMAIL_TO || process.env.EMAIL_USER || "r.iifaanis@gmail.com";
  const sender = process.env.EMAIL_USER;
  const userEmail = data.userEmail || data.email;
  
  const isConsultation = data.type === "consultation_request";
  const subject = isConsultation 
    ? `طلب استشارة مالية جديد - ${data.status || 'بدون حالة'}` 
    : `طلب إعفاء جديد - ${data.requestId || 'بدون رقم'}`;

  const emailAttachments: any[] = [];

  // Add signature as attachment and CID for inline display
  if (data.signature) {
    const base64Data = data.signature.split(",")[1];
    emailAttachments.push({
      filename: 'signature.png',
      content: base64Data,
      encoding: 'base64',
      cid: 'user_signature' // same as in img src
    });
  }

  // Add other attachments
  if (data.attachments && Array.isArray(data.attachments)) {
    data.attachments.forEach((att: any, index: number) => {
      if (att.content) {
        const base64Content = att.content.split(",")[1];
        emailAttachments.push({
          filename: att.fileName || `attachment_${index}`,
          content: base64Content,
          encoding: 'base64'
        });
      }
    });
  }

  let htmlContent = `
    <div dir="rtl" style="font-family: sans-serif; padding: 20px; border: 1px solid #eee; border-radius: 10px; background-color: #fcfcfc;">
      <h2 style="color: #22042C; border-bottom: 2px solid #C7A969; padding-bottom: 10px;">${subject}</h2>
  `;

  // Common User Info Section
  htmlContent += `
    <div style="margin-top: 20px; background: #f9f9f9; padding: 15px; border-radius: 8px; border: 1px solid #eee;">
      <h3 style="margin-top: 0; color: #C7A969; font-size: 16px;">بيانات العميل:</h3>
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
        <p><strong>الاسم:</strong> ${data.userName || (data.firstName ? `${data.firstName} ${data.middleName || ''} ${data.lastName || ''}`.trim() : 'غير مسجل')}</p>
        <p><strong>البريد الإلكتروني:</strong> ${userEmail || 'غير مسجل'}</p>
        <p><strong>الجوال:</strong> ${data.userMobile || data.mobile || 'غير مسجل'}</p>
        <p><strong>الهوية:</strong> ${data.userNationalId || data.nationalId || 'غير مسجل'}</p>
      </div>
    </div>
  `;

  if (isConsultation) {
    htmlContent += `
      <div style="margin-top: 20px; background: #fff; padding: 15px; border-radius: 8px; border: 1px solid #eee;">
        <h3 style="margin-top: 0; color: #C7A969; font-size: 16px;">تفاصيل الاستشارة:</h3>
        <p><strong>الراتب:</strong> ${data.salary} ر.س</p>
        <p><strong>الالتزامات:</strong> ${data.obligations} ر.س</p>
        <p><strong>نسبة الاستقطاع:</strong> ${data.dbr}%</p>
        <p><strong>الحالة:</strong> <span style="color: #C7A969; font-weight: bold;">${data.status}</span></p>
      </div>
    `;
  } else {
    htmlContent += `
      <div style="margin-top: 20px; background: #fff; padding: 15px; border-radius: 8px; border: 1px solid #eee;">
        <h3 style="margin-top: 0; color: #C7A969; font-size: 16px;">تفاصيل طلب الإعفاء:</h3>
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
          <p><strong>رقم الطلب:</strong> ${data.requestId}</p>
          <p><strong>المنطقة/المدينة:</strong> ${data.region} - ${data.city}</p>
          <p><strong>الجهة المالية:</strong> ${data.bank}</p>
          <p><strong>إجمالي الالتزامات:</strong> ${data.totalAmount} ر.س</p>
        </div>
        <div style="margin-top: 15px; padding: 10px; background: #fcfcfc; border: 1px dashed #ddd;">
          <p><strong>الملخص:</strong> ${data.summary || "لا يوجد"}</p>
        </div>
      </div>

      ${data.products && data.products.length > 0 ? `
        <div style="margin-top: 20px;">
          <p style="font-weight: bold; color: #22042C;">المنتجات التمويلية:</p>
          <table style="width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 12px;">
            <thead>
              <tr style="background-color: #f8f8f8;">
                <th style="border: 1px solid #eee; padding: 8px; text-align: right;">المنتج</th>
                <th style="border: 1px solid #eee; padding: 8px; text-align: right;">رقم الحساب</th>
                <th style="border: 1px solid #eee; padding: 8px; text-align: right;">المبلغ</th>
              </tr>
            </thead>
            <tbody>
              ${data.products.map((p: any) => `
                <tr>
                  <td style="border: 1px solid #eee; padding: 8px;">${p.type}</td>
                  <td style="border: 1px solid #eee; padding: 8px;">${p.accountNumber || '-'}</td>
                  <td style="border: 1px solid #eee; padding: 8px;">${p.amount} ر.س</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      ` : ''}
    `;
    
    if (data.signature) {
      htmlContent += `
        <div style="margin-top: 20px; text-align: center;">
          <p style="font-weight: bold; color: #22042C;">التوقيع الإلكتروني:</p>
          <img src="cid:user_signature" style="max-width: 300px; border: 1px solid #eee; padding: 5px; background: #fff;" />
        </div>
      `;
    }

    if (data.attachments && data.attachments.length > 0) {
      htmlContent += `
        <div style="margin-top: 20px; padding: 10px; background: #f0f0f0; border-radius: 5px;">
          <p style="font-weight: bold; margin-bottom: 5px;">المرفقات (${data.attachments.length}):</p>
          <ul style="margin: 0; padding-right: 20px;">
            ${data.attachments.map((att: any) => `<li>${att.fileName} (${att.type})</li>`).join('')}
          </ul>
        </div>
      `;
    }
  }

  htmlContent += `
      <hr style="margin-top: 30px; border: 0; border-top: 1px solid #eee;" />
      <p style="font-size: 11px; color: #999; text-align: center;">تم الإرسال آلياً من منصة ريفانس المالية</p>
    </div>
  `;

  try {
    // Send to admin
    await mailTransporter.sendMail({
      from: `"ريفانس المالية" <${sender}>`,
      to: recipient,
      subject: subject,
      html: htmlContent,
      attachments: emailAttachments
    });
    console.log("✅ Email notification sent to admin:", recipient);

    // Send copy to user
    if (userEmail) {
      await mailTransporter.sendMail({
        from: `"ريفانس المالية" <${sender}>`,
        to: userEmail,
        subject: `تأكيد استلام طلبك - ${data.requestId || ''}`,
        html: `
          <div dir="rtl" style="font-family: sans-serif;">
            <h2>تم استلام طلبك بنجاح</h2>
            <p>عزيزي العميل، نشكرك على ثقتك في ريفانس المالية.</p>
            <p>لقد تم استلام طلبك رقم <strong>${data.requestId || ''}</strong> وهو الآن قيد المراجعة.</p>
            <p>يمكنك متابعة حالة الطلب من خلال لوحة التحكم الخاصة بك.</p>
            <hr />
            ${htmlContent}
          </div>
        `,
        attachments: emailAttachments
      });
      console.log("✅ Confirmation email sent to user:", userEmail);
    }
  } catch (error: any) {
    console.error("❌ Failed to send email notification:", error.message);
  }
}

async function startServer() {
  await initDb();
  
  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json({ limit: '10mb' }));

  // Auth Routes
  app.get("/api/auth/check-user/:nationalId", async (req, res) => {
    try {
      const user = await db.get("SELECT * FROM users WHERE national_id = ?", [req.params.nationalId]);
      res.json({ exists: !!user });
    } catch (error) {
      res.status(500).json({ message: "Error checking user" });
    }
  });

  app.post("/api/auth/otp-login", async (req, res) => {
    try {
      const { nationalId, mobile, fullName, isRegistration } = req.body;
      
      let user = await db.get("SELECT * FROM users WHERE national_id = ?", [nationalId]);
      
      if (isRegistration) {
        if (user) return res.status(400).json({ message: "هذا المستخدم مسجل مسبقاً" });
        
        const userId = Date.now().toString();
        await db.run(
          "INSERT INTO users (id, email, name, national_id, mobile, role, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
          [userId, `${nationalId}@rifans.sa`, fullName || '', nationalId, mobile, 'user', new Date().toISOString()]
        );
        user = await db.get("SELECT * FROM users WHERE id = ?", [userId]);
      } else {
        if (!user) return res.status(400).json({ message: "لا يوجد حساب بهذا الرقم، يرجى التسجيل أولاً" });
      }

      const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET);
      res.json({ token, user: { id: user.id, email: user.email, name: user.name, role: user.role, nationalId: user.national_id, mobile: user.mobile } });
    } catch (error) {
      console.error("OTP Login Error:", error);
      res.status(500).json({ message: "Error during OTP login" });
    }
  });

  app.post("/api/auth/signup", async (req, res) => {
    try {
      const { email, password, name } = req.body;
      const existing = await db.get("SELECT * FROM users WHERE email = ?", [email]);
      if (existing) return res.status(400).json({ message: "البريد الإلكتروني مسجل مسبقاً" });

      const hashedPassword = await bcrypt.hash(password, 10);
      const userId = Date.now().toString();
      await db.run(
        "INSERT INTO users (id, email, password, name, created_at) VALUES (?, ?, ?, ?, ?)",
        [userId, email, hashedPassword, name, new Date().toISOString()]
      );

      const token = jwt.sign({ id: userId, email, role: 'user' }, JWT_SECRET);
      res.json({ token, user: { id: userId, email, name, role: 'user' } });
    } catch (error) {
      res.status(500).json({ message: "Error during signup" });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const { email, password } = req.body;
      const user = await db.get("SELECT * FROM users WHERE email = ?", [email]);
      if (!user) return res.status(400).json({ message: "بيانات الدخول غير صحيحة" });

      const valid = await bcrypt.compare(password, user.password);
      if (!valid) return res.status(400).json({ message: "بيانات الدخول غير صحيحة" });

      const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET);
      res.json({ token, user: { id: user.id, email: user.email, name: user.name, role: user.role } });
    } catch (error) {
      res.status(500).json({ message: "Error during login" });
    }
  });

  app.get("/api/auth/me", authenticateToken, async (req: any, res) => {
    try {
      const user = await db.get("SELECT id, email, name, role, national_id as nationalId, mobile FROM users WHERE id = ?", [req.user.id]);
      res.json(user);
    } catch (error) {
      res.status(500).json({ message: "Error fetching user" });
    }
  });

  // Helper to format Saudi mobile numbers to E.164
  const formatSaudiNumber = (mobile: string) => {
    if (!mobile) return '';
    const clean = mobile.replace(/\D/g, '');
    if (clean.startsWith('966') && clean.length === 12) {
      return '+' + clean;
    }
    if (clean.startsWith('05') && clean.length === 10) {
      return '+966' + clean.substring(1);
    }
    if (clean.startsWith('5') && clean.length === 9) {
      return '+966' + clean;
    }
    return clean;
  };

  // Twilio OTP Routes
  app.post("/api/auth/send-otp", async (req, res) => {
    try {
      const { mobile } = req.body;
      if (!mobile) return res.status(400).json({ message: "رقم الجوال مطلوب" });

      const formattedMobile = formatSaudiNumber(mobile);
      console.log(`[OTP] Attempting to send to: ${formattedMobile} (Original: ${mobile})`);

      // If Twilio is configured, try to use it.
      if (twilioClient && TWILIO_VERIFY_SERVICE_SID) {
        try {
          await twilioClient.verify.v2.services(TWILIO_VERIFY_SERVICE_SID)
            .verifications
            .create({ to: formattedMobile, channel: 'sms' });
          
          return res.json({ success: true, mock: false });
        } catch (twilioErr: any) {
          console.error("Twilio Service Error (Falling back to mock):", twilioErr.message);
          // Fallback to mock if Twilio fails (e.g. invalid number format or credentials)
        }
      }
      
      // Mock / Fallback behavior
      console.log(`[OTP] Using default 1463 for ${mobile}`);
      res.json({ 
        success: true, 
        mock: true, 
        code: "1463"
      });
    } catch (error: any) {
      console.error("General Send OTP Error:", error);
      res.status(500).json({ message: "حدث خطأ في النظام. يرجى المحاولة لاحقاً أو التواصل مع الدعم الفني عبر واتساب." });
    }
  });

  app.post("/api/auth/verify-otp", async (req, res) => {
    try {
      const { mobile, code } = req.body;
      if (!mobile || !code) return res.status(400).json({ message: "البيانات ناقصة" });

      const formattedMobile = formatSaudiNumber(mobile);

      // ALWAYS accept 1463 as a default/fallback code
      if (code === "1463") {
        return res.json({ success: true, mock: true });
      }

      if (twilioClient && TWILIO_VERIFY_SERVICE_SID) {
        const verification = await twilioClient.verify.v2.services(TWILIO_VERIFY_SERVICE_SID)
          .verificationChecks
          .create({ to: formattedMobile, code: code });
        
        if (verification.status === 'approved') {
          res.json({ success: true, mock: false });
        } else {
          res.status(400).json({ message: "رمز التحقق غير صحيح" });
        }
      } else {
        res.status(400).json({ message: "رمز التحقق غير صحيح (الرمز الافتراضي هو 1463)" });
      }
    } catch (error: any) {
      console.error("Twilio Verify OTP Error:", error);
      res.status(500).json({ message: "حدث خطأ أثناء التحقق من الرمز" });
    }
  });

  // API Routes
  app.post("/api/submit-request", async (req, res) => {
    try {
      const data = req.body;
      const authHeader = req.headers['authorization'];
      const token = authHeader && authHeader.split(' ')[1];
      let userId = null;

      if (token) {
        try {
          const decoded: any = jwt.verify(token, JWT_SECRET);
          userId = decoded.id;
          
          // Fetch user details to enrich the data for email
          const userRow = await db.get("SELECT email, name, national_id, mobile FROM users WHERE id = ?", [userId]);
          if (userRow) {
            data.userEmail = userRow.email;
            data.userName = userRow.name;
            data.userNationalId = userRow.national_id;
            data.userMobile = userRow.mobile;
          }
        } catch (e) {}
      }

      const type = data.type || "waive_request";
      const submissionId = Date.now().toString();
      
      await db.run(
        "INSERT INTO submissions (id, user_id, timestamp, type, data) VALUES (?, ?, ?, ?, ?)",
        [submissionId, userId, new Date().toISOString(), type, JSON.stringify(data)]
      );
      
      sendEmailNotification(data).catch(err => console.error("Email error:", err));
      
      res.status(201).json({ success: true, submissionId });
    } catch (error) {
      res.status(500).json({ success: false });
    }
  });

  app.get("/api/my-submissions", authenticateToken, async (req: any, res) => {
    try {
      const rows = await db.all("SELECT * FROM submissions WHERE user_id = ? ORDER BY timestamp DESC", [req.user.id]);
      res.json(rows.map((r: any) => ({ ...r, data: JSON.parse(r.data) })));
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch submissions" });
    }
  });

  app.get("/api/submissions/:id", authenticateToken, async (req: any, res) => {
    try {
      const row = await db.get(`
        SELECT s.*, c.signature_data, c.signed_at 
        FROM submissions s 
        LEFT JOIN contracts c ON s.id = c.submission_id
        WHERE s.id = ? AND s.user_id = ?
      `, [req.params.id, req.user.id]);
      
      if (!row) return res.status(404).json({ message: "Submission not found" });
      res.json({ ...row, data: JSON.parse(row.data) });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch submission" });
    }
  });

  app.get("/api/admin/submissions", authenticateToken, async (req: any, res) => {
    try {
      if (req.user.role !== 'admin') return res.status(403).json({ message: "Access denied" });
      const rows = await db.all(`
        SELECT s.*, u.name as user_name, u.email as user_email 
        FROM submissions s 
        LEFT JOIN users u ON s.user_id = u.id 
        ORDER BY s.timestamp DESC
      `);
      res.json(rows.map((r: any) => ({ ...r, data: JSON.parse(r.data) })));
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch submissions" });
    }
  });

  app.get("/api/admin/users", authenticateToken, async (req: any, res) => {
    try {
      if (req.user.role !== 'admin') return res.status(403).json({ message: "Access denied" });
      const rows = await db.all(`
        SELECT id, email, name, role, created_at 
        FROM users 
        WHERE role != 'admin'
        ORDER BY created_at DESC
      `);
      res.json(rows);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch users" });
    }
  });

  app.patch("/api/admin/submissions/:id/status", authenticateToken, async (req: any, res) => {
    try {
      if (req.user.role !== 'admin') return res.status(403).json({ message: "Access denied" });
      const { status } = req.body;
      
      // Get submission info for notification
      const submission = await db.get("SELECT * FROM submissions WHERE id = ?", [req.params.id]);
      if (!submission) return res.status(404).json({ message: "Submission not found" });

      await db.run("UPDATE submissions SET status = ? WHERE id = ?", [status, req.params.id]);

      // Create notification for the user
      if (submission.user_id) {
        const statusLabels: Record<string, string> = {
          pending: 'جديد',
          processing: 'تحت الإجراء',
          executing: 'قيد التنفيذ',
          completed: 'مكتمل',
          rejected: 'مرفوض'
        };
        const typeLabel = submission.type === 'waive_request' ? 'طلب الإعفاء' : 'طلب الاستشارة';
        
        await db.run(
          "INSERT INTO notifications (id, user_id, submission_id, title, message, type, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
          [
            Date.now().toString(),
            submission.user_id,
            req.params.id,
            "تحديث حالة الطلب",
            `تم تحديث حالة ${typeLabel} الخاص بك إلى: ${statusLabels[status] || status}`,
            "status_update",
            new Date().toISOString()
          ]
        );
      }

      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to update status" });
    }
  });

  // Notifications API
  app.get("/api/notifications", authenticateToken, async (req: any, res) => {
    try {
      const rows = await db.all(
        "SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50",
        [req.user.id]
      );
      res.json(rows);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch notifications" });
    }
  });

  app.patch("/api/notifications/:id/read", authenticateToken, async (req: any, res) => {
    try {
      await db.run(
        "UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?",
        [req.params.id, req.user.id]
      );
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to mark notification as read" });
    }
  });

  app.patch("/api/notifications/read-all", authenticateToken, async (req: any, res) => {
    try {
      await db.run(
        "UPDATE notifications SET is_read = 1 WHERE user_id = ?",
        [req.user.id]
      );
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to mark all notifications as read" });
    }
  });

  app.post("/api/admin/send-reminder", authenticateToken, async (req: any, res) => {
    try {
      if (req.user.role !== 'admin') return res.status(403).json({ message: "Access denied" });
      const { user_id, submission_id } = req.body;
      
      await db.run(
        "INSERT INTO notifications (id, user_id, submission_id, title, message, type, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [
          Date.now().toString(),
          user_id,
          submission_id,
          "توقيع العقد الإلكتروني",
          "عزيزي العميل، تم إصدار عقد تقديم الخدمات الخاص بك. يرجى مراجعته والتوقيع عليه إلكترونياً لاستكمال الإجراءات.",
          "contract_signature",
          new Date().toISOString()
        ]
      );
      
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to send contract request" });
    }
  });

  app.post("/api/submit-signature", authenticateToken, async (req: any, res) => {
    try {
      const { submission_id, signature_data } = req.body;
      const user_id = req.user.id;

      await db.run(
        "INSERT INTO contracts (id, submission_id, user_id, signature_data, signed_at) VALUES (?, ?, ?, ?, ?)",
        [
          Date.now().toString(),
          submission_id,
          user_id,
          signature_data,
          new Date().toISOString()
        ]
      );

      // Create a notification for admin
      await db.run(
        "INSERT INTO notifications (id, user_id, title, message, type, created_at) VALUES (?, ?, ?, ?, ?, ?)",
        [
          (Date.now() + 1).toString(),
          'admin_id_placeholder', // In a real app, you'd notify all admins or a specific one
          "تم توقيع عقد جديد",
          `قام العميل بتوقيع العقد الخاص بالطلب رقم ${submission_id}`,
          "system",
          new Date().toISOString()
        ]
      );

      res.json({ success: true });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Failed to save signature" });
    }
  });

  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Serve static files in production
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch(err => {
  console.error("Fatal Server Start Error:", err);
  process.exit(1);
});
