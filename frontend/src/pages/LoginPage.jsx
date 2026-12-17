import React, { Suspense, lazy, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertCircle, Loader2, Lock, Shield, User } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '../context/AuthContext.jsx'
import { sanitizeText } from '../utils/sanitize.js'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Spotlight } from '@/components/ui/spotlight'

const AnimatedGridPattern = lazy(() =>
  import('@/components/ui/animated-grid-pattern').then((mod) => ({
    default: mod.AnimatedGridPattern,
  }))
)

export default function LoginPage() {
  const navigate = useNavigate()
  const { login } = useAuth()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const cleanUsername = sanitizeText(username, 50)
      await login(cleanUsername, password)
      toast.success('Authenticated to SentinelOps SOC')
      navigate('/dashboard')
    } catch (err) {
      const msg = err.response?.data?.detail || 'Authentication failed'
      setError(msg)
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-12">
        <Suspense fallback={null}>
          <AnimatedGridPattern
            numSquares={24}
            maxOpacity={0.14}
            duration={4}
            className="text-primary/30 [mask-image:radial-gradient(600px_circle_at_center,white,transparent)]"
          />
        </Suspense>
        <Spotlight className="-top-40 left-0 md:-top-24 md:left-48" fill="#14b8a6" />

        <div className="login-card-enter relative z-10 w-full max-w-md">
          <Card className="border-border/90 bg-card/90 shadow-[0_0_50px_-15px_rgba(20,184,166,0.35)] backdrop-blur-xl">
            <CardHeader className="space-y-3 pb-4 text-center">
              <div className="mx-auto flex size-12 items-center justify-center rounded-xl border border-primary/40 bg-primary/15 text-primary shadow-[0_0_24px_-4px_rgba(20,184,166,0.65)]">
                <Shield className="size-6" />
              </div>
              <div className="space-y-1">
                <CardTitle className="text-xl font-semibold tracking-tight text-foreground">
                  SentinelOps SOC
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground">
                  Enterprise SIEM &amp; Threat Intelligence Console
                </CardDescription>
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              {error && (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-lg border border-red-500/40 bg-red-500/12 px-3 py-2.5 text-xs text-red-300"
                >
                  <AlertCircle className="size-4 shrink-0 text-red-400" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="username" className="text-xs font-medium text-muted-foreground">
                    Operator Username
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="username"
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      maxLength={50}
                      autoComplete="username"
                      required
                      placeholder="Enter username"
                      className="h-10 border-border/80 bg-background/70 pl-9 text-sm focus-visible:border-primary"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="password" className="text-xs font-medium text-muted-foreground">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      maxLength={72}
                      autoComplete="current-password"
                      required
                      placeholder="••••••••"
                      className="h-10 border-border/80 bg-background/70 pl-9 text-sm focus-visible:border-primary"
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={loading}
                  className="h-10 w-full bg-primary font-semibold text-primary-foreground shadow-[0_0_24px_-6px_rgba(20,184,166,0.75)] hover:bg-primary/90"
                >
                  {loading ? (
                    <>
                      <Loader2 className="mr-2 size-4 animate-spin" />
                      Authenticating...
                    </>
                  ) : (
                    'Sign In to Console'
                  )}
                </Button>
              </form>

              {import.meta.env.DEV && (
                <p className="border-t border-border/60 pt-3 text-center text-[11px] text-muted-foreground">
                  Development seed account: <span className="font-mono text-foreground/80">admin / admin123</span>
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
  )
}
