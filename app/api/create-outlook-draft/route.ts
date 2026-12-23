import { NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { kimlikGetir } from "@/lib/yetki-sunucu";

export async function POST(req: Request) {
  try {
    const oturum: any = await getServerSession(authOptions);
    const kimlik = await kimlikGetir(String(oturum?.user?.email ?? ""));
    if (!kimlik || !kimlik.yetkiler.has("mail_gonder")) {
      return NextResponse.json({ error: "Mail taslağı oluşturmak için yetkiniz yok." }, { status: 403 });
    }

    const token = await getToken({
      req: req as any,
      secret: process.env.NEXTAUTH_SECRET,
    });

    const accessToken =
      (token as any)?.accessToken ||
      (token as any)?.account?.access_token;

    if (!accessToken) {
      return NextResponse.json(
        {
          error:
            "Microsoft hesabınız bağlı değil. Sol menüdeki \"Mail için Microsoft'a bağlan\" düğmesine basıp tekrar deneyin.",
          kod: "MICROSOFT_BAGLI_DEGIL",
        },
        { status: 401 }
      );
    }

    const { to, cc, subject, bodyHtml } = await req.json();

    const toRecipients = String(to || "")
      .split(";")
      .map((m) => m.trim())
      .filter(Boolean)
      .map((email) => ({
        emailAddress: { address: email },
      }));

    const ccRecipients = String(cc || "")
      .split(";")
      .map((m) => m.trim())
      .filter(Boolean)
      .map((email) => ({
        emailAddress: { address: email },
      }));

    const graphRes = await fetch("https://graph.microsoft.com/v1.0/me/messages", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        subject,
        body: {
          contentType: "HTML",
          content: bodyHtml,
        },
        toRecipients,
        ccRecipients,
      }),
    });

    const data = await graphRes.json();

    if (!graphRes.ok) {
      return NextResponse.json(
        { error: data?.error?.message || "Taslak oluşturulamadı." },
        { status: graphRes.status }
      );
    }

    return NextResponse.json({
      success: true,
      draftId: data.id,
      webLink: data.webLink,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Sunucu hatası" },
      { status: 500 }
    );
  }
}