import "./globals.css";
import AuthProvider from "./AuthProvider";
import NavBar from "./NavBar";

export const metadata = {
  title: "SplitSnap",
  description: "Split a bill between friends, evenly or by item.",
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
    <html lang="en" suppressHydrationWarning>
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
