import ThemeProvider from "@/components/ThemeProvider";
import { Toaster } from "@/components/ui/sonner";
import { Inter } from "next/font/google";
import Header from "@/components/Header";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"]
});

export const metadata = {
  title: "Photo manager",
  description: "Next.js, Prisma, Neon and S3"
};

const RootLayout = ({ children }) => {
  return (
    <html
      className={`${inter.variable} h-full antialiased`}
      suppressHydrationWarning
      lang="en"
    >
      <body className="min-h-full flex flex-col">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <Header />
          <main className="mx-auto w-full max-w-6xl flex-1 p-4 md:p-8">{children}</main>
          <Toaster richColors position="top-right" />
        </ThemeProvider>
      </body>
    </html>
  );
};

export default RootLayout;