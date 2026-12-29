export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto w-full max-w-md px-5 pt-[12vh] pb-12">{children}</main>;
}
