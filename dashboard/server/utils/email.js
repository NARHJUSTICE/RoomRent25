const nodemailer = require('nodemailer');

// Email verification disabled - keeps original behavior
const sendVerificationEmail = async (email, verificationToken) => {
  console.log('📧 sendVerificationEmail called but email sending is disabled. Skipping for:', email);
  return true;
};

// Create transporter for emails
const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST || 'smtp.gmail.com',
  port: process.env.EMAIL_PORT || 587,
  secure: process.env.EMAIL_SECURE === 'true',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

// Send password reset email
const sendPasswordResetEmail = async (to, resetUrl) => {
  console.log('📧 [PASSWORD RESET] Preparing to send email to:', to);
  
  const mailOptions = {
    from: process.env.EMAIL_FROM || 'noreply@renteasy.com',
    to,
    subject: 'Password Reset Request - RentEasy',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>
          body {
            font-family: Arial, sans-serif;
            line-height: 1.6;
            color: #333;
            margin: 0;
            padding: 0;
          }
          .container {
            max-width: 600px;
            margin: 0 auto;
            padding: 20px;
            background-color: #f9f9f9;
          }
          .header {
            background-color: #4F46E5;
            color: white;
            padding: 30px;
            text-align: center;
            border-radius: 10px 10px 0 0;
          }
          .header h1 {
            margin: 0;
            font-size: 28px;
          }
          .content {
            background-color: white;
            padding: 40px 30px;
            border-radius: 0 0 10px 10px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
          }
          .button {
            display: inline-block;
            background-color: #4F46E5;
            color: white;
            padding: 14px 30px;
            text-decoration: none;
            border-radius: 8px;
            font-weight: bold;
            margin: 20px 0;
            font-size: 16px;
          }
          .button:hover {
            background-color: #4338CA;
          }
          .footer {
            text-align: center;
            margin-top: 30px;
            color: #666;
            font-size: 12px;
          }
          .note {
            background-color: #f0f9ff;
            border-left: 4px solid #4F46E5;
            padding: 15px;
            margin: 20px 0;
            font-size: 14px;
          }
          .link {
            word-break: break-all;
            color: #4F46E5;
            font-size: 14px;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>RentEasy</h1>
          </div>
          <div class="content">
            <h2 style="margin-top: 0;">Password Reset Request</h2>
            <p>Hello,</p>
            <p>We received a request to reset the password for your RentEasy account. Click the button below to create a new password:</p>
            
            <div style="text-align: center;">
              <a href="${resetUrl}" class="button">Reset Password</a>
            </div>
            
            <div class="note">
              <strong>⚠️ This link will expire in 1 hour</strong>
            </div>
            
            <p>If the button doesn't work, copy and paste this link into your browser:</p>
            <p class="link">${resetUrl}</p>
            
            <p style="margin-top: 30px;">If you didn't request a password reset, you can safely ignore this email. Your password will remain unchanged.</p>
            
            <hr style="border: none; border-top: 1px solid #eaeaea; margin: 30px 0;">
            
            <p style="color: #666; font-size: 14px;">
              For security reasons, never share this link with anyone. Our team will never ask for your password.
            </p>
          </div>
          <div class="footer">
            <p>© ${new Date().getFullYear()} RentEasy. All rights reserved.</p>
            <p>This is an automated message, please do not reply to this email.</p>
          </div>
        </div>
      </body>
      </html>
    `,
    text: `
      Password Reset Request - RentEasy
      
      Hello,
      
      We received a request to reset the password for your RentEasy account.
      
      Click the link below to create a new password (expires in 1 hour):
      ${resetUrl}
      
      If you didn't request this, please ignore this email.
      
      © ${new Date().getFullYear()} RentEasy
    `
  };

  try {
    console.log('📧 [PASSWORD RESET] Sending email...');
    const info = await transporter.sendMail(mailOptions);
    console.log('✅ [PASSWORD RESET] Email sent successfully. Message ID:', info.messageId);
    
    if (process.env.NODE_ENV === 'development') {
      console.log('📧 [PASSWORD RESET] Preview URL:', nodemailer.getTestMessageUrl(info));
    }
    
    return info;
  } catch (error) {
    console.error('❌ [PASSWORD RESET] Error sending email:', error);
    throw error;
  }
};

// ========== NEW SUBSCRIPTION EMAIL FUNCTIONS ==========

// Send payment confirmation email
const sendPaymentConfirmationEmail = async (to, userDetails, paymentDetails) => {
  console.log('📧 [PAYMENT CONFIRMATION] Preparing to send email to:', to);
  
  const mailOptions = {
    from: process.env.EMAIL_FROM || 'billing@renteasy.com',
    to,
    subject: 'Payment Confirmation - RentEasy Subscription',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>
          body {
            font-family: Arial, sans-serif;
            line-height: 1.6;
            color: #333;
            margin: 0;
            padding: 0;
          }
          .container {
            max-width: 600px;
            margin: 0 auto;
            padding: 20px;
            background-color: #f9f9f9;
          }
          .header {
            background-color: #10B981;
            color: white;
            padding: 30px;
            text-align: center;
            border-radius: 10px 10px 0 0;
          }
          .header h1 {
            margin: 0;
            font-size: 28px;
          }
          .content {
            background-color: white;
            padding: 40px 30px;
            border-radius: 0 0 10px 10px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
          }
          .success-icon {
            text-align: center;
            margin-bottom: 20px;
          }
          .success-icon span {
            font-size: 48px;
            background: #10B981;
            color: white;
            width: 80px;
            height: 80px;
            line-height: 80px;
            border-radius: 50%;
            display: inline-block;
          }
          .details-box {
            background-color: #f9f9f9;
            border-left: 4px solid #10B981;
            padding: 20px;
            margin: 20px 0;
            border-radius: 8px;
          }
          .detail-row {
            display: flex;
            justify-content: space-between;
            padding: 10px 0;
            border-bottom: 1px solid #eaeaea;
          }
          .detail-row:last-child {
            border-bottom: none;
          }
          .detail-label {
            font-weight: bold;
            color: #666;
          }
          .detail-value {
            color: #333;
          }
          .amount {
            font-size: 24px;
            color: #10B981;
            font-weight: bold;
          }
          .button {
            display: inline-block;
            background-color: #10B981;
            color: white;
            padding: 12px 25px;
            text-decoration: none;
            border-radius: 8px;
            font-weight: bold;
            margin: 20px 0;
          }
          .footer {
            text-align: center;
            margin-top: 30px;
            color: #666;
            font-size: 12px;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>RentEasy</h1>
          </div>
          <div class="content">
            <div class="success-icon">
              <span>✓</span>
            </div>
            
            <h2 style="text-align: center; color: #10B981; margin-bottom: 30px;">Payment Successful!</h2>
            
            <p style="font-size: 16px;">Hello <strong>${userDetails.name}</strong>,</p>
            
            <p>Thank you for your payment. Your RentEasy subscription has been successfully activated.</p>
            
            <div class="details-box">
              <h3 style="margin-top: 0; color: #333;">Payment Details</h3>
              
              <div class="detail-row">
                <span class="detail-label">Transaction ID:</span>
                <span class="detail-value">${paymentDetails.transactionId}</span>
              </div>
              
              <div class="detail-row">
                <span class="detail-label">Date:</span>
                <span class="detail-value">${new Date(paymentDetails.date).toLocaleDateString()}</span>
              </div>
              
              <div class="detail-row">
                <span class="detail-label">Subscription Type:</span>
                <span class="detail-value">${paymentDetails.type}</span>
              </div>
              
              <div class="detail-row">
                <span class="detail-label">Amount:</span>
                <span class="detail-value amount">$${paymentDetails.amount.toFixed(2)}</span>
              </div>
              
              <div class="detail-row">
                <span class="detail-label">Valid Period:</span>
                <span class="detail-value">${new Date(paymentDetails.period.start).toLocaleDateString()} - ${new Date(paymentDetails.period.end).toLocaleDateString()}</span>
              </div>
            </div>
            
            <p>You can now access all features of RentEasy including:</p>
            <ul style="margin-bottom: 20px;">
              <li>Browse and search properties</li>
              <li>Contact property owners</li>
              <li>Submit applications</li>
              ${userDetails.role === 'landlord' ? '<li>List and manage properties</li>' : ''}
            </ul>
            
            <div style="text-align: center;">
              <a href="${process.env.FRONTEND_URL || 'http://localhost:5173'}/dashboard" class="button">Go to Dashboard</a>
            </div>
            
            <p style="margin-top: 20px; font-size: 14px; color: #666;">
              A detailed receipt has been attached to this email for your records.
            </p>
            
            <hr style="border: none; border-top: 1px solid #eaeaea; margin: 30px 0;">
            
            <p style="color: #666; font-size: 14px;">
              If you have any questions, please contact our support team.
            </p>
          </div>
          <div class="footer">
            <p>© ${new Date().getFullYear()} RentEasy. All rights reserved.</p>
            <p>This is an automated message, please do not reply to this email.</p>
          </div>
        </div>
      </body>
      </html>
    `,
    text: `
      Payment Confirmation - RentEasy Subscription
      
      Hello ${userDetails.name},
      
      Thank you for your payment. Your RentEasy subscription has been successfully activated.
      
      PAYMENT DETAILS:
      Transaction ID: ${paymentDetails.transactionId}
      Date: ${new Date(paymentDetails.date).toLocaleDateString()}
      Subscription Type: ${paymentDetails.type}
      Amount: $${paymentDetails.amount.toFixed(2)}
      Valid Period: ${new Date(paymentDetails.period.start).toLocaleDateString()} - ${new Date(paymentDetails.period.end).toLocaleDateString()}
      
      You can now access all features of RentEasy including browsing properties, contacting owners, and submitting applications.
      
      Visit your dashboard: ${process.env.FRONTEND_URL || 'http://localhost:5173'}/dashboard
      
      A detailed receipt is attached to this email.
      
      If you have any questions, please contact our support team.
      
      © ${new Date().getFullYear()} RentEasy
    `
  };

  try {
    console.log('📧 [PAYMENT CONFIRMATION] Sending email...');
    const info = await transporter.sendMail(mailOptions);
    console.log('✅ [PAYMENT CONFIRMATION] Email sent successfully. Message ID:', info.messageId);
    return info;
  } catch (error) {
    console.error('❌ [PAYMENT CONFIRMATION] Error sending email:', error);
    throw error;
  }
};

// Send renewal reminder email
const sendRenewalReminderEmail = async (to, userDetails, subscriptionDetails) => {
  console.log('📧 [RENEWAL REMINDER] Preparing to send email to:', to);
  
  const mailOptions = {
    from: process.env.EMAIL_FROM || 'reminders@renteasy.com',
    to,
    subject: `Reminder: Your RentEasy Subscription Expires in ${subscriptionDetails.daysRemaining} Days`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>
          body {
            font-family: Arial, sans-serif;
            line-height: 1.6;
            color: #333;
            margin: 0;
            padding: 0;
          }
          .container {
            max-width: 600px;
            margin: 0 auto;
            padding: 20px;
            background-color: #f9f9f9;
          }
          .header {
            background-color: #F59E0B;
            color: white;
            padding: 30px;
            text-align: center;
            border-radius: 10px 10px 0 0;
          }
          .header h1 {
            margin: 0;
            font-size: 28px;
          }
          .content {
            background-color: white;
            padding: 40px 30px;
            border-radius: 0 0 10px 10px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
          }
          .warning-box {
            background-color: #FEF3C7;
            border-left: 4px solid #F59E0B;
            padding: 20px;
            margin: 20px 0;
            border-radius: 8px;
          }
          .countdown {
            text-align: center;
            font-size: 32px;
            font-weight: bold;
            color: #F59E0B;
            margin: 20px 0;
          }
          .button {
            display: inline-block;
            background-color: #F59E0B;
            color: white;
            padding: 14px 30px;
            text-decoration: none;
            border-radius: 8px;
            font-weight: bold;
            margin: 20px 0;
          }
          .button:hover {
            background-color: #D97706;
          }
          .footer {
            text-align: center;
            margin-top: 30px;
            color: #666;
            font-size: 12px;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>RentEasy</h1>
          </div>
          <div class="content">
            <h2 style="margin-top: 0; color: #333;">Subscription Renewal Reminder</h2>
            
            <p>Hello <strong>${userDetails.name}</strong>,</p>
            
            <div class="warning-box">
              <p style="margin: 0; font-size: 16px;">
                Your RentEasy subscription will expire in <strong>${subscriptionDetails.daysRemaining} days</strong>.
              </p>
            </div>
            
            <div class="countdown">
              ${subscriptionDetails.daysRemaining} Days Left
            </div>
            
            <p><strong>Expiry Date:</strong> ${new Date(subscriptionDetails.expiryDate).toLocaleDateString()}</p>
            
            <p>To continue enjoying uninterrupted access to all RentEasy features, please renew your subscription today.</p>
            
            <div style="text-align: center;">
              <a href="${process.env.FRONTEND_URL || 'http://localhost:5173'}/dashboard?tab=subscription" class="button">Renew Now</a>
            </div>
            
            <p style="margin-top: 20px;">If you have already renewed, please disregard this message.</p>
            
            <hr style="border: none; border-top: 1px solid #eaeaea; margin: 30px 0;">
            
            <p style="color: #666; font-size: 14px;">
              Thank you for choosing RentEasy!
            </p>
          </div>
          <div class="footer">
            <p>© ${new Date().getFullYear()} RentEasy. All rights reserved.</p>
            <p>This is an automated reminder, please do not reply to this email.</p>
          </div>
        </div>
      </body>
      </html>
    `,
    text: `
      Reminder: Your RentEasy Subscription Expires in ${subscriptionDetails.daysRemaining} Days
      
      Hello ${userDetails.name},
      
      Your RentEasy subscription will expire in ${subscriptionDetails.daysRemaining} days.
      
      Expiry Date: ${new Date(subscriptionDetails.expiryDate).toLocaleDateString()}
      
      To continue enjoying uninterrupted access to all RentEasy features, please renew your subscription today.
      
      Renew here: ${process.env.FRONTEND_URL || 'http://localhost:5173'}/dashboard?tab=subscription
      
      If you have already renewed, please disregard this message.
      
      Thank you for choosing RentEasy!
      
      © ${new Date().getFullYear()} RentEasy
    `
  };

  try {
    console.log('📧 [RENEWAL REMINDER] Sending email...');
    const info = await transporter.sendMail(mailOptions);
    console.log('✅ [RENEWAL REMINDER] Email sent successfully. Message ID:', info.messageId);
    return info;
  } catch (error) {
    console.error('❌ [RENEWAL REMINDER] Error sending email:', error);
    throw error;
  }
};

// Send subscription expired email
const sendSubscriptionExpiredEmail = async (to, userDetails) => {
  console.log('📧 [EXPIRED] Preparing to send email to:', to);
  
  const mailOptions = {
    from: process.env.EMAIL_FROM || 'notifications@renteasy.com',
    to,
    subject: 'Your RentEasy Subscription Has Expired',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>
          body {
            font-family: Arial, sans-serif;
            line-height: 1.6;
            color: #333;
            margin: 0;
            padding: 0;
          }
          .container {
            max-width: 600px;
            margin: 0 auto;
            padding: 20px;
            background-color: #f9f9f9;
          }
          .header {
            background-color: #EF4444;
            color: white;
            padding: 30px;
            text-align: center;
            border-radius: 10px 10px 0 0;
          }
          .header h1 {
            margin: 0;
            font-size: 28px;
          }
          .content {
            background-color: white;
            padding: 40px 30px;
            border-radius: 0 0 10px 10px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
          }
          .info-box {
            background-color: #FEE2E2;
            border-left: 4px solid #EF4444;
            padding: 20px;
            margin: 20px 0;
            border-radius: 8px;
          }
          .button {
            display: inline-block;
            background-color: #EF4444;
            color: white;
            padding: 14px 30px;
            text-decoration: none;
            border-radius: 8px;
            font-weight: bold;
            margin: 20px 0;
          }
          .button:hover {
            background-color: #DC2626;
          }
          .grace-period {
            background-color: #FEF3C7;
            border-left: 4px solid #F59E0B;
            padding: 15px;
            margin: 20px 0;
            border-radius: 8px;
          }
          .footer {
            text-align: center;
            margin-top: 30px;
            color: #666;
            font-size: 12px;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>RentEasy</h1>
          </div>
          <div class="content">
            <h2 style="margin-top: 0; color: #333;">Subscription Expired</h2>
            
            <p>Hello <strong>${userDetails.name}</strong>,</p>
            
            <div class="info-box">
              <p style="margin: 0; font-size: 16px;">
                Your RentEasy subscription has expired.
              </p>
            </div>
            
            <div class="grace-period">
              <p style="margin: 0; font-weight: bold; color: #F59E0B;">⚠️ 7-Day Grace Period Active</p>
              <p style="margin: 10px 0 0 0; font-size: 14px;">
                You have 7 days to renew your subscription without losing access to your data and applications.
              </p>
            </div>
            
            <p>To regain access to all features, please renew your subscription today.</p>
            
            <div style="text-align: center;">
              <a href="${process.env.FRONTEND_URL || 'http://localhost:5173'}/dashboard?tab=subscription" class="button">Renew Now</a>
            </div>
            
            <p style="margin-top: 20px;">If you do not renew within the grace period, your listings and applications may become inactive.</p>
            
            <hr style="border: none; border-top: 1px solid #eaeaea; margin: 30px 0;">
            
            <p style="color: #666; font-size: 14px;">
              Need help? Contact our support team.
            </p>
          </div>
          <div class="footer">
            <p>© ${new Date().getFullYear()} RentEasy. All rights reserved.</p>
            <p>This is an automated message, please do not reply to this email.</p>
          </div>
        </div>
      </body>
      </html>
    `,
    text: `
      Your RentEasy Subscription Has Expired
      
      Hello ${userDetails.name},
      
      Your RentEasy subscription has expired.
      
      ⚠️ 7-Day Grace Period Active
      You have 7 days to renew your subscription without losing access to your data and applications.
      
      To regain access to all features, please renew your subscription today:
      ${process.env.FRONTEND_URL || 'http://localhost:5173'}/dashboard?tab=subscription
      
      If you do not renew within the grace period, your listings and applications may become inactive.
      
      Need help? Contact our support team.
      
      © ${new Date().getFullYear()} RentEasy
    `
  };

  try {
    console.log('📧 [EXPIRED] Sending email...');
    const info = await transporter.sendMail(mailOptions);
    console.log('✅ [EXPIRED] Email sent successfully. Message ID:', info.messageId);
    return info;
  } catch (error) {
    console.error('❌ [EXPIRED] Error sending email:', error);
    throw error;
  }
};

// Test email configuration
const testEmailConfig = async () => {
  try {
    console.log('📧 [EMAIL] Testing email configuration...');
    await transporter.verify();
    console.log('✅ [EMAIL] Email configuration is valid');
    return true;
  } catch (error) {
    console.error('❌ [EMAIL] Email configuration invalid:', error);
    return false;
  }
};

module.exports = { 
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendPaymentConfirmationEmail,    // NEW
  sendRenewalReminderEmail,        // NEW
  sendSubscriptionExpiredEmail,     // NEW
  testEmailConfig
};