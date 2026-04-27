import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Salas de reunión",
  description: "Reserva y seguimiento de salas de reunión de la oficina",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
