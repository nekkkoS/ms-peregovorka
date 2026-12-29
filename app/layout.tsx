import "./globals.css";
export const metadata = {
  title: "Уголёк · Встреча у костра",
  description: "Виртуальная поляна для встреч с командой.",
};
export default function RootLayout({children}: {children: React.ReactNode}) {
  return <html lang="ru"><body>{children}</body></html>;
}
