import { Gabarito, Hanken_Grotesk } from "next/font/google";
import "./globals.css";
import AuthProvider from "./AuthProvider";
import NavBar from "./NavBar";

const display = Gabarito({ subsets: ["latin"], variable: "--font-display" });
const body = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-body" });

export const metadata = {
  title: "SplitSnap",
  description: "Scan a receipt and split the bill by who had what, with tax and tip shared fairly.",
};

// Applies the saved theme before the page paints, so there's no flash.
const themeScript = `
try {
  var t = localStorage.getItem("theme");
  if (t === "light" || t === "dark") document.documentElement.dataset.theme = t;
} catch (e) {}
`;

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <AuthProvider>
          <NavBar />
          {children}
          <footer className="footer">Made for MIS325</footer>
        </AuthProvider>
      </body>
    </html>
  );
}
