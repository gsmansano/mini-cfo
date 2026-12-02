import '@/app/globals.css';
import { Providers } from '@/components/Providers';
import { Sidebar } from '@/components/Sidebar';
import { TOKENS } from '@/design-system/tokens';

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
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                if (localStorage.getItem('theme') === 'dark' || (!localStorage.getItem('theme') && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
                  document.documentElement.classList.add('dark');
                }
              } catch (_) {}
            `,
          }}
        />
      </head>
      <body className={`flex min-h-screen ${TOKENS.colors.bg} ${TOKENS.colors.text} antialiased transition-colors duration-200`}>
        <Providers>
          <Sidebar />
          <main className="flex-1 pl-64 min-h-screen flex flex-col">
            <div className="flex-1 p-12 max-w-6xl w-full mx-auto">
              {children}
            </div>
          </main>
        </Providers>
      </body>
    </html>
  );
}
