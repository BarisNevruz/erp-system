"use client";
import Link from "next/link";

/** Kılavuzda ilgili sayfanın anlatımını açar. id: lib/kilavuz/sayfalar.ts */
export default function YardimBaglantisi({ id }: { id: string }) {
  return (
    <Link href={`/kullanim#${id}`} data-tf-noprint="1" className="keep-size text-sm text-blue-700 underline whitespace-nowrap">
      ❓ Nasıl kullanılır?
    </Link>
  );
}
