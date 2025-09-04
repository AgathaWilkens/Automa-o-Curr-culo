import { type NextRequest, NextResponse } from "next/server"
import nodemailer from "nodemailer"

export async function POST(request: NextRequest) {
  try {
    const {
      senderName,
      senderEmail,
      senderPhone,
      appPassword,
      companies,
      resumeBase64,
      resumeFilename,
      messageTemplate,
    } = await request.json()

    if (!senderEmail.includes("@gmail.com")) {
      return NextResponse.json(
        {
          success: false,
          error: "Por favor, use um email do Gmail (@gmail.com)",
        },
        { status: 400 },
      )
    }

    if (!appPassword || appPassword.length < 16) {
      return NextResponse.json(
        {
          success: false,
          error: "Senha de app inválida. Deve ter 16 caracteres (formato: xxxx xxxx xxxx xxxx)",
        },
        { status: 400 },
      )
    }

    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: senderEmail,
        pass: appPassword,
      },
    })

    try {
      await transporter.verify()
      console.log("[v0] Conexão com Gmail verificada com sucesso")
    } catch (verifyError) {
      console.error("[v0] Erro na verificação do Gmail:", verifyError)
      return NextResponse.json(
        {
          success: false,
          error:
            "Falha na autenticação do Gmail. Verifique se:\n1. O email está correto\n2. A senha de app está correta (16 caracteres)\n3. A verificação em 2 etapas está ativada\n4. A senha de app foi gerada recentemente",
        },
        { status: 401 },
      )
    }

    const results = []

    for (const company of companies) {
      try {
        const personalizedMessage = messageTemplate
          .replace(/\[SEU NOME\]/g, senderName)
          .replace(/\[NOME DA EMPRESA\]/g, company.name || "Empresa")
          .replace(/\[SEU TELEFONE\]/g, senderPhone)
          .replace(/\[SEU EMAIL\]/g, senderEmail)

        const mailOptions = {
          from: `${senderName} <${senderEmail}>`,
          to: company.email,
          subject: `Candidatura para vaga - ${senderName}`,
          html: `
            <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
              ${personalizedMessage.replace(/\n/g, "<br>")}
              
              <br><br>
              <div style="margin-top: 20px; padding-top: 20px; border-top: 1px solid #eee; font-size: 12px; color: #666;">
                <strong>Dados para contato:</strong><br>
                Nome: ${senderName}<br>
                Email: ${senderEmail}<br>
                Telefone: ${senderPhone}
              </div>
            </div>
          `,
          attachments: resumeBase64
            ? [
                {
                  filename: resumeFilename || "curriculo.pdf",
                  content: resumeBase64.split(",")[1], // Remove data:application/pdf;base64,
                  encoding: "base64",
                },
              ]
            : [],
        }

        await transporter.sendMail(mailOptions)

        results.push({
          email: company.email,
          company: company.name,
          status: "success",
          message: "Email enviado com sucesso",
        })

        console.log(`[v0] Email enviado com sucesso para: ${company.email}`)

        await new Promise((resolve) => setTimeout(resolve, 3000))
      } catch (error) {
        console.error(`[v0] Erro ao enviar para ${company.email}:`, error)

        let errorMessage = "Erro desconhecido"
        if (error instanceof Error) {
          if (error.message.includes("535")) {
            errorMessage =
              "Login inválido: 535-5.7.8 Nome de usuário e senha não aceitos. Para mais informações, acesse 535 5.7.8 https://support.google.com/mail/? p=BadCredentials"
          } else if (error.message.includes("550")) {
            errorMessage = "Email rejeitado pelo destinatário"
          } else if (error.message.includes("timeout")) {
            errorMessage = "Timeout na conexão"
          } else {
            errorMessage = error.message
          }
        }

        results.push({
          email: company.email,
          company: company.name,
          status: "error",
          message: errorMessage,
        })
      }
    }

    return NextResponse.json({
      success: true,
      results,
      totalSent: results.filter((r) => r.status === "success").length,
      totalFailed: results.filter((r) => r.status === "error").length,
    })
  } catch (error) {
    console.error("[v0] Erro geral ao enviar emails:", error)
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Erro desconhecido",
      },
      { status: 500 },
    )
  }
}
