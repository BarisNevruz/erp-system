import { redirect } from "next/navigation";

// Eski ana sayfa okunmaz durumdaydı ve menüdeki "Ana Sayfa" zaten Dashboard'a gidiyor.
export default function Home() {
  redirect("/dashboard");
}
