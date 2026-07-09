import '@/app/globals.css';
import Link from 'next/link';

export const metadata = {
  title: 'Personal CFO',
  description: 'Controle de fluxo de caixa minimalista para micro-empresas',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="pt-BR">
      <body className="flex min-h-screen bg-slate-50 text-slate-900 antialiased">
        <aside className="w-64 border-r border-slate-200 bg-white flex flex-col fixed h-screen top-0 left-0 p-8">
          <div className="mb-12">
            <h2 className="text-sm font-semibold tracking-wider text-slate-400 uppercase">Personal CFO</h2>
          </div>
          <nav className="flex-1 space-y-2">
            <Link href="/" className="flex items-center px-4 py-2.5 text-sm font-medium rounded-md text-slate-900 hover:bg-slate-100 transition-colors">
              Dashboard
            </Link>
            <Link href="/revisao" className="flex items-center px-4 py-2.5 text-sm font-medium rounded-md text-slate-900 hover:bg-slate-100 transition-colors">
              Fila de Revisão
            </Link>
            <Link href="/analitico" className="flex items-center px-4 py-2.5 text-sm font-medium rounded-md text-slate-900 hover:bg-slate-100 transition-colors">
              Analítico
            </Link>
          </nav>
          <div className="pt-4 border-t border-slate-100 text-xs text-slate-400">
            Versão 1.1.0
          </div>
        </aside>
        <main className="flex-1 pl-64 min-h-screen bg-slate-50 flex flex-col">
          <div className="flex-1 p-12 max-w-6xl w-full mx-auto">
            {children}
          </div>
        </main>
      </body>
    </html>
  );
}
