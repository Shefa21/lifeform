import type { Metadata } from "next";
import { SignInForm } from "./form";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  const { confirmed } = await searchParams;
  return (
    <>
      <h1 className="mb-8">LIFEFORM</h1>
      <SignInForm confirmed={confirmed === "1"} />
    </>
  );
}
