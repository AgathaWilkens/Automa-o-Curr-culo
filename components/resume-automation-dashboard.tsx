"use client"

import type React from "react"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Upload, Mail, Users, FileText, Send, Clock, CheckCircle, AlertCircle, Settings, X } from "lucide-react"
import { useToast } from "@/hooks/use-toast"

interface Company {
  id: string
  name: string
  email: string
  industry: string
}

interface EmailJob {
  id: string
  company: Company
  status: "pending" | "sent" | "failed"
  sentAt?: Date
  error?: string
}

interface SenderConfig {
  name: string
  email: string
  phone: string
  appPassword: string
}

export function ResumeAutomationDashboard() {
  const { toast } = useToast()
  const [resumeFile, setResumeFile] = useState<File | null>(null)
  const [emailList, setEmailList] = useState<string>("")
  const [senderConfig, setSenderConfig] = useState<SenderConfig>({
    name: "",
    email: "",
    phone: "",
    appPassword: "",
  })
  const [emailTemplate, setEmailTemplate] = useState(`Prezado(a) Recrutador(a),

Espero que esta mensagem o(a) encontre bem. Meu nome é [SEU NOME] e estou em busca de oportunidades na área de produção.

Tenho grande interesse em fazer parte da equipe da [NOME DA EMPRESA] e contribuir com minha dedicação e vontade de aprender. Embora seja minha primeira experiência profissional na área, estou comprometido(a) em me desenvolver e agregar valor à empresa.

Em anexo, segue meu currículo para sua análise. Fico à disposição para uma entrevista e para esclarecer qualquer dúvida.

Agradeço pela atenção e aguardo um retorno.

Atenciosamente,
[SEU NOME]
[SEU TELEFONE]
[SEU EMAIL]`)
  const [companies, setCompanies] = useState<Company[]>([])
  const [emailJobs, setEmailJobs] = useState<EmailJob[]>([])
  const [isProcessing, setIsProcessing] = useState(false)
  const [progress, setProgress] = useState(0)
  const [isDragging, setIsDragging] = useState(false)

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    processFile(file)
  }

  const handleDragOver = (event: React.DragEvent) => {
    event.preventDefault()
    setIsDragging(true)
  }

  const handleDragLeave = (event: React.DragEvent) => {
    event.preventDefault()
    setIsDragging(false)
  }

  const handleDrop = (event: React.DragEvent) => {
    event.preventDefault()
    setIsDragging(false)
    const file = event.dataTransfer.files?.[0]
    processFile(file)
  }

  const processFile = (file: File | undefined) => {
    if (file && file.type === "application/pdf") {
      if (file.size > 10 * 1024 * 1024) {
        toast({
          title: "Arquivo muito grande",
          description: "O arquivo deve ter no máximo 10MB.",
          variant: "destructive",
        })
        return
      }

      setResumeFile(file)
      toast({
        title: "Currículo carregado com sucesso!",
        description: `Arquivo ${file.name} (${(file.size / 1024 / 1024).toFixed(2)}MB) foi carregado.`,
      })
    } else {
      toast({
        title: "Erro no arquivo",
        description: "Por favor, selecione um arquivo PDF válido.",
        variant: "destructive",
      })
    }
  }

  const removeFile = () => {
    setResumeFile(null)
    toast({
      title: "Arquivo removido",
      description: "O currículo foi removido. Faça upload novamente se necessário.",
    })
  }

  const parseEmailList = () => {
    const emails = emailList
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.includes("@"))
      .map((email, index) => ({
        id: `company-${index}`,
        name: `Empresa ${index + 1}`,
        email: email,
        industry: "Produção",
      }))

    setCompanies(emails)
    toast({
      title: "Lista processada",
      description: `${emails.length} empresas foram identificadas.`,
    })
  }

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.readAsDataURL(file)
      reader.onload = () => resolve(reader.result as string)
      reader.onerror = (error) => reject(error)
    })
  }

  const startEmailCampaign = async () => {
    if (!resumeFile) {
      toast({
        title: "Erro",
        description: "Por favor, faça upload do seu currículo primeiro.",
        variant: "destructive",
      })
      return
    }

    if (companies.length === 0) {
      toast({
        title: "Erro",
        description: "Por favor, adicione empresas à lista primeiro.",
        variant: "destructive",
      })
      return
    }

    if (!senderConfig.name || !senderConfig.email || !senderConfig.phone || !senderConfig.appPassword) {
      toast({
        title: "Erro",
        description: "Por favor, preencha todas as informações pessoais e a senha de app do Gmail.",
        variant: "destructive",
      })
      return
    }

    if (!senderConfig.email.includes("@gmail.com")) {
      toast({
        title: "Erro",
        description: "Por favor, use um email do Gmail (@gmail.com).",
        variant: "destructive",
      })
      return
    }

    if (senderConfig.appPassword.length < 16) {
      toast({
        title: "Erro",
        description: "A senha de app deve ter 16 caracteres. Verifique se foi copiada corretamente.",
        variant: "destructive",
      })
      return
    }

    setIsProcessing(true)
    setProgress(0)

    try {
      const resumeBase64 = await fileToBase64(resumeFile)

      const response = await fetch("/api/send-emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          senderName: senderConfig.name,
          senderEmail: senderConfig.email,
          senderPhone: senderConfig.phone,
          appPassword: senderConfig.appPassword,
          companies,
          resumeBase64,
          resumeFilename: resumeFile.name,
          messageTemplate: emailTemplate,
        }),
      })

      const result = await response.json()

      if (result.success) {
        const jobs: EmailJob[] = result.results.map((r: any) => ({
          id: `job-${r.email}`,
          company: companies.find((c) => c.email === r.email) || {
            id: "",
            name: r.company || "Empresa",
            email: r.email,
            industry: "",
          },
          status: r.status === "success" ? "sent" : "failed",
          sentAt: r.status === "success" ? new Date() : undefined,
          error: r.status === "error" ? r.message : undefined,
        }))

        setEmailJobs(jobs)
        setProgress(100)

        toast({
          title: "Campanha concluída",
          description: `${result.totalSent} de ${result.totalSent + result.totalFailed} emails foram enviados com sucesso.`,
        })
      } else {
        throw new Error(result.error)
      }
    } catch (error) {
      console.error("[v0] Erro na campanha:", error)
      toast({
        title: "Erro na campanha",
        description:
          error instanceof Error ? error.message : "Ocorreu um erro ao enviar os emails. Verifique suas configurações.",
        variant: "destructive",
      })
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto p-6 max-w-6xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-2">Automação de Envio de Currículo</h1>
          <p className="text-muted-foreground">
            Envie seu currículo para múltiplas empresas de forma automatizada e profissional
          </p>
        </div>

        <Tabs defaultValue="setup" className="space-y-6">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="setup">Configuração</TabsTrigger>
            <TabsTrigger value="campaign">Campanha</TabsTrigger>
            <TabsTrigger value="results">Resultados</TabsTrigger>
          </TabsList>

          <TabsContent value="setup" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Settings className="h-5 w-5" />
                  Suas Informações Pessoais
                </CardTitle>
                <CardDescription>Configure suas informações pessoais que serão usadas nos emails.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="sender-name">Seu Nome Completo</Label>
                    <Input
                      id="sender-name"
                      value={senderConfig.name}
                      onChange={(e) => setSenderConfig((prev) => ({ ...prev, name: e.target.value }))}
                      placeholder="João Silva"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="sender-email">Seu Email Gmail</Label>
                    <Input
                      id="sender-email"
                      type="email"
                      value={senderConfig.email}
                      onChange={(e) => setSenderConfig((prev) => ({ ...prev, email: e.target.value }))}
                      placeholder="seuemail@gmail.com"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="sender-phone">Seu Telefone</Label>
                    <Input
                      id="sender-phone"
                      value={senderConfig.phone}
                      onChange={(e) => setSenderConfig((prev) => ({ ...prev, phone: e.target.value }))}
                      placeholder="(11) 99999-9999"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="app-password">Senha de App do Gmail</Label>
                    <Input
                      id="app-password"
                      type="password"
                      value={senderConfig.appPassword}
                      onChange={(e) => setSenderConfig((prev) => ({ ...prev, appPassword: e.target.value }))}
                      placeholder="xxxx xxxx xxxx xxxx"
                    />
                  </div>
                </div>
                <div className="mt-4 p-4 bg-blue-50 rounded-lg">
                  <h4 className="font-semibold text-blue-800 mb-2">Como configurar senha de app do Gmail:</h4>
                  <ol className="text-sm text-blue-700 space-y-1 list-decimal list-inside">
                    <li>Acesse sua conta Google e vá em "Gerenciar sua Conta Google"</li>
                    <li>Vá para "Segurança" → "Verificação em duas etapas" (ative se não estiver ativo)</li>
                    <li>Procure por "Senhas de app" e clique</li>
                    <li>Selecione "Email" e "Outro" como dispositivo</li>
                    <li>Digite "Automação Currículo" como nome e gere a senha</li>
                    <li>Use a senha de 16 caracteres gerada no campo acima (sem espaços)</li>
                  </ol>
                  <div className="mt-3 p-3 bg-yellow-50 rounded border-l-4 border-yellow-400">
                    <h5 className="font-semibold text-yellow-800 mb-1">⚠️ Se ainda der erro de autenticação:</h5>
                    <ul className="text-xs text-yellow-700 space-y-1 list-disc list-inside">
                      <li>Certifique-se que a verificação em 2 etapas está ATIVADA</li>
                      <li>Gere uma nova senha de app (as antigas podem expirar)</li>
                      <li>Cole a senha sem espaços (16 caracteres seguidos)</li>
                      <li>Aguarde alguns minutos após gerar a senha</li>
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="grid gap-6 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <FileText className="h-5 w-5" />
                    Upload do Currículo
                  </CardTitle>
                  <CardDescription>Faça upload do seu currículo em formato PDF (máx. 10MB)</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div
                      className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors cursor-pointer ${
                        isDragging
                          ? "border-primary bg-primary/5"
                          : resumeFile
                            ? "border-green-500 bg-green-50"
                            : "border-border hover:border-primary/50 hover:bg-primary/5"
                      }`}
                      onDragOver={handleDragOver}
                      onDragLeave={handleDragLeave}
                      onDrop={handleDrop}
                      onClick={() => document.getElementById("resume-upload")?.click()}
                    >
                      {resumeFile ? (
                        <div className="space-y-3">
                          <CheckCircle className="h-12 w-12 mx-auto text-green-600" />
                          <div>
                            <p className="font-semibold text-green-800">{resumeFile.name}</p>
                            <p className="text-sm text-green-600">
                              {(resumeFile.size / 1024 / 1024).toFixed(2)}MB • PDF
                            </p>
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation()
                              removeFile()
                            }}
                            className="mt-2"
                          >
                            <X className="h-4 w-4 mr-1" />
                            Remover
                          </Button>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <Upload className="h-12 w-12 mx-auto text-muted-foreground" />
                          <div>
                            <p className="font-semibold">
                              {isDragging ? "Solte o arquivo aqui" : "Clique ou arraste seu currículo"}
                            </p>
                            <p className="text-sm text-muted-foreground">Apenas arquivos PDF até 10MB</p>
                          </div>
                        </div>
                      )}
                      <Input
                        id="resume-upload"
                        type="file"
                        accept=".pdf"
                        className="hidden"
                        onChange={handleFileUpload}
                      />
                    </div>

                    <div className="text-xs text-muted-foreground space-y-1">
                      <p>
                        💡 <strong>Dica:</strong> Certifique-se de que seu currículo está atualizado
                      </p>
                      <p>
                        📄 <strong>Formato:</strong> Apenas arquivos PDF são aceitos
                      </p>
                      <p>
                        📏 <strong>Tamanho:</strong> Máximo 10MB por arquivo
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Users className="h-5 w-5" />
                    Lista de Empresas
                  </CardTitle>
                  <CardDescription>Cole a lista de emails das empresas (um por linha)</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <Textarea
                      placeholder="empresa1@exemplo.com&#10;empresa2@exemplo.com&#10;empresa3@exemplo.com"
                      value={emailList}
                      onChange={(e) => setEmailList(e.target.value)}
                      rows={8}
                    />
                    <Button onClick={parseEmailList} variant="outline" className="w-full bg-transparent">
                      Processar Lista
                    </Button>
                    {companies.length > 0 && (
                      <div className="text-sm text-muted-foreground">{companies.length} empresas identificadas</div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Mail className="h-5 w-5" />
                  Template do Email
                </CardTitle>
                <CardDescription>Personalize a mensagem que será enviada para as empresas</CardDescription>
              </CardHeader>
              <CardContent>
                <Textarea
                  value={emailTemplate}
                  onChange={(e) => setEmailTemplate(e.target.value)}
                  rows={12}
                  className="font-mono text-sm"
                />
                <p className="text-xs text-muted-foreground mt-2">
                  Use [SEU NOME], [NOME DA EMPRESA], [SEU TELEFONE] e [SEU EMAIL] como placeholders
                </p>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="campaign" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Send className="h-5 w-5" />
                  Iniciar Campanha de Email
                </CardTitle>
                <CardDescription>Revise as configurações e inicie o envio automatizado</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid gap-4 md:grid-cols-3">
                  <div className="text-center p-4 bg-secondary/10 rounded-lg">
                    <FileText className="h-8 w-8 mx-auto mb-2 text-secondary" />
                    <div className="font-semibold">Currículo</div>
                    <div className="text-sm text-muted-foreground">
                      {resumeFile ? resumeFile.name : "Não carregado"}
                    </div>
                  </div>
                  <div className="text-center p-4 bg-secondary/10 rounded-lg">
                    <Users className="h-8 w-8 mx-auto mb-2 text-secondary" />
                    <div className="font-semibold">Empresas</div>
                    <div className="text-sm text-muted-foreground">{companies.length} empresas</div>
                  </div>
                  <div className="text-center p-4 bg-secondary/10 rounded-lg">
                    <Clock className="h-8 w-8 mx-auto mb-2 text-secondary" />
                    <div className="font-semibold">Tempo Estimado</div>
                    <div className="text-sm text-muted-foreground">{companies.length * 3} segundos</div>
                  </div>
                </div>

                {isProcessing && (
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span>Enviando emails...</span>
                      <span>{Math.round(progress)}%</span>
                    </div>
                    <Progress value={progress} />
                  </div>
                )}

                <Button
                  onClick={startEmailCampaign}
                  disabled={
                    !resumeFile ||
                    companies.length === 0 ||
                    isProcessing ||
                    !senderConfig.email ||
                    !senderConfig.name ||
                    !senderConfig.phone ||
                    !senderConfig.appPassword
                  }
                  className="w-full"
                  size="lg"
                >
                  {isProcessing ? "Enviando..." : "Iniciar Campanha"}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="results" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Resultados da Campanha</CardTitle>
                <CardDescription>Acompanhe o status dos emails enviados</CardDescription>
              </CardHeader>
              <CardContent>
                {emailJobs.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">Nenhuma campanha executada ainda</div>
                ) : (
                  <div className="space-y-4">
                    <div className="grid gap-4 md:grid-cols-3">
                      <div className="text-center p-4 bg-green-50 rounded-lg">
                        <CheckCircle className="h-8 w-8 mx-auto mb-2 text-green-600" />
                        <div className="font-semibold text-green-800">Enviados</div>
                        <div className="text-2xl font-bold text-green-600">
                          {emailJobs.filter((job) => job.status === "sent").length}
                        </div>
                      </div>
                      <div className="text-center p-4 bg-red-50 rounded-lg">
                        <AlertCircle className="h-8 w-8 mx-auto mb-2 text-red-600" />
                        <div className="font-semibold text-red-800">Falharam</div>
                        <div className="text-2xl font-bold text-red-600">
                          {emailJobs.filter((job) => job.status === "failed").length}
                        </div>
                      </div>
                      <div className="text-center p-4 bg-yellow-50 rounded-lg">
                        <Clock className="h-8 w-8 mx-auto mb-2 text-yellow-600" />
                        <div className="font-semibold text-yellow-800">Pendentes</div>
                        <div className="text-2xl font-bold text-yellow-600">
                          {emailJobs.filter((job) => job.status === "pending").length}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {emailJobs.map((job) => (
                        <div key={job.id} className="flex items-center justify-between p-3 border rounded-lg">
                          <div className="flex items-center gap-3">
                            {job.status === "sent" && <CheckCircle className="h-4 w-4 text-green-600" />}
                            {job.status === "failed" && <AlertCircle className="h-4 w-4 text-red-600" />}
                            {job.status === "pending" && <Clock className="h-4 w-4 text-yellow-600" />}
                            <div>
                              <div className="font-medium">{job.company.name}</div>
                              <div className="text-sm text-muted-foreground">{job.company.email}</div>
                              {job.error && <div className="text-xs text-red-600 mt-1">{job.error}</div>}
                            </div>
                          </div>
                          <div className="text-right">
                            <Badge
                              variant={
                                job.status === "sent"
                                  ? "default"
                                  : job.status === "failed"
                                    ? "destructive"
                                    : "secondary"
                              }
                            >
                              {job.status === "sent" ? "Enviado" : job.status === "failed" ? "Falhou" : "Pendente"}
                            </Badge>
                            {job.sentAt && (
                              <div className="text-xs text-muted-foreground mt-1">
                                {job.sentAt.toLocaleTimeString()}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
