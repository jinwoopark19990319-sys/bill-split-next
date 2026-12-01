import "./globals.css";

export const metadata = {
  title: "Bill Splitter",
  description: "Split a bill between friends, evenly or by item.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
