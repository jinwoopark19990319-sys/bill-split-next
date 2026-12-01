import "./globals.css";

export const metadata = {
  title: "Bill Splitter",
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
      <body>{children}</body>
    </html>
  );
}
