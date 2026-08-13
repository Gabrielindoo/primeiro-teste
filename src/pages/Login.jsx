import { useState } from 'react'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  function handleSubmit(event) {
    event.preventDefault()
    // Autenticação será implementada futuramente
    console.info('Login:', { email })
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-surface">
      <div className="w-full max-w-md">
        <div className="bg-card border border-border rounded-2xl shadow-xl shadow-black/30 p-8">
          <div className="flex flex-col items-center mb-8">
            <div className="w-14 h-14 rounded-xl overflow-hidden ring-1 ring-border mb-4">
              <img
                src="/assets/logo-icon.png"
                alt="Villela Brasil Bank"
                className="w-full h-full object-cover"
              />
            </div>
            <h1 className="text-2xl font-bold text-white">Mapa Interno</h1>
            <p className="text-sm text-muted mt-1">Entre com suas credenciais</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-300 mb-2">
                E-mail ou usuário
              </label>
              <input
                id="email"
                type="text"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="seu.email@empresa.com"
                className="w-full px-4 py-3 bg-surface border border-border rounded-xl text-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-brand-light/50 focus:border-brand-light"
                required
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-300 mb-2">
                Senha
              </label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="••••••••"
                className="w-full px-4 py-3 bg-surface border border-border rounded-xl text-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-brand-light/50 focus:border-brand-light"
                required
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 bg-brand-accent text-white font-semibold rounded-xl hover:bg-brand-light transition-colors"
            >
              Entrar
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-muted mt-6">
          Sistema interno de localização corporativa
        </p>
      </div>
    </div>
  )
}
