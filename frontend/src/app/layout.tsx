import '@/app/globals.css';
import { Providers } from '@/components/Providers';
import { AppShell } from '@/components/AppShell';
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
      <body className={`${TOKENS.colors.bg} ${TOKENS.colors.text} antialiased transition-colors duration-200`}>
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
