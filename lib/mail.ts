import nodemailer from "nodemailer";

function getTransporter() {
  return nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });
}

function getFromAddress(): string {
  return process.env.EMAIL_FROM || `TIBURONAZO <${process.env.EMAIL_USER || "no-reply@tiburonazo.pe"}>`;
}

export function getCompanyEmail(): string {
  return (process.env.COMPANY_EMAIL || process.env.EMAIL_USER || "").trim();
}

function getBaseUrl(): string {
  return (process.env.NEXTAUTH_URL || "http://localhost:3000").replace(/\/+$/, "");
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function sendPasswordResetEmail(to: string, code: string) {
  const transporter = getTransporter();
  await transporter.sendMail({
    from: getFromAddress(),
    to,
    subject: "Código de recuperación de contraseña - TIBURONAZO",
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
        <h2 style="color: #11ABC4; text-align: center; margin-top: 0;">TIBURONAZO</h2>
        <p style="color: #334155;">Has solicitado restablecer tu contraseña. Utiliza el siguiente código para continuar con el proceso:</p>
        <div style="background-color: #f1f5f9; padding: 20px; text-align: center; font-size: 32px; font-weight: bold; letter-spacing: 6px; color: #0f172a; margin: 20px 0; border-radius: 8px;">
          ${escapeHtml(code)}
        </div>
        <p style="color: #64748b; font-size: 13px;">Este código expirará en 10 minutos.</p>
        <p style="color: #64748b; font-size: 13px;">Si no solicitaste este cambio, puedes ignorar este mensaje.</p>
      </div>
    `,
  });
}

export interface WholesaleRequestMailData {
  fullName: string;
  email: string;
  phone: string;
  document: string;
  businessName?: string | null;
  city?: string | null;
  message?: string | null;
}

export async function sendWholesaleRequestToCompany(data: WholesaleRequestMailData) {
  const companyEmail = getCompanyEmail();
  if (!companyEmail) {
    throw new Error("No se configuró COMPANY_EMAIL ni EMAIL_USER para recibir solicitudes mayoristas.");
  }

  const adminUsersUrl = `${getBaseUrl()}/admin/users/solicitudes`;
  const transporter = getTransporter();

  await transporter.sendMail({
    from: getFromAddress(),
    to: companyEmail,
    replyTo: data.email,
    subject: `Nueva solicitud de Socio Mayorista - ${data.fullName} | TIBURONAZO`,
    html: `
      <div style="font-family: sans-serif; max-width: 640px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; color: #1e293b;">
        <div style="text-align: center; border-bottom: 1px solid #e2e8f0; padding-bottom: 16px; margin-bottom: 20px;">
          <h2 style="color: #11ABC4; margin: 0;">TIBURONAZO</h2>
          <p style="margin: 6px 0 0; color: #475569; font-size: 14px;">Solicitud de Registro como Cliente Mayorista (Socio Distribuidor)</p>
        </div>

        <p style="font-size: 14px; line-height: 1.6;">
          Se ha recibido una nueva solicitud para integrarse como <strong>Cliente Mayorista / Socio de la marca</strong> bajo la modalidad de contrato de distribución (pago al vender los productos adquiridos al por mayor).
        </p>

        <table style="width: 100%; border-collapse: collapse; margin: 20px 0; font-size: 14px;">
          <tr>
            <td style="padding: 10px; background: #f8fafc; border: 1px solid #e2e8f0; font-weight: bold; width: 38%;">Solicitante</td>
            <td style="padding: 10px; border: 1px solid #e2e8f0;">${escapeHtml(data.fullName)}</td>
          </tr>
          <tr>
            <td style="padding: 10px; background: #f8fafc; border: 1px solid #e2e8f0; font-weight: bold;">Correo electrónico</td>
            <td style="padding: 10px; border: 1px solid #e2e8f0;">${escapeHtml(data.email)}</td>
          </tr>
          <tr>
            <td style="padding: 10px; background: #f8fafc; border: 1px solid #e2e8f0; font-weight: bold;">DNI / RUC</td>
            <td style="padding: 10px; border: 1px solid #e2e8f0;">${escapeHtml(data.document)}</td>
          </tr>
          <tr>
            <td style="padding: 10px; background: #f8fafc; border: 1px solid #e2e8f0; font-weight: bold;">Teléfono / WhatsApp</td>
            <td style="padding: 10px; border: 1px solid #e2e8f0;">${escapeHtml(data.phone)}</td>
          </tr>
          ${
            data.businessName
              ? `<tr>
                  <td style="padding: 10px; background: #f8fafc; border: 1px solid #e2e8f0; font-weight: bold;">Empresa / Negocio</td>
                  <td style="padding: 10px; border: 1px solid #e2e8f0;">${escapeHtml(data.businessName)}</td>
                </tr>`
              : ""
          }
          ${
            data.city
              ? `<tr>
                  <td style="padding: 10px; background: #f8fafc; border: 1px solid #e2e8f0; font-weight: bold;">Ciudad</td>
                  <td style="padding: 10px; border: 1px solid #e2e8f0;">${escapeHtml(data.city)}</td>
                </tr>`
              : ""
          }
          ${
            data.message
              ? `<tr>
                  <td style="padding: 10px; background: #f8fafc; border: 1px solid #e2e8f0; font-weight: bold;">Mensaje</td>
                  <td style="padding: 10px; border: 1px solid #e2e8f0;">${escapeHtml(data.message)}</td>
                </tr>`
              : ""
          }
        </table>

        <p style="font-size: 13px; color: #475569;">
          La cuenta permanece <strong>deshabilitada</strong> hasta que un Administrador la apruebe y habilite desde el panel administrativo.
        </p>

        <div style="text-align: center; margin: 24px 0 8px;">
          <a href="${adminUsersUrl}" style="display: inline-block; background-color: #11ABC4; color: #ffffff; text-decoration: none; font-weight: bold; padding: 12px 24px; border-radius: 8px; font-size: 14px;">
            Revisar y habilitar en el Panel Admin
          </a>
        </div>
      </div>
    `,
  });
}

export async function sendWholesaleRequestConfirmation(data: { fullName: string; email: string }) {
  const transporter = getTransporter();
  const companyEmail = getCompanyEmail();
  await transporter.sendMail({
    from: getFromAddress(),
    to: data.email,
    subject: "Recibimos tu solicitud de Socio Mayorista - TIBURONAZO",
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; color: #1e293b;">
        <h2 style="color: #11ABC4; text-align: center; margin-top: 0;">TIBURONAZO</h2>
        <p>Hola <strong>${escapeHtml(data.fullName)}</strong>,</p>
        <p style="line-height: 1.6;">
          Hemos recibido correctamente tu solicitud para ser <strong>Cliente Mayorista (Socio de la marca)</strong> bajo contrato de distribución.
        </p>
        <p style="line-height: 1.6;">
          Nuestro administrador revisará tus datos y te enviaremos un correo lo más pronto posible confirmando la habilitación de tu cuenta mayorista.
        </p>
        ${
          companyEmail
            ? `<p style="line-height: 1.6; background: #f8fafc; padding: 12px 14px; border-radius: 8px; border: 1px solid #e2e8f0; font-size: 13px;">
                Si no recibes nuestro correo o deseas confirmar la creación de tu usuario, puedes solicitar más información escribiendo a:
                <a href="mailto:${escapeHtml(companyEmail)}" style="color: #0d9488; font-weight: bold;">${escapeHtml(companyEmail)}</a>
              </p>`
            : ""
        }
        <p style="color: #64748b; font-size: 13px; margin-top: 24px;">Gracias por confiar en Tiburonazo.</p>
      </div>
    `,
  });
}

export async function sendWholesaleApprovedEmail(data: { fullName: string; email: string }) {
  const loginUrl = `${getBaseUrl()}/login`;
  const transporter = getTransporter();
  await transporter.sendMail({
    from: getFromAddress(),
    to: data.email,
    subject: "¡Tu cuenta de Socio Mayorista ha sido habilitada! - TIBURONAZO",
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; color: #1e293b;">
        <h2 style="color: #11ABC4; text-align: center; margin-top: 0;">TIBURONAZO</h2>
        <p>¡Hola <strong>${escapeHtml(data.fullName)}</strong>!</p>
        <p style="line-height: 1.6;">
          Nos alegra informarte que el administrador ha <strong>aprobado y habilitado</strong> tu cuenta como <strong>Cliente Mayorista (Socio Distribuidor)</strong>.
        </p>
        <p style="line-height: 1.6;">
          Ya puedes iniciar sesión con tu cuenta de Google en la tienda para acceder a tus precios y beneficios de socio mayorista.
        </p>
        <div style="text-align: center; margin: 24px 0;">
          <a href="${loginUrl}" style="display: inline-block; background-color: #11ABC4; color: #ffffff; text-decoration: none; font-weight: bold; padding: 12px 24px; border-radius: 8px; font-size: 14px;">
            Iniciar sesión en Tiburonazo
          </a>
        </div>
      </div>
    `,
  });
}

export async function sendWholesaleRejectedEmail(data: { fullName: string; email: string; reason?: string }) {
  const transporter = getTransporter();
  await transporter.sendMail({
    from: getFromAddress(),
    to: data.email,
    subject: "Actualización sobre tu solicitud de Socio Mayorista - TIBURONAZO",
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; color: #1e293b;">
        <h2 style="color: #11ABC4; text-align: center; margin-top: 0;">TIBURONAZO</h2>
        <p>Hola <strong>${escapeHtml(data.fullName)}</strong>,</p>
        <p style="line-height: 1.6;">
          Lamentamos informarte que en esta ocasión tu solicitud para ser <strong>Cliente Mayorista</strong> no pudo ser aprobada.
        </p>
        ${
          data.reason
            ? `<p style="background: #f8fafc; padding: 12px; border-radius: 8px; border: 1px solid #e2e8f0; font-size: 14px;"><strong>Observación:</strong> ${escapeHtml(data.reason)}</p>`
            : ""
        }
        <p style="line-height: 1.6; color: #475569; font-size: 13px;">
          Si deseas más información o actualizar tus datos para volver a postular, contáctanos directamente.
        </p>
      </div>
    `,
  });
}
